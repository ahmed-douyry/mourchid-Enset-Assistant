"""Transcription rapide via Groq, avec Whisper local en option."""

from __future__ import annotations

import asyncio
import tempfile
from functools import lru_cache
from typing import Any

import httpx

from app.config import get_settings
from app.llm.local_llm import GROQ_API_ROOT, GroqRateLimitError

_AUDIO_TYPES = {
    ".flac": "audio/flac", ".mp3": "audio/mpeg", ".mp4": "audio/mp4",
    ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".wav": "audio/wav",
    ".webm": "audio/webm",
}


@lru_cache(maxsize=1)
def _get_pipeline() -> Any:
    """Charge le pipeline ASR Whisper une seule fois (téléchargé au 1er appel)."""
    import torch
    from transformers import pipeline

    settings = get_settings()
    device = 0 if torch.cuda.is_available() else -1
    return pipeline(
        "automatic-speech-recognition",
        model=settings.whisper_model,
        device=device,
        chunk_length_s=30,
    )


async def transcribe_audio(content: bytes, filename: str) -> str:
    settings = get_settings()
    suffix = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ".webm"
    if suffix not in _AUDIO_TYPES:
        raise ValueError("Format audio non pris en charge")
    if settings.transcription_provider == "groq":
        headers = settings.groq_request_headers()
        if not headers:
            raise RuntimeError("GROQ_API_KEY non configurée")
        async with httpx.AsyncClient(timeout=45.0, headers=headers) as client:
            response = await client.post(
                f"{GROQ_API_ROOT}/audio/transcriptions",
                files={"file": (f"audio{suffix}", content, _AUDIO_TYPES[suffix])},
                data={
                    "model": settings.transcription_model,
                    "language": settings.transcription_language,
                    "response_format": "json",
                },
            )
        if response.status_code == 429:
            raise GroqRateLimitError("Quota Groq audio atteint")
        if response.is_error:
            raise RuntimeError(f"Service de transcription HTTP {response.status_code}")
        return str(response.json().get("text") or "").strip()

    return await asyncio.to_thread(_transcribe_local, content, suffix)


def _transcribe_local(content: bytes, suffix: str) -> str:
    settings = get_settings()
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=True) as tmp:
        tmp.write(content)
        tmp.flush()
        asr = _get_pipeline()
        result = asr(
            tmp.name,
            generate_kwargs={"language": settings.whisper_language, "task": "transcribe"},
        )
    text = result.get("text", "") if isinstance(result, dict) else str(result)
    return text.strip()
