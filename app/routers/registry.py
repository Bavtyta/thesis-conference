from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import get_db
from app.models import Abstract, Section

router = APIRouter(prefix="/registry", tags=["registry"])


class PublicReport(BaseModel):
    id: int
    title: str
    authors: str
    affiliation: str
    annotation: str


class PublicSection(BaseModel):
    id: int
    title: str
    reports: list[PublicReport]


@router.get("", response_model=list[PublicSection])
def registry(db: Session = Depends(get_db)):
    sections = db.scalars(select(Section).order_by(Section.title)).all()
    reports = db.scalars(
        select(Abstract).where(Abstract.status == "accepted").order_by(Abstract.id)
    ).all()
    return [
        PublicSection(
            id=section.id, title=section.title,
            reports=[
                PublicReport(id=item.id, title=item.title or "", authors=item.authors or "",
                             affiliation=item.affiliation or "", annotation=item.annotation or "")
                for item in reports if item.section_id == section.id
            ],
        )
        for section in sections
    ]
