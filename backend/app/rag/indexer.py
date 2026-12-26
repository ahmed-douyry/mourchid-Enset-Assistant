"""Indexation : fichiers → chunks → embeddings → vector store."""

from __future__ import annotations

import json
import os
import tempfile
import uuid
from collections.abc import Callable
from contextlib import contextmanager
import fcntl
from pathlib import Path
from typing import Any

from app.config import Settings, get_settings
from app.rag.chunker import chunk_text
from app.rag.document_loader import load_text_file
from app.rag.embeddings import EmbeddingService, get_embedding_service
from app.rag.pdf_loader import extract_pdf_text
from app.rag.vector_store import get_vector_store


def _registry_path(settings: Settings) -> Path:
    return settings.resolved_data_dir / "processed" / "documents_registry.json"


def load_registry(settings: Settings) -> dict[str, Any]:
    p = _registry_path(settings)
    if not p.exists():
        return {"documents": {}}
    return json.loads(p.read_text(encoding="utf-8"))


@contextmanager
def _registry_lock(settings: Settings):
    p = _registry_path(settings)
    p.parent.mkdir(parents=True, exist_ok=True)
    with (p.parent / "documents_registry.lock").open("a+b") as lock_file:
        fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(lock_file.fileno(), fcntl.LOCK_UN)


def _atomic_write_registry(settings: Settings, data: dict[str, Any]) -> None:
    p = _registry_path(settings)
    payload = json.dumps(data, ensure_ascii=False, indent=2)
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=p.parent, prefix=".registry-", delete=False) as tmp:
        temp_path = Path(tmp.name)
        os.chmod(temp_path, 0o600)
        tmp.write(payload)
        tmp.flush()
        os.fsync(tmp.fileno())
    try:
        temp_path.replace(p)
    finally:
        temp_path.unlink(missing_ok=True)


def save_registry(settings: Settings, data: dict[str, Any]) -> None:
    with _registry_lock(settings):
        _atomic_write_registry(settings, data)


def update_registry(settings: Settings, change: Callable[[dict[str, Any]], None]) -> dict[str, Any]:
    """Lecture, modification et écriture protégées par le même verrou."""
    with _registry_lock(settings):
        data = load_registry(settings)
        change(data)
        _atomic_write_registry(settings, data)
        return data


def index_file(
    file_path: Path,
    *,
    document_id: str | None = None,
    extra_metadata: dict[str, Any] | None = None,
    settings: Settings | None = None,
) -> tuple[str, int]:
    """Indexe un fichier (pdf, md, txt). Retourne (document_id, chunk_count)."""
    s = settings or get_settings()
    emb = get_embedding_service()
    store = get_vector_store(s, emb)
    store.ensure_collection(emb.dimension)

    doc_id = document_id or str(uuid.uuid4())
    suffix = file_path.suffix.lower()
    if suffix == ".pdf":
        text = extract_pdf_text(file_path)
    else:
        text = load_text_file(file_path)
    if len(text) > 100_000:
        raise ValueError("Document trop long")

    base_meta: dict[str, Any] = {
        "document_id": doc_id,
        "filename": file_path.name,
        "country": "Morocco",
        "language": "fr",
        "source": str(file_path.name),
        "title": file_path.stem,
    }
    if extra_metadata:
        base_meta.update(extra_metadata)
    if base_meta.get("access_level") not in ("public", "restricted"):
        base_meta["access_level"] = "restricted"
    base_meta["document_id"] = doc_id

    chunks = chunk_text(text)
    if len(chunks) > 200:
        raise ValueError("Trop de fragments à indexer")
    if not chunks:
        return doc_id, 0

    ids: list[str] = []
    vectors: list[list[float]] = []
    payloads: list[dict[str, Any]] = []

    for i, ch in enumerate(chunks):
        cid = str(uuid.uuid4())
        ids.append(cid)
        meta = {**base_meta, "chunk_index": i, "text": ch}
        payloads.append(meta)

    vectors = emb.embed_documents([p["text"] for p in payloads])
    store.upsert(ids, vectors, payloads)

    entry = {
        "filename": file_path.name,
        "path": str(file_path),
        "chunk_count": len(chunks),
        "metadata": {k: v for k, v in base_meta.items() if k != "text"},
        "status": "indexed",
    }
    update_registry(s, lambda reg: reg.setdefault("documents", {}).__setitem__(doc_id, entry))
    return doc_id, len(chunks)


def delete_vectors_by_document_id(document_id: str, settings: Settings | None = None) -> None:
    """Supprime uniquement les vecteurs (réindexation)."""
    s = settings or get_settings()
    store = get_vector_store(s, get_embedding_service())
    store.delete_by_document_id(document_id)


def delete_document(document_id: str, settings: Settings | None = None) -> None:
    s = settings or get_settings()
    store = get_vector_store(s, get_embedding_service())
    store.delete_by_document_id(document_id)
    update_registry(s, lambda reg: reg.setdefault("documents", {}).pop(document_id, None))
