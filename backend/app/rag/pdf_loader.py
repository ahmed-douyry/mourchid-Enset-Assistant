"""Extraction PDF bornée dans un processus distinct."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path


def extract_pdf_text(path: Path) -> str:
    """Extrait un PDF sans laisser un parseur bloqué immobiliser l'API."""
    if path.stat().st_size > 5 * 1024 * 1024:
        raise ValueError("PDF trop volumineux")
    backend_root = Path(__file__).resolve().parents[2]
    try:
        result = subprocess.run(
            [sys.executable, "-m", "app.rag.pdf_worker", str(path.resolve())],
            cwd=backend_root,
            env={"PYTHONPATH": str(backend_root), "PYTHONIOENCODING": "utf-8"},
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )
    except subprocess.TimeoutExpired as exc:
        raise ValueError("Extraction PDF trop longue") from exc
    if result.returncode != 0:
        raise ValueError("PDF invalide ou extraction interrompue")
    if len(result.stdout) > 100_000:
        raise ValueError("Contenu PDF trop long")
    return result.stdout


def _extract_in_worker(path: Path) -> str:
    from pypdf import PdfReader

    reader = PdfReader(str(path))
    if len(reader.pages) > 30:
        raise ValueError("PDF trop long (30 pages maximum)")
    parts: list[str] = []
    length = 0
    for page in reader.pages:
        t = page.extract_text() or ""
        length += len(t)
        if length > 100_000:
            raise ValueError("Contenu PDF trop long")
        parts.append(t)
    return "\n".join(parts).strip()
