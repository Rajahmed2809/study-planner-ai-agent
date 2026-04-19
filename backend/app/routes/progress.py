from datetime import datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import ProgressLog, ScheduleItem, Subject, User
from ..schemas import ProgressLogIn, ProgressStats

router = APIRouter(prefix="/api/progress", tags=["progress"])


@router.post("/log")
def log(payload: ProgressLogIn, db: Session = Depends(get_db)):
    if not db.get(User, payload.user_id):
        raise HTTPException(404, "user not found")
    entry = ProgressLog(**payload.model_dump())
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return {"id": str(entry.id), "created_at": entry.created_at.isoformat()}


@router.get("", response_model=ProgressStats)
def stats(user_id: UUID, since_days: int = 30, db: Session = Depends(get_db)) -> ProgressStats:
    since = datetime.utcnow() - timedelta(days=since_days)
    logs = (
        db.query(ProgressLog)
        .filter(ProgressLog.user_id == user_id, ProgressLog.created_at >= since)
        .all()
    )
    total_minutes = sum(l.duration_minutes for l in logs)
    sessions = len(logs)
    scores = [l.score for l in logs if l.score is not None]
    avg_score = sum(scores) / len(scores) if scores else None

    # completion across active plans
    items = (
        db.query(ScheduleItem)
        .join(ScheduleItem.plan)
        .filter(ScheduleItem.plan.has(user_id=user_id))
        .all()
    )
    total = len(items) or 1
    done = sum(1 for i in items if i.status == "done")
    completion = (done / total) * 100.0

    # by subject
    by_subject_rows = (
        db.query(Subject.name, func.sum(ProgressLog.duration_minutes), func.avg(ProgressLog.score))
        .join(ProgressLog, ProgressLog.subject_id == Subject.id)
        .filter(ProgressLog.user_id == user_id, ProgressLog.created_at >= since)
        .group_by(Subject.name)
        .all()
    )
    by_subject = [
        {"subject": name, "minutes": int(minutes or 0), "average_score": float(avg or 0.0)}
        for (name, minutes, avg) in by_subject_rows
    ]

    return ProgressStats(
        total_minutes=total_minutes,
        sessions=sessions,
        average_score=avg_score,
        completion_percentage=completion,
        by_subject=by_subject,
    )
