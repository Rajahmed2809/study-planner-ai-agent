import asyncio
from uuid import UUID

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from ..db import get_mongo_db
from ..schemas import TextNoteCreate
from ..services import notes as notes_service

router = APIRouter(prefix="/api/notes", tags=["notes"])


@router.post("/text")
async def create_text_note(payload: TextNoteCreate):
    content = await asyncio.to_thread(notes_service.generate_notes_from_text, payload.text)
    note_id = await notes_service.save_note(
        user_id=payload.user_id,
        title=payload.title,
        source_type="text",
        content=content,
    )
    return {"id": note_id, "content": content}


@router.post("/upload")
async def upload_pdf(
    user_id: UUID = Form(...),
    title: str = Form(...),
    file: UploadFile = File(...),
):
    if file.content_type not in ("application/pdf", "application/octet-stream"):
        raise HTTPException(400, "only PDF uploads are supported")
    data = await file.read()
    text = await asyncio.to_thread(notes_service.extract_pdf_text, data)
    if not text.strip():
        raise HTTPException(400, "could not extract any text from this PDF")
    content = await asyncio.to_thread(notes_service.generate_notes_from_text, text)
    note_id = await notes_service.save_note(
        user_id=user_id,
        title=title,
        source_type="pdf",
        content=content,
        source_url=file.filename,
    )
    return {"id": note_id, "content": content}


@router.get("")
async def list_notes(user_id: UUID | None = None, limit: int = 50):
    db = get_mongo_db()
    query = {"user_id": str(user_id)} if user_id else {}
    cursor = db["notes"].find(query, {"transcript": 0}).sort("created_at", -1).limit(limit)
    docs = [d async for d in cursor]
    for d in docs:
        d["id"] = d.pop("_id")
        d["created_at"] = d["created_at"].isoformat() if d.get("created_at") else None
    return docs


@router.get("/{note_id}")
async def get_note(note_id: str):
    db = get_mongo_db()
    doc = await db["notes"].find_one({"_id": note_id})
    if not doc:
        raise HTTPException(404, "note not found")
    doc["id"] = doc.pop("_id")
    if doc.get("created_at"):
        doc["created_at"] = doc["created_at"].isoformat()
    return doc


@router.delete("/{note_id}")
async def delete_note(note_id: str):
    db = get_mongo_db()
    res = await db["notes"].delete_one({"_id": note_id})
    if res.deleted_count == 0:
        raise HTTPException(404, "note not found")
    return {"deleted": note_id}
