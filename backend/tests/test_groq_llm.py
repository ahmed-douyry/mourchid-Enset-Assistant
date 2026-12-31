import json

import httpx
import pytest

from app.config import Settings
from app.llm import local_llm


@pytest.mark.asyncio
async def test_groq_request_and_json_mode(monkeypatch):
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["authorization"] = request.headers.get("authorization")
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, json={"choices": [{"message": {"content": '{"ok":true}'}}]})

    client_class = httpx.AsyncClient
    monkeypatch.setattr(local_llm.httpx, "AsyncClient", lambda **kwargs: client_class(
        transport=httpx.MockTransport(handler), **kwargs,
    ))
    settings = Settings(_env_file=None, GROQ_API_KEY="test-only-key", LLM_MODEL="openai/gpt-oss-20b")
    result = await local_llm.get_llm(settings).complete("Réponds en JSON", "bonjour", json_mode=True)

    assert result == '{"ok":true}'
    assert seen["url"] == "https://api.groq.com/openai/v1/chat/completions"
    assert seen["authorization"] == "Bearer test-only-key"
    assert seen["body"]["response_format"] == {"type": "json_object"}
    assert seen["body"]["max_completion_tokens"] == 2048
    assert seen["body"]["include_reasoning"] is False


@pytest.mark.asyncio
async def test_groq_key_required_without_network():
    settings = Settings(_env_file=None, GROQ_API_KEY="")
    with pytest.raises(RuntimeError, match="GROQ_API_KEY non configurée"):
        await local_llm.GroqLLM(settings).complete("système", "question")


@pytest.mark.asyncio
async def test_groq_quota_is_explicit(monkeypatch):
    client_class = httpx.AsyncClient
    monkeypatch.setattr(local_llm.httpx, "AsyncClient", lambda **kwargs: client_class(
        transport=httpx.MockTransport(lambda request: httpx.Response(429)), **kwargs,
    ))
    settings = Settings(_env_file=None, GROQ_API_KEY="test-only-key")
    with pytest.raises(local_llm.GroqRateLimitError):
        await local_llm.GroqLLM(settings).complete("système", "question")


@pytest.mark.asyncio
async def test_model_options_intersect_provider_catalogue_and_config(monkeypatch):
    settings = Settings(_env_file=None, GROQ_API_KEY="test-only-key", LLM_MODEL="default", CHAT_GROQ_MODELS="alternate, retired")
    client_class = httpx.AsyncClient
    monkeypatch.setattr(local_llm.httpx, "AsyncClient", lambda **kwargs: client_class(
        transport=httpx.MockTransport(lambda request: httpx.Response(200, json={"data": [
            {"id": "default", "active": True}, {"id": "alternate"}, {"id": "retired", "active": False}, {"id": "unconfigured"},
        ]})), **kwargs,
    ))
    assert await local_llm.available_chat_models(settings) == ("default", "alternate")
    assert await local_llm.available_chat_models(Settings(_env_file=None, GROQ_API_KEY="")) == ()
