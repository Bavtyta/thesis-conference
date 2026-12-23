from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import AwareDatetime, BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import get_db, require_role
from app.models import Abstract, AbstractVersion, Review, User
from app.schemas.reviews import AssignmentCreate, AssignmentResponse, DirectoryEntry
from app.submission_workflow import record_event, transition

router = APIRouter(prefix="/organizer", tags=["assignments"])
organizer = require_role("organizer")


class AssignmentSelection(BaseModel):
    reviewer_ids: list[int]
    due_at: AwareDatetime
    stage_number: int = Field(default=1, ge=1)


@router.put("/abstracts/{abstract_id}/versions/{number}/assignments", response_model=list[AssignmentResponse])
def replace_assignments(abstract_id: int, number: int, data: AssignmentSelection,
                        db: Session = Depends(get_db), user: User = Depends(organizer)):
    abstract = db.scalar(select(Abstract).where(Abstract.id == abstract_id).with_for_update())
    if not abstract:
        raise HTTPException(404, "Заявка не найдена")
    if abstract.status not in {"submitted", "under_review"} or not abstract.versions or abstract.versions[-1].version_number != number:
        raise HTTPException(409, "Изменять можно назначения только на текущую версию")
    version = abstract.versions[-1]
    selected = set(data.reviewer_ids)
    eligible = set(db.scalars(select(User.id).where(User.id.in_(selected), User.role == "reviewer")))
    if selected != eligible:
        raise HTTPException(400, "Рецензент не найден")
    current = {row.reviewer_id: row for row in version.reviews if row.stage_number == data.stage_number}
    if any(row.status == "completed" and key not in selected for key, row in current.items()):
        raise HTTPException(409, "Отправленное заключение нельзя удалить")
    if selected and data.due_at <= datetime.now(timezone.utc):
        raise HTTPException(400, "Укажите будущий срок проверки")
    for key, row in current.items():
        if key not in selected:
            db.delete(row)
        elif row.status == "assigned":
            row.due_at = data.due_at
    for key in selected - current.keys():
        db.add(Review(version_id=version.id, reviewer_id=key, assigned_by=user.id,
                      stage_number=data.stage_number, due_at=data.due_at))
    if selected and abstract.status == "submitted":
        transition(db, abstract, "under_review", user.id)
    elif not selected and not any(row.stage_number != data.stage_number for row in version.reviews) and abstract.status == "under_review":
        transition(db, abstract, "submitted", user.id)
    record_event(db, abstract, user.id, "Обновлены назначения")
    db.commit()
    return db.scalars(select(Review).where(Review.version_id == version.id).order_by(Review.id)).all()


@router.get("/reviewers", response_model=list[DirectoryEntry])
def reviewers(db: Session = Depends(get_db), user: User = Depends(organizer)):
    return db.scalars(select(User).where(User.role == "reviewer").order_by(User.full_name)).all()


@router.post("/abstracts/{abstract_id}/assignments", response_model=AssignmentResponse, status_code=201)
def assign_reviewer(
    abstract_id: int,
    data: AssignmentCreate,
    db: Session = Depends(get_db),
    user: User = Depends(organizer),
):
    abstract = db.scalar(select(Abstract).where(Abstract.id == abstract_id).with_for_update())
    if not abstract:
        raise HTTPException(404, "Заявка не найдена")
    if abstract.status not in ("submitted", "under_review"):
        raise HTTPException(409, "Назначение недоступно для текущего статуса")
    version = db.scalar(
        select(AbstractVersion).where(
            AbstractVersion.abstract_id == abstract.id,
            AbstractVersion.version_number == data.version_number,
        )
    )
    latest = max((item.version_number for item in abstract.versions), default=0)
    if not version or data.version_number != latest:
        raise HTTPException(409, "Назначение возможно только на текущую версию")
    reviewer = db.get(User, data.reviewer_id)
    if not reviewer or reviewer.role != "reviewer":
        raise HTTPException(400, "Рецензент не найден")
    due = data.due_at
    if due.tzinfo is None or due <= datetime.now(timezone.utc):
        raise HTTPException(400, "Укажите будущий срок с часовым поясом")
    existing = db.scalar(select(Review.id).where(
        Review.version_id == version.id,
        Review.reviewer_id == reviewer.id,
        Review.stage_number == data.stage_number,
    ))
    if existing:
        raise HTTPException(409, "Рецензент уже назначен на этот этап")
    review = Review(
        version_id=version.id, reviewer_id=reviewer.id, assigned_by=user.id,
        stage_number=data.stage_number, due_at=due,
    )
    db.add(review)
    if abstract.status == "submitted":
        transition(db, abstract, "under_review", user.id)
    record_event(db, abstract, user.id, "Назначен рецензент", reviewer.full_name)
    db.commit()
    db.refresh(review)
    return review
