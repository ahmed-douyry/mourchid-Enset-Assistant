"""Point d'entrée FastAPI."""

from __future__ import annotations

import httpx
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from qdrant_client import QdrantClient

from app.api import (
    routes_chat,
    routes_compare,
    routes_documents,
    routes_quiz,
    routes_stats,
    routes_summary,
    routes_transcribe,
    routes_workflow,
)
from app.config import get_settings
from app.models.schemas import HealthResponse
from app.security import current_principal, llm_budget

app = FastAPI(title="Mourchid — Assistant académique ENSET", version="0.1.0")

settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(routes_chat.router, prefix="/api")
app.include_router(routes_documents.router, prefix="/api")
for protected_router in (routes_workflow.router, routes_stats.router):
    app.include_router(protected_router, prefix="/api", dependencies=[Depends(current_principal)])
for model_router in (routes_compare.router, routes_summary.router, routes_quiz.router, routes_transcribe.router):
    app.include_router(model_router, prefix="/api", dependencies=[Depends(llm_budget)])


@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/api/auth/me")
async def auth_me(principal=Depends(current_principal)) -> dict[str, str]:
    return {"role": principal.role}


@app.get("/api/health", response_model=HealthResponse, response_model_by_alias=True,
         dependencies=[Depends(current_principal)])
async def health() -> HealthResponse:
    s = get_settings()
    llm_label = s.llm_provider
    if s.llm_provider == "groq":
        headers = s.groq_request_headers()
        if not headers:
            llm_label = "groq (clé absente)"
        else:
            try:
                async with httpx.AsyncClient(timeout=2.0, headers=headers) as c:
                    r = await c.get("https://api.groq.com/openai/v1/models")
                    r.raise_for_status()
            except Exception:
                llm_label = "groq (injoignable)"

    vdb = s.vector_db
    if vdb == "qdrant":
        try:
            QdrantClient(url=s.qdrant_url).get_collections()
        except Exception:
            vdb = f"{vdb} (unreachable)"

    return HealthResponse(
        status="ok",
        llm=llm_label,
        vector_db=vdb,
        embedding_model=s.embedding_model,
    )
