"""YouTube → audio → transcript → notes pipeline.

Jobs are tracked in Redis. The heavy work runs in a background task from the
FastAPI route so we don't need a separate worker service for this scaffold;
swap to Celery/RQ later if you need horizontal scale.
"""
from __future__ import annotations

import asyncio
import json
import logging
import shutil
import subprocess
import tempfile
from datetime import datetime
from pathlib import Path
from uuid import UUID, uuid4

import redis.asyncio as redis_async

from ..config import settings
from . import llm, notes

logger = logging.getLogger(__name__)

JOB_TTL_SECONDS = 60 * 60 * 6  # 6h


def _redis() -> redis_async.Redis:
    return redis_async.from_url(settings.redis_url, decode_responses=True)


async def _set_job(job_id: str, payload: dict) -> None:
    r = _redis()
    try:
        await r.set(f"video_job:{job_id}", json.dumps(payload), ex=JOB_TTL_SECONDS)
    finally:
        await r.aclose()


async def get_job(job_id: str) -> dict | None:
    r = _redis()
    try:
        raw = await r.get(f"video_job:{job_id}")
        return json.loads(raw) if raw else None
    finally:
        await r.aclose()


def _download_audio(url: str, out_dir: Path) -> Path:
    """Download audio-only and convert to mp3 via yt-dlp/ffmpeg."""
    out_template = str(out_dir / "%(id)s.%(ext)s")
    cmd = [
        "yt-dlp",
        "-x",
        "--audio-format",
        "mp3",
        "--audio-quality",
        "5",
        "--no-playlist",
        "-o",
        out_template,
        url,
    ]
    subprocess.run(cmd, check=True, capture_output=True)
    candidates = sorted(out_dir.glob("*.mp3"))
    if not candidates:
        raise RuntimeError("yt-dlp did not produce an mp3 file")
    return candidates[0]


async def process_video(job_id: str, user_id: UUID, url: str, title: str | None) -> None:
    tmp = Path(tempfile.mkdtemp(prefix="videojob_", dir=settings.tmp_dir))
    base = {
        "job_id": job_id,
        "user_id": str(user_id),
        "url": url,
        "created_at": datetime.utcnow().isoformat(),
    }
    try:
        await _set_job(job_id, {**base, "status": "downloading", "progress": 0.1})
        audio_path = await asyncio.to_thread(_download_audio, url, tmp)

        await _set_job(job_id, {**base, "status": "transcribing", "progress": 0.4})
        transcript = await asyncio.to_thread(llm.transcribe, audio_path)

        await _set_job(job_id, {**base, "status": "summarizing", "progress": 0.75})
        transcript_text = transcript.get("text", "")
        note_json = await asyncio.to_thread(notes.generate_notes_from_text, transcript_text)

        snippet = transcript_text[:80].strip()
        resolved_title = title or (f"{snippet}..." if snippet else "Untitled video")
        note_id = await notes.save_note(
            user_id=user_id,
            title=resolved_title,
            source_type="youtube",
            content=note_json,
            source_url=url,
            transcript=transcript,
        )

        await _set_job(
            job_id,
            {**base, "status": "done", "progress": 1.0, "note_id": note_id},
        )
    except Exception as e:  # noqa: BLE001
        logger.exception("video job %s failed", job_id)
        await _set_job(job_id, {**base, "status": "error", "progress": 0.0, "error": str(e)})
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def new_job_id() -> str:
    return str(uuid4())
