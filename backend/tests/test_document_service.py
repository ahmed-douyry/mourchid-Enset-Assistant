import pytest
import asyncio
from concurrent.futures import ThreadPoolExecutor

from app.config import get_settings
from app.services import document_service


@pytest.mark.asyncio
async def test_documentService_saveAndList(tmp_path, monkeypatch):
    monkeypatch.setenv("DATA_DIR", str(tmp_path / "data"))
    get_settings.cache_clear()
    try:
        doc_id, name = await document_service.save_upload("test.txt", b"hello corpus")
        items = document_service.list_documents()
        assert any(d.document_id == doc_id for d in items)
        assert name == "test.txt"
    finally:
        get_settings.cache_clear()


def test_parallel_imports_keep_every_registry_entry(tmp_path, monkeypatch):
    monkeypatch.setenv("DATA_DIR", str(tmp_path / "data"))
    get_settings.cache_clear()
    try:
        def upload(i):
            return asyncio.run(document_service.save_upload(f"file-{i}.txt", f"texte {i}".encode()))

        with ThreadPoolExecutor(max_workers=8) as pool:
            results = list(pool.map(upload, range(12)))
        assert len({doc_id for doc_id, _ in results}) == 12
        assert len(document_service.list_documents()) == 12
    finally:
        get_settings.cache_clear()
