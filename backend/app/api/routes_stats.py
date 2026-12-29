"""Statistiques agrégées pour le dashboard."""

from fastapi import APIRouter, Depends

from app.security import Principal, can_read, current_principal

from app.config import get_settings
from app.rag.indexer import load_registry
from app.services.stats_service import load_stats

router = APIRouter(tags=["stats"])


@router.get("/stats/dashboard")
async def dashboard_stats(principal: Principal = Depends(current_principal)) -> dict:
    s = get_settings()
    stats = load_stats()
    reg = load_registry(s)
    n_docs = sum(
        1 for doc in reg.get("documents", {}).values()
        if doc.get("status") == "indexed" and can_read(doc.get("metadata") or {}, principal)
    )
    verified_total = int(stats.get("verified_total") or 0)
    verified_passed = int(stats.get("verified_passed") or 0)
    rate = (verified_passed / verified_total) if verified_total else 0.0
    return {
        "documentsIndexed": n_docs,
        "questionsAsked": int(stats.get("questions", 0)),
        "topDomains": stats.get("domains") or {},
        "verifiedRate": round(rate, 3),
        "lastQueries": [],
        "llmModel": s.llm_model,
        "vectorDb": s.vector_db,
        "embeddingModel": s.embedding_model,
    }
