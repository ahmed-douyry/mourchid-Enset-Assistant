"""Vérification anti-hallucination."""

from __future__ import annotations

import math
from typing import Any

from app.llm.local_llm import BaseLLM, safe_parse_json
from app.llm.prompts import VERIFICATION_SYSTEM
from app.models.domain import VerificationStatus


def _format_passages(docs: list[dict]) -> str:
    parts: list[str] = []
    for i, d in enumerate(docs, 1):
        parts.append(f"--- {i} ---\n{d.get('text','')}\n")
    return "\n".join(parts)


async def verify_answer(
    llm: BaseLLM,
    draft: str,
    documents: list[dict],
) -> dict[str, Any]:
    if not documents:
        return {
            "status": VerificationStatus.failed.value,
            "confidence": 0.0,
            "explanation": "Aucun document récupéré.",
        }
    passages = _format_passages(documents)
    user = f"RÉPONSE:\n{draft}\n\nEXTRAITS:\n{passages}"
    raw = await llm.complete(VERIFICATION_SYSTEM, user, temperature=0.0, json_mode=True)
    data = safe_parse_json(raw)
    status = data.get("status") or VerificationStatus.partial.value
    if not isinstance(status, str) or status not in {e.value for e in VerificationStatus}:
        status = VerificationStatus.partial.value
    raw_confidence = data.get("confidence")
    try:
        confidence = 0.0 if isinstance(raw_confidence, bool) else float(raw_confidence)
    except (TypeError, ValueError, OverflowError):
        confidence = 0.0
    if not math.isfinite(confidence) or not 0.0 <= confidence <= 1.0:
        confidence = 0.0
    if status == VerificationStatus.passed.value and confidence < 0.5:
        status = VerificationStatus.partial.value
    return {
        "status": status,
        "confidence": confidence,
        "explanation": str(data.get("explanation") or ""),
    }
