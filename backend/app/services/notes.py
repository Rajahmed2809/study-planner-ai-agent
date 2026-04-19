"""Notes generation (PDF + plain text)."""
from __future__ import annotations

from datetime import datetime
from io import BytesIO
from uuid import UUID, uuid4

from pypdf import PdfReader

from ..db import get_mongo_db
from ..prompts import NOTES_GENERATOR_SYSTEM_PROMPT
from . import llm


def extract_pdf_text(data: bytes) -> str:
    reader = PdfReader(BytesIO(data))
    return "\n\n".join((p.extract_text() or "") for p in reader.pages)


def generate_notes_from_text(text: str) -> dict:
    user_prompt = f"Source text:\n\n{text[:24000]}\n\nGenerate structured notes JSON."
    return llm.chat_json(NOTES_GENERATOR_SYSTEM_PROMPT, user_prompt, temperature=0.2)


async def save_note(
    user_id: UUID,
    title: str,
    source_type: str,
    content: dict,
    source_url: str | None = None,
    transcript: dict | None = None,
) -> str:
    db = get_mongo_db()
    note_id = str(uuid4())
    doc = {
        "_id": note_id,
        "user_id": str(user_id),
        "title": title,
        "source_type": source_type,
        "source_url": source_url,
        "content": content,
        "transcript": transcript,
        "created_at": datetime.utcnow(),
    }
    await db["notes"].insert_one(doc)
    return note_id
