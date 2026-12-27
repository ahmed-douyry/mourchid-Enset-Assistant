"""Route transcription audio."""

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.services import transcription_service
from app.llm.local_llm import GroqRateLimitError

router = APIRouter(tags=["transcribe"])

_MAX_BYTES = 25 * 1024 * 1024


@router.post("/transcribe")
async def post_transcribe(file: UploadFile = File(...)) -> dict[str, str]:
    content = await file.read(_MAX_BYTES + 1)
    if not content:
        raise HTTPException(status_code=400, detail="Fichier audio vide.")
    if len(content) > _MAX_BYTES:
        raise HTTPException(status_code=413, detail="Fichier audio trop volumineux (max 25 Mo).")
    try:
        text = await transcription_service.transcribe_audio(content, file.filename or "audio.webm")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except GroqRateLimitError as e:
        raise HTTPException(status_code=429, detail="Quota Groq audio atteint, réessayez plus tard") from e
    except Exception as e:
        raise HTTPException(status_code=503, detail="Transcription impossible") from e
    return {"text": text}
