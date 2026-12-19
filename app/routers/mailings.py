import uuid
from collections import defaultdict
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import and_, exists, func, or_, select
from sqlalchemy.orm import Session

from app.deps import get_db, require_role
from app.mail import deliver
from app.models import Abstract, AbstractVersion, Notification, Review, User

Status = Literal["draft", "submitted", "under_review", "awaiting_decision", "revision", "accepted", "rejected"]
router = APIRouter(prefix="/organizer/mailings", tags=["mailings"])
organizer = require_role("organizer")


class FilterInput(BaseModel):
    status_filter: list[Status] = Field(min_length=1)


class MailingInput(FilterInput):
    subject: str = Field(min_length=1, max_length=200)
    message: str = Field(min_length=1, max_length=20000)


def recipients(db: Session, statuses: list[str]) -> list[tuple[int, str]]:
    latest = select(AbstractVersion.id).where(AbstractVersion.abstract_id == Abstract.id).order_by(
        AbstractVersion.version_number.desc()
    ).limit(1).correlate(Abstract).scalar_subquery()
    all_complete = and_(
        exists(select(Review.id).where(Review.version_id == latest)),
        ~exists(select(Review.id).where(Review.version_id == latest, Review.status != "completed")),
    )
    filters = [Abstract.status.in_(set(statuses) - {"under_review", "awaiting_decision"})]
    if "awaiting_decision" in statuses:
        filters.append(and_(Abstract.status == "under_review", all_complete))
    if "under_review" in statuses:
        filters.append(and_(Abstract.status == "under_review", ~all_complete))
    address = func.lower(func.coalesce(Abstract.contact_email, User.email))
    return [(user_id, email) for user_id, email in db.execute(
        select(func.min(User.id), address).select_from(User).join(Abstract, Abstract.uploader_id == User.id)
        .where(or_(*filters)).group_by(address).order_by(address)
    )]


@router.post("/preview")
def preview(data: FilterInput, db: Session = Depends(get_db), user: User = Depends(organizer)):
    return {"recipients": [email for _, email in recipients(db, data.status_filter)]}


@router.post("", status_code=201)
def send(data: MailingInput, db: Session = Depends(get_db), user: User = Depends(organizer)):
    targets = recipients(db, data.status_filter)
    if not targets:
        raise HTTPException(400, "Нет получателей для выбранных статусов")
    batch = uuid.uuid4()
    entries = [
        Notification(
            user_id=user_id, sender_id=user.id, batch_id=batch,
            recipient_email=email, subject=data.subject, message=data.message,
            status_filter=",".join(sorted(set(data.status_filter))),
            delivery_status="pending",
        )
        for user_id, email in targets
    ]
    db.add_all(entries)
    db.commit()
    for entry in entries:
        deliver(db, entry)
    return {"batch_id": batch, "count": len(entries),
            "sent": sum(e.delivery_status == "sent" for e in entries),
            "failed": sum(e.delivery_status == "failed" for e in entries)}


@router.get("")
def journal(db: Session = Depends(get_db), user: User = Depends(organizer)):
    entries = db.scalars(select(Notification).order_by(Notification.created_at.desc(), Notification.id.desc())).all()
    groups = defaultdict(list)
    for entry in entries:
        groups[str(entry.batch_id) if entry.batch_id else f"single-{entry.id}"].append(entry)
    return [
        {
            "id": key, "created_at": group[0].created_at,
            "subject": group[0].subject, "message": group[0].message,
            "type": "bulk" if group[0].batch_id else "automatic",
            "recipients": [entry.recipient_email for entry in group],
            "delivery_status": "failed" if any(e.delivery_status == "failed" for e in group)
            else "pending" if any(e.delivery_status == "pending" for e in group) else "sent",
            "errors": [entry.error_message for entry in group if entry.error_message],
        }
        for key, group in groups.items()
    ]
