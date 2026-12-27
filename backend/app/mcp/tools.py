"""Outils MCP / utilitaires réutilisables par les agents ou le serveur MCP."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from app.rag.retriever import get_retriever


def search_legal_corpus(query: str, top_k: int = 8) -> list[dict[str, Any]]:
    r = get_retriever()
    hits = r.retrieve(query, top_k=min(max(top_k, 1), 12), metadata_filter={"access_level": "public"})
    return [
        {
            "id": h.id,
            "text": h.text,
            "score": h.score,
            "metadata": h.metadata,
        }
        for h in hits
    ]


def extract_pdf_text(file_path: str) -> str:
    from app.rag.pdf_loader import extract_pdf_text as _ext
    from app.config import get_settings

    root = (get_settings().resolved_data_dir / "samples").resolve()
    target = Path(file_path).resolve()
    if not target.is_relative_to(root) or target.suffix.lower() != ".pdf":
        raise ValueError("Seuls les PDF du corpus de démonstration sont accessibles")
    return _ext(target)


def check_official_source(url: str | None) -> dict[str, Any]:
    if not url:
        return {"official": False, "reason": "URL absente"}
    try:
        parsed = urlsplit(url)
        host = (parsed.hostname or "").lower().rstrip(".")
    except ValueError:
        host = ""
        parsed = None
    if parsed and parsed.scheme == "https" and not parsed.username and not parsed.password:
        if host == "gov.ma" or host.endswith(".gov.ma") or host in {"service-public.ma", "www.service-public.ma"}:
            return {"official": True, "reason": "Domaine administratif probable, contenu non vérifié"}
    return {"official": False, "reason": "Domaine non reconnu ou URL non HTTPS"}


def generate_procedure_checklist(answer: str) -> list[dict[str, Any]]:
    """Découpe grossière en étapes à partir de lignes numérotées ou tirets."""
    lines = [ln.strip() for ln in answer.splitlines() if ln.strip()]
    steps: list[dict[str, Any]] = []
    for i, ln in enumerate(lines[:40], 1):
        if re.match(r"^(\d+[\).]|-|\*)", ln):
            steps.append(
                {
                    "step": len(steps) + 1,
                    "label": re.sub(r"^(\d+[\).]|-|\*)\s*", "", ln)[:500],
                    "done": False,
                },
            )
    if not steps:
        for i, ln in enumerate(lines[:15], 1):
            steps.append({"step": i, "label": ln[:400], "done": False})
    return steps


def compare_legal_texts(text_a: str, text_b: str) -> dict[str, str]:
    """Comparaison déterministe minimale (longueur / phrases) — le LLM reste la référence métier."""
    return {
        "len_a": str(len(text_a)),
        "len_b": str(len(text_b)),
        "note": "Utilisez l'agent LLM pour une analyse juridique.",
    }


def extract_document_metadata(text: str) -> dict[str, Any]:
    """Heuristique simple sur le début du texte."""
    head = text[:2000]
    meta: dict[str, Any] = {"language_guess": "fr" if re.search(r"[a-zA-Zàâçéèêëîïôùûü]", head) else "unknown"}
    if "article" in head.lower():
        m = re.search(r"article\s+([0-9]+)", head, re.I)
        if m:
            meta["article_number"] = m.group(1)
    if "dahir" in head.lower():
        meta["document_type"] = "dahir"
    elif "décret" in head.lower() or "decret" in head.lower():
        meta["document_type"] = "décret"
    elif "loi" in head.lower():
        meta["document_type"] = "loi"
    return meta
