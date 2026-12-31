"""Routes chat."""

import asyncio
import logging

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse

from app.config import get_settings
from app.models.schemas import ChatRequest, ChatResponse, ConversationTitleRequest
from app.llm.local_llm import GroqRateLimitError, available_chat_models
from app.services import chat_memory, chat_service
from app.security import Principal, current_principal, llm_budget

logger = logging.getLogger(__name__)

router = APIRouter(tags=["chat"])


@router.get("/chat/options")
async def get_chat_options(principal: Principal = Depends(current_principal)) -> dict:
    settings = get_settings()
    return {
        "defaultModel": settings.llm_model,
        "models": await available_chat_models(settings),
    }


@router.get("/chat/conversations")
async def get_conversations(
    query: str = Query("", max_length=120),
    limit: int = Query(30, ge=1, le=100),
    offset: int = Query(0, ge=0),
    principal: Principal = Depends(current_principal),
) -> dict:
    return await asyncio.to_thread(chat_memory.list_conversations, principal.subject, query.strip(), limit, offset)


@router.post("/chat/conversations/{conversation_id}/title")
async def rename_conversation(
    conversation_id: str, body: ConversationTitleRequest, principal: Principal = Depends(current_principal),
) -> dict:
    try:
        await asyncio.to_thread(chat_memory.rename_conversation, principal.subject, conversation_id, body.title)
    except chat_memory.ConversationNotFound as exc:
        raise HTTPException(status_code=404, detail="Conversation introuvable") from exc
    return {"title": body.title}


@router.get("/chat/history")
async def get_chat_history(
    conversation_id: str | None = Query(None, alias="conversationId", max_length=64),
    principal: Principal = Depends(current_principal),
) -> dict:
    try:
        return chat_memory.load_history(principal.subject, conversation_id)
    except chat_memory.ConversationNotFound as exc:
        raise HTTPException(status_code=404, detail="Conversation introuvable") from exc


@router.delete("/chat/history")
async def delete_all_chat_history(principal: Principal = Depends(current_principal)) -> dict[str, int]:
    return {"deleted": chat_memory.delete_history(principal.subject)}


@router.delete("/chat/history/{conversation_id}")
async def delete_chat_history(
    conversation_id: str, principal: Principal = Depends(current_principal)
) -> dict[str, int]:
    try:
        return {"deleted": chat_memory.delete_history(principal.subject, conversation_id)}
    except chat_memory.ConversationNotFound as exc:
        raise HTTPException(status_code=404, detail="Conversation introuvable") from exc


@router.post("/chat", response_model=ChatResponse, response_model_by_alias=True)
async def post_chat(body: ChatRequest, principal: Principal = Depends(llm_budget)) -> ChatResponse:
    try:
        return await chat_service.run_chat(body, principal)
    except chat_service.UnsupportedChatModel as e:
        raise HTTPException(status_code=422, detail="Modèle indisponible pour cette application") from e
    except GroqRateLimitError as e:
        raise HTTPException(status_code=429, detail="Quota Groq atteint, réessayez plus tard") from e
    except chat_memory.ConversationNotFound as e:
        raise HTTPException(status_code=404, detail="Conversation introuvable") from e
    except Exception as e:
        logger.error("POST /api/chat failed (%s)", type(e).__name__)
        raise HTTPException(status_code=503, detail="Service temporairement indisponible") from e


@router.post("/chat/stream")
async def post_chat_stream(body: ChatRequest, principal: Principal = Depends(llm_budget)) -> StreamingResponse:
    """Stream SSE : phases agents puis tokens de la réponse."""
    try:
        chat_service.resolve_chat_model(body)
    except chat_service.UnsupportedChatModel as exc:
        raise HTTPException(status_code=422, detail="Modèle indisponible pour cette application") from exc
    if body.conversation_id:
        try:
            chat_memory.recent_turns(principal.subject, body.conversation_id, limit=1)
        except chat_memory.ConversationNotFound as exc:
            raise HTTPException(status_code=404, detail="Conversation introuvable") from exc
    return StreamingResponse(
        chat_service.stream_chat_events(body, principal),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
