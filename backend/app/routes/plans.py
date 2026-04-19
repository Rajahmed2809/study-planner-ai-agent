from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Plan, User
from ..schemas import PlanAdjust, PlanCreate, PlanOut
from ..services import planner

router = APIRouter(prefix="/api/plans", tags=["plans"])


@router.post("", response_model=PlanOut)
def create_plan(payload: PlanCreate, db: Session = Depends(get_db)) -> Plan:
    if payload.exam_date <= date.today():
        raise HTTPException(400, "exam_date must be in the future")
    if not db.get(User, payload.user_id):
        raise HTTPException(404, "user not found")
    if not payload.subjects:
        raise HTTPException(400, "at least one subject required")

    plan_json = planner.generate_plan_json(payload)
    plan = planner.persist_plan(db, payload, plan_json)
    return plan


@router.get("", response_model=list[PlanOut])
def list_plans(user_id: UUID | None = None, db: Session = Depends(get_db)) -> list[Plan]:
    q = db.query(Plan)
    if user_id:
        q = q.filter(Plan.user_id == user_id)
    return q.order_by(Plan.created_at.desc()).all()


@router.get("/{plan_id}")
def get_plan(plan_id: UUID, db: Session = Depends(get_db)):
    plan = db.get(Plan, plan_id)
    if not plan:
        raise HTTPException(404, "plan not found")
    return {
        "id": str(plan.id),
        "user_id": str(plan.user_id),
        "title": plan.title,
        "exam_date": plan.exam_date.isoformat(),
        "start_date": plan.start_date.isoformat(),
        "status": plan.status,
        "total_days": plan.total_days,
        "difficulty_level": plan.difficulty_level,
        "meta": plan.meta,
        "subjects": [
            {
                "id": str(s.id),
                "name": s.name,
                "weight": s.weight,
                "difficulty": s.difficulty,
                "order": s.order,
            }
            for s in plan.subjects
        ],
        "schedule_items": [
            {
                "id": str(si.id),
                "subject_id": str(si.subject_id) if si.subject_id else None,
                "scheduled_date": si.scheduled_date.isoformat(),
                "duration_minutes": si.duration_minutes,
                "status": si.status,
                "completion_percentage": si.completion_percentage,
                "notes": si.notes,
                "ai_recommendations": si.ai_recommendations,
            }
            for si in sorted(plan.schedule_items, key=lambda x: x.scheduled_date)
        ],
    }


@router.post("/{plan_id}/adjust")
def adjust(plan_id: UUID, body: PlanAdjust, db: Session = Depends(get_db)):
    plan = db.get(Plan, plan_id)
    if not plan:
        raise HTTPException(404, "plan not found")
    updated = planner.adjust_plan(db, plan, body.reason, body.hints)
    plan.meta = updated
    db.commit()
    return {"plan_id": str(plan.id), "updated_plan": updated}
