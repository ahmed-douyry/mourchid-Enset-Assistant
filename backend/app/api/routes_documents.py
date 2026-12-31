"""Routes documents."""

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.config import get_settings
from app.models.schemas import DocumentItem, DocumentUploadResponse, IndexRequest
from app.security import Principal, can_read, current_principal, require_admin
from app.services import document_service

router = APIRouter(tags=["documents"])


@router.post("/documents/upload", response_model=DocumentUploadResponse, response_model_by_alias=True)
async def upload_document(file: UploadFile = File(...), access_level: str = Form("restricted"),
                          principal: Principal = Depends(require_admin)) -> DocumentUploadResponse:
    if access_level not in ("public", "restricted"):
        raise HTTPException(status_code=422, detail="Niveau d'accès invalide")
    data = await file.read(get_settings().max_upload_bytes + 1)
    if not data:
        raise HTTPException(status_code=400, detail="Fichier vide")
    if len(data) > get_settings().max_upload_bytes:
        raise HTTPException(status_code=413, detail="Document trop volumineux")
    try:
        doc_id, name = await document_service.save_upload(file.filename or "document.pdf", data, access_level=access_level)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return DocumentUploadResponse(document_id=doc_id, filename=name, status="uploaded")


@router.get("/documents/options")
async def get_document_options(principal: Principal = Depends(require_admin)) -> dict:
    return {
        "extensions": document_service.DOCUMENT_EXTENSIONS,
        "maxUploadBytes": get_settings().max_upload_bytes,
    }


@router.get("/documents", response_model=list[DocumentItem], response_model_by_alias=True)
async def get_documents(principal: Principal = Depends(current_principal)) -> list[DocumentItem]:
    return [d for d in document_service.list_documents() if can_read(d.metadata, principal)]


@router.post("/documents/index")
async def post_index(body: IndexRequest, principal: Principal = Depends(require_admin)) -> dict:
    return await document_service.index_documents(body.document_ids, body.reindex_all)


@router.delete("/documents/{document_id}")
async def delete_document_route(document_id: str, principal: Principal = Depends(require_admin)) -> dict:
    await document_service.remove_document(document_id)
    return {"ok": True, "document_id": document_id}
