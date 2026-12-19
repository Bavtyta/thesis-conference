from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models import Abstract, AbstractEvent

TRANSITIONS = {
    "draft": {"submitted"},
    "submitted": {"under_review"},
    "under_review": {"submitted", "revision", "accepted", "rejected"},
    "revision": {"submitted"},
    "accepted": set(),
    "rejected": set(),
}


def record_event(db: Session, abstract: Abstract, actor_id: int, title: str, detail: str | None = None):
    db.add(AbstractEvent(abstract_id=abstract.id, actor_id=actor_id, title=title, detail=detail))


def transition(db: Session, abstract: Abstract, target: str, actor_id: int, detail: str | None = None):
    if target not in TRANSITIONS.get(abstract.status, set()):
        raise HTTPException(409, f"Переход {abstract.status} → {target} недоступен")
    now = datetime.now(timezone.utc)
    abstract.status = target
    abstract.updated_at = now
    if target == "submitted" and abstract.submitted_at is None:
        abstract.submitted_at = now
    titles = {
        "submitted": "Заявка подана",
        "under_review": "Начато рецензирование",
        "revision": "Требуются правки",
        "accepted": "Доклад принят",
        "rejected": "Доклад отклонён",
    }
    record_event(db, abstract, actor_id, titles[target], detail)
