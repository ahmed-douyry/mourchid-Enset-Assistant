"""Processus enfant de l'extracteur PDF, avec limites système Linux."""

from __future__ import annotations

import resource
import sys
from pathlib import Path


def main() -> None:
    resource.setrlimit(resource.RLIMIT_CPU, (8, 8))
    resource.setrlimit(resource.RLIMIT_AS, (512 * 1024 * 1024, 512 * 1024 * 1024))
    from app.rag.pdf_loader import _extract_in_worker

    try:
        text = _extract_in_worker(Path(sys.argv[1]))
    except Exception:
        raise SystemExit("PDF invalide ou trop complexe") from None
    sys.stdout.write(text)


if __name__ == "__main__":
    main()
