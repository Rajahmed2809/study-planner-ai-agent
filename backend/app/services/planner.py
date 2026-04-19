"""Study plan generation using the LLM."""
from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy.orm import Session

from ..models import Plan, ScheduleItem, Subject
from ..prompts import STUDY_PLANNER_SYSTEM_PROMPT
from ..schemas import PlanCreate
from . import llm


def _build_user_prompt(payload: PlanCreate) -> str:
    days_until = max(1, (payload.exam_date - date.today()).days)
    subjects_block = "\n".join(
        f"- {s.name} (difficulty {s.difficulty}/5, weight {s.weight}, "
        f"{'prereqs: ' + ', '.join(s.prerequisites) if s.prerequisites else 'no prereqs'})"
        for s in payload.subjects
    )
    return f"""Student wants a study plan.

Title: {payload.title}
Exam date: {payload.exam_date.isoformat()} ({days_until} days away)
Start date: {date.today().isoformat()}
Hours per day available: {payload.hours_per_day}
Learning style: {payload.learning_style}

Subjects:
{subjects_block}

Generate a complete day-by-day schedule from today through the exam date.
Weight harder subjects more heavily. Include spaced repetition review days.
Output JSON only.
"""


def generate_plan_json(payload: PlanCreate) -> dict:
    return llm.chat_json(STUDY_PLANNER_SYSTEM_PROMPT, _build_user_prompt(payload))


def persist_plan(db: Session, payload: PlanCreate, plan_json: dict) -> Plan:
    days = plan_json.get("plan", {}).get("days", [])
    plan = Plan(
        user_id=payload.user_id,
        title=payload.title,
        exam_date=payload.exam_date,
        start_date=date.today(),
        total_days=len(days),
        difficulty_level="medium",
        meta=plan_json,
    )
    db.add(plan)
    db.flush()  # to get plan.id

    subject_by_name: dict[str, Subject] = {}
    for idx, s in enumerate(payload.subjects):
        subj = Subject(
            plan_id=plan.id,
            name=s.name,
            description=s.description,
            weight=s.weight,
            difficulty=s.difficulty,
            order=idx,
            prerequisites=s.prerequisites,
        )
        db.add(subj)
        db.flush()
        subject_by_name[s.name.lower()] = subj

    for day in days:
        try:
            d = date.fromisoformat(day["date"])
        except (KeyError, ValueError):
            continue
        for s in day.get("subjects", []):
            subj = subject_by_name.get((s.get("name") or "").lower())
            db.add(
                ScheduleItem(
                    plan_id=plan.id,
                    subject_id=subj.id if subj else None,
                    scheduled_date=d,
                    duration_minutes=int(s.get("duration", 60) or 60),
                    notes="\n".join(s.get("activities", []) or []),
                    ai_recommendations={"topics": s.get("topics", []), "resources": s.get("resources", [])},
                )
            )
    db.commit()
    db.refresh(plan)
    return plan


def adjust_plan(db: Session, plan: Plan, reason: str, hints: dict) -> dict:
    """Ask the LLM to rewrite the remaining schedule and persist the new items."""
    today = date.today()
    remaining_items = [si for si in plan.schedule_items if si.scheduled_date >= today]
    completed_items = [si for si in plan.schedule_items if si.status == "done"]
    prompt = f"""Plan '{plan.title}' (exam {plan.exam_date.isoformat()}).
{len(completed_items)} items completed. {len(remaining_items)} items remaining.
Adjustment reason: {reason}
Student hints: {hints}

Produce an updated plan JSON (same schema as before) covering today through the exam.
Keep the original subjects; redistribute topics and add review sessions as needed.
"""
    plan_json = llm.chat_json(STUDY_PLANNER_SYSTEM_PROMPT, prompt)
    replan_future_schedule(db, plan, plan_json)
    return plan_json


def replan_future_schedule(db: Session, plan: Plan, plan_json: dict) -> None:
    """Replace future (and today's) schedule items with the items in plan_json.

    Past items and items already marked 'done' are preserved so the user's
    history stays intact.
    """
    today = date.today()
    subject_by_name: dict[str, Subject] = {s.name.lower(): s for s in plan.subjects}

    for si in list(plan.schedule_items):
        if si.scheduled_date >= today and si.status != "done":
            db.delete(si)
    db.flush()

    days = plan_json.get("plan", {}).get("days", [])
    for day in days:
        try:
            d = date.fromisoformat(day["date"])
        except (KeyError, ValueError, TypeError):
            continue
        if d < today:
            continue
        for s in day.get("subjects", []):
            subj = subject_by_name.get((s.get("name") or "").lower())
            db.add(
                ScheduleItem(
                    plan_id=plan.id,
                    subject_id=subj.id if subj else None,
                    scheduled_date=d,
                    duration_minutes=int(s.get("duration", 60) or 60),
                    notes="\n".join(s.get("activities", []) or []),
                    ai_recommendations={"topics": s.get("topics", []), "resources": s.get("resources", [])},
                )
            )
    plan.meta = plan_json
    if days:
        plan.total_days = len(days)
    db.flush()
