from datetime import date, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Plan, Reminder, ScheduleItem, User
from ..prompts import REMINDER_WRITER_SYSTEM_PROMPT
from ..schemas import ReminderDispatchRequest
from ..services import llm

router = APIRouter(prefix="/api/reminders", tags=["reminders"])


def _build_reminder_for_user(db: Session, user: User) -> str | None:
    today = date.today()
    items = (
        db.query(ScheduleItem)
        .join(ScheduleItem.plan)
        .filter(Plan.user_id == user.id, ScheduleItem.scheduled_date == today)
        .all()
    )
    if not items:
        return None
    today_list = "\n".join(
        f"- {', '.join(si.ai_recommendations.get('topics', [])[:2])} ({si.duration_minutes}m)"
        for si in items
    )
    overdue = (
        db.query(ScheduleItem)
        .join(ScheduleItem.plan)
        .filter(
            Plan.user_id == user.id,
            ScheduleItem.scheduled_date < today,
            ScheduleItem.status != "done",
        )
        .count()
    )
    prompt = (
        f"Student: {user.name} (learning style: {user.learning_style}).\n"
        f"Today is {today.isoformat()}.\n"
        f"Schedule today:\n{today_list}\n"
        f"Overdue items from previous days: {overdue}.\n"
        f"Write a short motivating reminder."
    )
    return llm.chat_text(REMINDER_WRITER_SYSTEM_PROMPT, prompt, temperature=0.8)


@router.post("/dispatch")
def dispatch(body: ReminderDispatchRequest, db: Session = Depends(get_db)):
    users: list[User]
    if body.user_id:
        u = db.get(User, body.user_id)
        users = [u] if u else []
    else:
        users = db.query(User).all()

    sent = []
    for user in users:
        try:
            message = _build_reminder_for_user(db, user)
        except Exception as e:  # noqa: BLE001
            sent.append({"user_id": str(user.id), "error": str(e)})
            continue
        if not message:
            continue
        reminder = Reminder(
            user_id=user.id,
            type="daily",
            scheduled_time=datetime.utcnow(),
            content=message,
            sent=True,
            channel="email",
        )
        db.add(reminder)
        sent.append({"user_id": str(user.id), "message": message})
    db.commit()
    return {"dispatched": sum(1 for s in sent if "message" in s), "details": sent}


@router.get("")
def list_reminders(user_id: UUID, limit: int = 20, db: Session = Depends(get_db)):
    q = (
        db.query(Reminder)
        .filter(Reminder.user_id == user_id)
        .order_by(Reminder.scheduled_time.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": str(r.id),
            "type": r.type,
            "content": r.content,
            "sent": r.sent,
            "opened": r.opened,
            "channel": r.channel,
            "scheduled_time": r.scheduled_time.isoformat(),
        }
        for r in q
    ]
