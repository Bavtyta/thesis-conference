from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import get_db, require_role
from app.mail import notify_author
from app.models import Abstract, AbstractVersion, Review, User
from app.schemas.reviews import ReviewDraftInput, ReviewQueueItem, ReviewRecord, ReviewSubmitInput
from app.submission_workflow import record_event

router = APIRouter(prefix="/reviews", tags=["reviews"])
reviewer = require_role("reviewer")


def review_record(review: Review) -> ReviewRecord:
    return ReviewRecord(
        version_number=review.version.version_number,
        decision=review.decision,
        comments=review.comments or [],
        reviewed_at=review.reviewed_at,
    )


def queue_item(db: Session, review: Review) -> ReviewQueueItem:
    version = review.version
    abstract = version.abstract
    previous = db.scalars(
        select(Review).join(AbstractVersion).where(
            AbstractVersion.abstract_id == abstract.id,
            AbstractVersion.version_number < version.version_number,
            Review.reviewer_id == review.reviewer_id,
            Review.status == "completed",
        ).order_by(AbstractVersion.version_number, Review.id)
    ).all()
    return ReviewQueueItem(
        id=review.id, abstract_id=abstract.id, title=abstract.title or "",
        section=abstract.section.title if abstract.section else "",
        annotation=abstract.annotation or "", version_number=version.version_number,
        file_name=version.file_name, uploaded_at=version.uploaded_at,
        change_description=version.change_description, due_at=review.due_at,
        status=review.status, draft_decision=review.draft_decision,
        draft_comments=review.draft_comments, draft_updated_at=review.draft_updated_at,
        review=review_record(review) if review.status == "completed" else None,
        previous_reviews=[review_record(item) for item in previous],
    )


def own_review(db: Session, review_id: int, user_id: int) -> Review:
    abstract_id = db.scalar(
        select(AbstractVersion.abstract_id).join(Review).where(
            Review.id == review_id, Review.reviewer_id == user_id,
        )
    )
    if abstract_id is None:
        raise HTTPException(404, "Назначение не найдено")
    db.scalar(select(Abstract.id).where(Abstract.id == abstract_id).with_for_update())
    review = db.scalar(select(Review).where(
        Review.id == review_id, Review.reviewer_id == user_id,
    ).with_for_update())
    if not review:
        raise HTTPException(404, "Назначение не найдено")
    if review.status != "assigned":
        raise HTTPException(409, "Рецензия уже отправлена")
    if review.version.abstract.status != "under_review":
        raise HTTPException(409, "Рассмотрение завершено")
    return review


@router.get("", response_model=list[ReviewQueueItem])
def queue(db: Session = Depends(get_db), user: User = Depends(reviewer)):
    reviews = db.scalars(select(Review).where(Review.reviewer_id == user.id).order_by(Review.id)).all()
    return [queue_item(db, item) for item in reviews]


@router.patch("/{review_id}/draft", response_model=ReviewQueueItem)
def save_draft(review_id: int, data: ReviewDraftInput, db: Session = Depends(get_db), user: User = Depends(reviewer)):
    review = own_review(db, review_id, user.id)
    review.draft_decision = data.decision
    review.draft_comments = data.comments
    review.draft_updated_at = datetime.now(timezone.utc)
    db.commit()
    return queue_item(db, review)


@router.post("/{review_id}/submit", response_model=ReviewQueueItem)
def submit_review(review_id: int, data: ReviewSubmitInput, db: Session = Depends(get_db), user: User = Depends(reviewer)):
    review = own_review(db, review_id, user.id)
    review.decision = data.decision
    review.comments = [line.strip() for line in data.comments.splitlines() if line.strip()]
    review.status = "completed"
    review.reviewed_at = datetime.now(timezone.utc)
    review.draft_decision = review.draft_comments = review.draft_updated_at = None
    abstract = review.version.abstract
    record_event(db, abstract, user.id, "Рецензия отправлена")
    db.commit()
    notify_author(db, abstract.uploader_id, abstract.contact_email or abstract.uploader.email,
                  "Получено заключение по заявке", abstract.title or "")
    return queue_item(db, review)
