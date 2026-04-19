"""Unified LLM + Whisper client. Provider is chosen via LLM_PROVIDER env var."""
from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

from tenacity import retry, stop_after_attempt, wait_exponential

from ..config import settings

logger = logging.getLogger(__name__)


class LLMError(RuntimeError):
    pass


def _client():
    if settings.llm_provider == "groq":
        from groq import Groq

        if not settings.groq_api_key:
            raise LLMError("GROQ_API_KEY is not set")
        return Groq(api_key=settings.groq_api_key)
    if settings.llm_provider == "openai":
        from openai import OpenAI

        if not settings.openai_api_key:
            raise LLMError("OPENAI_API_KEY is not set")
        return OpenAI(api_key=settings.openai_api_key)
    raise LLMError(f"Unknown LLM provider: {settings.llm_provider}")


def _chat_model() -> str:
    return settings.groq_model if settings.llm_provider == "groq" else settings.openai_model


def _whisper_model() -> str:
    return settings.groq_whisper_model if settings.llm_provider == "groq" else settings.openai_whisper_model


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10), reraise=True)
def chat_json(system_prompt: str, user_prompt: str, temperature: float = 0.3) -> dict[str, Any]:
    """Chat completion that enforces a JSON response."""
    client = _client()
    resp = client.chat.completions.create(
        model=_chat_model(),
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        temperature=temperature,
        response_format={"type": "json_object"},
    )
    content = resp.choices[0].message.content or "{}"
    try:
        return json.loads(content)
    except json.JSONDecodeError as e:
        logger.warning("LLM returned invalid JSON: %s", content[:500])
        raise LLMError(f"Invalid JSON from LLM: {e}") from e


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10), reraise=True)
def chat_text(system_prompt: str, user_prompt: str, temperature: float = 0.7) -> str:
    client = _client()
    resp = client.chat.completions.create(
        model=_chat_model(),
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        temperature=temperature,
    )
    return resp.choices[0].message.content or ""


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10), reraise=True)
def transcribe(audio_path: str | Path) -> dict[str, Any]:
    """Transcribe with timestamps. Returns {text, segments:[{start,end,text}, ...]}."""
    client = _client()
    audio_path = Path(audio_path)
    with audio_path.open("rb") as f:
        resp = client.audio.transcriptions.create(
            model=_whisper_model(),
            file=(audio_path.name, f, "audio/mpeg"),
            response_format="verbose_json",
            timestamp_granularities=["segment"],
        )
    # groq + openai both return a pydantic-ish object with .text and .segments
    data = resp.model_dump() if hasattr(resp, "model_dump") else dict(resp)
    return {
        "text": data.get("text", ""),
        "segments": [
            {"start": s.get("start", 0), "end": s.get("end", 0), "text": s.get("text", "")}
            for s in (data.get("segments") or [])
        ],
    }
