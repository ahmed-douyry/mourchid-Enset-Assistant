"""Génération via Groq, avec llama.cpp comme option locale."""

from __future__ import annotations

import json
from abc import ABC, abstractmethod
from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from importlib.util import find_spec
from pathlib import Path
from typing import Any

import httpx

from app.config import Settings, get_settings


class BaseLLM(ABC):
    @abstractmethod
    async def complete(
        self,
        system: str,
        user: str,
        *,
        temperature: float = 0.2,
        json_mode: bool = False,
    ) -> str:
        pass


GROQ_API_ROOT = "https://api.groq.com/openai/v1"


class GroqRateLimitError(RuntimeError):
    """Quota du fournisseur atteint ; le client pourra réessayer plus tard."""


class GroqLLM(BaseLLM):
    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._model = settings.llm_model

    async def complete(
        self,
        system: str,
        user: str,
        *,
        temperature: float = 0.2,
        json_mode: bool = False,
    ) -> str:
        payload: dict[str, Any] = {
            "model": self._model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "stream": False,
            "temperature": temperature,
            "max_completion_tokens": 2048,
        }
        if self._model.startswith("openai/gpt-oss-"):
            payload["include_reasoning"] = False
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        headers = self._settings.groq_request_headers()
        if not headers:
            raise RuntimeError("GROQ_API_KEY non configurée")

        async with httpx.AsyncClient(
            timeout=45.0,
            headers=headers,
        ) as client:
            r = await client.post(f"{GROQ_API_ROOT}/chat/completions", json=payload)
            if r.status_code == 429:
                raise GroqRateLimitError("Quota Groq atteint")
            if r.is_error:
                raise RuntimeError(f"Service Groq HTTP {r.status_code}")
            data = r.json()
        choices = data.get("choices") or []
        if not choices:
            raise RuntimeError("Réponse Groq vide")
        msg = choices[0].get("message") or {}
        content = (msg.get("content") or "").strip()
        if not content:
            raise RuntimeError("Contenu Groq vide")
        return content


class LlamaCppLLM(BaseLLM):
    """Charge un modèle GGUF via llama-cpp-python si disponible."""

    def __init__(self, settings: Settings) -> None:
        try:
            from llama_cpp import Llama  # type: ignore
        except ImportError as e:
            raise RuntimeError(
                "llama-cpp-python n'est pas installé. Installez-le ou utilisez LLM_PROVIDER=groq."
            ) from e
        if not settings.llamacpp_model_path:
            raise RuntimeError("LLAMACPP_MODEL_PATH requis pour le provider llamacpp.")
        self._llm = Llama(
            model_path=settings.llamacpp_model_path,
            n_ctx=settings.llamacpp_n_ctx,
            verbose=False,
        )

    async def complete(
        self,
        system: str,
        user: str,
        *,
        temperature: float = 0.2,
        json_mode: bool = False,
    ) -> str:
        # llama_cpp est synchrone — acceptable pour MVP
        prompt = f"<|system|>\n{system}\n<|user|>\n{user}\n<|assistant|>\n"
        out = self._llm(
            prompt,
            temperature=temperature,
            max_tokens=2048,
        )
        return (out["choices"][0]["text"] or "").strip()


_chat_model: ContextVar[str | None] = ContextVar("mourchid_chat_model", default=None)


def supported_chat_models(settings: Settings) -> tuple[str, ...]:
    if settings.llm_provider != "groq":
        return (settings.llm_model,)
    extra = (value.strip() for value in settings.chat_groq_models.split(","))
    return tuple(dict.fromkeys(model for model in (settings.llm_model, *extra) if model))


async def available_chat_models(settings: Settings) -> tuple[str, ...]:
    supported = supported_chat_models(settings)
    if settings.llm_provider == "llamacpp":
        if settings.llamacpp_model_path and Path(settings.llamacpp_model_path).is_file() and find_spec("llama_cpp"):
            return supported
        return ()

    headers = settings.groq_request_headers()
    if not headers:
        return ()
    try:
        async with httpx.AsyncClient(timeout=3.0, headers=headers) as client:
            response = await client.get(f"{GROQ_API_ROOT}/models")
            response.raise_for_status()
            catalogue = response.json()
    except (httpx.HTTPError, ValueError):
        return ()
    entries = catalogue.get("data") if isinstance(catalogue, dict) else None
    if not isinstance(entries, list):
        return ()
    active = {
        entry["id"] for entry in entries
        if isinstance(entry, dict) and isinstance(entry.get("id"), str) and entry.get("active") is not False
    }
    return tuple(model for model in supported if model in active)


@contextmanager
def selected_chat_model(model: str) -> Iterator[None]:
    token = _chat_model.set(model)
    try:
        yield
    finally:
        _chat_model.reset(token)


def get_llm(settings: Settings | None = None) -> BaseLLM:
    s = settings or get_settings()
    if settings is None and (model := _chat_model.get()) is not None:
        s = s.model_copy(update={"llm_model": model})
    if s.llm_provider == "llamacpp":
        return LlamaCppLLM(s)
    return GroqLLM(s)


def safe_parse_json(text: str) -> dict[str, Any]:
    """Extrait un objet JSON d'une réponse LLM."""
    text = text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        return {}
