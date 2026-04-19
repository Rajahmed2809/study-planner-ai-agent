from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


# ---- Users ----
class UserCreate(BaseModel):
    email: EmailStr
    name: str
    timezone: str = "UTC"
    study_hours_per_day: float = 2.0
    learning_style: Literal["visual", "auditory", "kinesthetic", "reading"] = "visual"


class UserOut(BaseModel):
    id: UUID
    email: EmailStr
    name: str
    timezone: str
    study_hours_per_day: float
    learning_style: str
    created_at: datetime

    model_config = {"from_attributes": True}


# ---- Plans ----
class SubjectInput(BaseModel):
    name: str
    difficulty: int = Field(3, ge=1, le=5)
    weight: float = 1.0
    description: str = ""
    prerequisites: list[str] = Field(default_factory=list)


class PlanCreate(BaseModel):
    user_id: UUID
    title: str
    exam_date: date
    subjects: list[SubjectInput]
    hours_per_day: float = 2.0
    learning_style: Literal["visual", "auditory", "kinesthetic", "reading"] = "visual"


class PlanOut(BaseModel):
    id: UUID
    user_id: UUID
    title: str
    exam_date: date
    start_date: date
    status: str
    total_days: int
    difficulty_level: str
    meta: dict

    model_config = {"from_attributes": True}


class PlanAdjust(BaseModel):
    reason: str = "user_requested"
    hints: dict[str, Any] = Field(default_factory=dict)


# ---- Notes ----
class TextNoteCreate(BaseModel):
    user_id: UUID
    title: str
    text: str


class NoteOut(BaseModel):
    id: str
    user_id: UUID
    source_type: Literal["pdf", "youtube", "text"]
    source_url: str | None = None
    title: str
    content: dict
    created_at: datetime


# ---- Videos ----
class VideoProcessRequest(BaseModel):
    user_id: UUID
    url: str
    title: str | None = None


class VideoJob(BaseModel):
    job_id: str
    status: Literal["queued", "downloading", "transcribing", "summarizing", "done", "error"]
    progress: float = 0.0
    note_id: str | None = None
    error: str | None = None


# ---- Progress ----
class ProgressLogIn(BaseModel):
    user_id: UUID
    subject_id: UUID | None = None
    log_type: Literal["study", "quiz", "review"]
    duration_minutes: int = 0
    score: float | None = None
    difficulty_rating: int | None = Field(None, ge=0, le=5)


class ProgressStats(BaseModel):
    total_minutes: int
    sessions: int
    average_score: float | None
    completion_percentage: float
    by_subject: list[dict]


# ---- Reminders ----
class ReminderDispatchRequest(BaseModel):
    user_id: UUID | None = None  # if None, dispatch for all users
