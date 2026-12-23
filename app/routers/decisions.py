from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import AwareDatetime, BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import get_db, require_role
from app.mail import notify_author
from app.models import Abstract, AbstractEvent, AbstractVersion, User
from app.schemas.abstracts import AbstractDetail, AbstractResponse, ReviewDetail, VersionDetail, EventResponse
from app.schemas.reviews import Decision
from app.submission_workflow import transition

router = APIRouter(prefix="/organizer", tags=["decisions"])
organizer = require_role("organizer")


class DecisionInput(BaseModel):
    version_number: int = Field(ge=1)
    decision: Decision
    comment: str = Field(default="", max_length=20000)
    revision_deadline: AwareDatetime | None = None


def detail(db: Session, abstract: Abstract) -> AbstractDetail:
    events = db.scalars(select(AbstractEvent).where(
        AbstractEvent.abstract_id == abstract.id
    ).order_by(AbstractEvent.created_at, AbstractEvent.id)).all()
    reviews = []
    for version in abstract.versions:
        for review in version.reviews:
            reviews.append(ReviewDetail(
                id=review.id, reviewer_id=review.reviewer_id,
                reviewer_name=review.reviewer.full_name, version_number=version.version_number,
                stage_number=review.stage_number, due_at=review.due_at, status=review.status,
                decision=review.decision, comments=review.comments, reviewed_at=review.reviewed_at,
            ))
    return AbstractDetail(
        **AbstractResponse.model_validate(abstract).model_dump(exclude={"contact_email"}),
        section_title=abstract.section.title if abstract.section else None,
        owner_name=abstract.uploader.full_name, contact_email=abstract.contact_email or abstract.uploader.email,
        versions=[VersionDetail.model_validate(v) for v in abstract.versions],
        events=[EventResponse.model_validate(e) for e in events], reviews=reviews,
    )


@router.get("/abstracts", response_model=list[AbstractDetail])
def list_submissions(db: Session = Depends(get_db), user: User = Depends(organizer)):
    abstracts = db.scalars(select(Abstract).where(Abstract.status != "draft").order_by(Abstract.id)).all()
    return [detail(db, item) for item in abstracts]


@router.get("/abstracts/{abstract_id}", response_model=AbstractDetail)
def get_submission(abstract_id: int, db: Session = Depends(get_db), user: User = Depends(organizer)):
    abstract = db.get(Abstract, abstract_id)
    if not abstract:
        raise HTTPException(404, "Заявка не найдена")
    return detail(db, abstract)


@router.post("/abstracts/{abstract_id}/decision", response_model=AbstractDetail)
def decide(abstract_id: int, data: DecisionInput, db: Session = Depends(get_db), user: User = Depends(organizer)):
    abstract = db.scalar(select(Abstract).where(Abstract.id == abstract_id).with_for_update())
    if not abstract:
        raise HTTPException(404, "Заявка не найдена")
    version = db.scalar(select(AbstractVersion).where(
        AbstractVersion.abstract_id == abstract.id,
        AbstractVersion.version_number == data.version_number,
    ))
    if not version or data.version_number != max((v.version_number for v in abstract.versions), default=0):
        raise HTTPException(409, "Решение возможно только по текущей версии")
    if not version.reviews or any(review.status != "completed" for review in version.reviews):
        raise HTTPException(409, "Сначала дождитесь заключений назначенных рецензентов")
    if data.decision == "revision" and (
        not data.revision_deadline or data.revision_deadline <= datetime.now(timezone.utc)
    ):
        raise HTTPException(400, "Укажите будущий срок доработки")
    transition(db, abstract, data.decision, user.id, data.comment)
    version.organizer_decision = data.decision
    version.organizer_comment = data.comment
    version.decided_by = user.id
    version.decided_at = datetime.now(timezone.utc)
    version.revision_deadline = data.revision_deadline if data.decision == "revision" else None
    db.commit()
    notify_author(db, abstract.uploader_id, abstract.contact_email or abstract.uploader.email,
                  "Решение по заявке", f"Заявка «{abstract.title}»: {data.decision}.\n{data.comment}")
    return detail(db, abstract)
