import subprocess

import pytest
from pypdf import PdfWriter

from app.rag import pdf_loader


def test_pdf_extraction_runs_in_bounded_worker(tmp_path):
    path = tmp_path / "blank.pdf"
    writer = PdfWriter()
    writer.add_blank_page(width=72, height=72)
    with path.open("wb") as output:
        writer.write(output)

    assert pdf_loader.extract_pdf_text(path) == ""


def test_invalid_pdf_fails_without_exposing_parser_details(tmp_path):
    path = tmp_path / "bad.pdf"
    path.write_bytes(b"%PDF-not-a-real-file")
    with pytest.raises(ValueError, match="PDF invalide"):
        pdf_loader.extract_pdf_text(path)


def test_pdf_worker_timeout_is_bounded(tmp_path, monkeypatch):
    path = tmp_path / "slow.pdf"
    path.write_bytes(b"%PDF-test")

    def timed_out(*args, **kwargs):
        assert kwargs["timeout"] == 15
        raise subprocess.TimeoutExpired(args[0], 15)

    monkeypatch.setattr(pdf_loader.subprocess, "run", timed_out)
    with pytest.raises(ValueError, match="trop longue"):
        pdf_loader.extract_pdf_text(path)
