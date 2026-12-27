"""Routes chat."""

import logging

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse

from app.models.schemas import ChatRequest, ChatResponse
from app.llm.local_llm import GroqRateLimitError
from app.services import chat_memory, chat_service
from app.security import Principal, current_principal, llm_budget

logger = logging.getLogger(__name__)

router = APIRouter(tags=["chat"])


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
