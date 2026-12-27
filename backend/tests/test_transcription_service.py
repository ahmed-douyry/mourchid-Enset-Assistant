import httpx
import pytest

from app.config import get_settings
from app.services import transcription_service


@pytest.mark.asyncio
async def test_groq_transcription_uses_server_key_and_safe_filename(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-only-key")
    monkeypatch.setenv("TRANSCRIPTION_PROVIDER", "groq")
    get_settings.cache_clear()
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["authorization"] = request.headers.get("authorization")
        seen["body"] = request.content
        return httpx.Response(200, json={"text": " Bonjour ENSET. "})

    client_class = httpx.AsyncClient
    monkeypatch.setattr(transcription_service.httpx, "AsyncClient", lambda **kwargs: client_class(
        transport=httpx.MockTransport(handler), **kwargs,
    ))

    result = await transcription_service.transcribe_audio(b"fake audio", "nom-prive.webm")
    assert result == "Bonjour ENSET."
    assert seen["url"] == "https://api.groq.com/openai/v1/audio/transcriptions"
    assert seen["authorization"] == "Bearer test-only-key"
    assert b'filename="audio.webm"' in seen["body"]
    assert b"nom-prive" not in seen["body"]
    assert b"whisper-large-v3-turbo" in seen["body"]


@pytest.mark.asyncio
async def test_local_transcription_remains_available(monkeypatch):
    monkeypatch.setenv("TRANSCRIPTION_PROVIDER", "local")
    get_settings.cache_clear()
    monkeypatch.setattr(transcription_service, "_transcribe_local", lambda content, suffix: "local ok")
    assert await transcription_service.transcribe_audio(b"fake audio", "audio.wav") == "local ok"


@pytest.mark.asyncio
async def test_unsupported_audio_format_rejected():
    with pytest.raises(ValueError, match="Format audio"):
        await transcription_service.transcribe_audio(b"fake audio", "audio.exe")
