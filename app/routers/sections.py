from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import get_db, require_role
from app.models import Abstract, Section, User
from app.schemas.sections import SectionCreate, SectionResponse, SectionUpdate

router = APIRouter(prefix="/sections", tags=["sections"])


def get_section_or_404(db: Session, section_id: int) -> Section:
    section = db.get(Section, section_id)
    if section is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Секция не найдена",
        )
    return section


def ensure_title_free(db: Session, title: str, exclude_id: int | None = None) -> None:
    query = select(Section).where(Section.title == title)
    if exclude_id is not None:
        query = query.where(Section.id != exclude_id)
    if db.scalar(query) is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Секция с таким названием уже существует",
        )


@router.get("", response_model=list[SectionResponse])
def list_sections(db: Session = Depends(get_db)):
    return db.scalars(select(Section).order_by(Section.id)).all()


@router.post("", response_model=SectionResponse, status_code=status.HTTP_201_CREATED)
def create_section(
    data: SectionCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("organizer")),
):
    ensure_title_free(db, data.title)
    section = Section(title=data.title, description=data.description)
    db.add(section)
    db.commit()
    db.refresh(section)
    return section


@router.patch("/{section_id}", response_model=SectionResponse)
def update_section(
    section_id: int,
    data: SectionUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("organizer")),
):
    section = get_section_or_404(db, section_id)
    fields = data.model_dump(exclude_unset=True)
    if "title" in fields:
        if fields["title"] is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Название секции не может быть пустым",
            )
        ensure_title_free(db, fields["title"], exclude_id=section_id)
    for name, value in fields.items():
        setattr(section, name, value)
    db.commit()
    db.refresh(section)
    return section


@router.delete("/{section_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_section(
    section_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("organizer")),
):
    section = get_section_or_404(db, section_id)
    has_abstracts = db.scalar(
        select(Abstract.id).where(Abstract.section_id == section_id).limit(1)
    )
    if has_abstracts is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя удалить секцию, к которой привязаны тезисы",
        )
    db.delete(section)
    db.commit()