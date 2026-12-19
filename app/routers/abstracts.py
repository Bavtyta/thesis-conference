import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.deps import get_current_user, get_db, require_role
from app.mail import notify_author
from app.models import Abstract, AbstractEvent, AbstractVersion, Section, User
from app.schemas.abstracts import AbstractData, AbstractResponse, EventResponse, VersionDetail, VersionResponse
from app.submission_workflow import record_event, transition

router = APIRouter(prefix="/abstracts", tags=["abstracts"])
require_author = require_role("participant")

UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads"
ALLOWED_FORMATS = {"pdf", "docx"}
MAX_FILE_SIZE = 10 * 1024 * 1024
REQUIRED_FOR_SUBMIT = ("title", "authors", "affiliation", "annotation", "section_id")


def get_own_abstract(
    db: Session, abstract_id: int, user: User, lock: bool = False
) -> Abstract:
    query = select(Abstract).where(
        Abstract.id == abstract_id, Abstract.uploader_id == user.id
    )
    if lock:
        query = query.with_for_update()
    abstract = db.scalar(query)
    if abstract is None:
        raise HTTPException(404, "Заявка не найдена")
    return abstract


def get_own_draft(db: Session, abstract_id: int, user: User) -> Abstract:
    abstract = get_own_abstract(db, abstract_id, user, lock=True)
    if abstract.status != "draft":
        raise HTTPException(409, "Изменять можно только черновик")
    return abstract


def check_section(db: Session, section_id: int | None) -> None:
    if section_id is not None and db.get(Section, section_id) is None:
        raise HTTPException(400, "Секция не найдена")


def submission_fields(data: AbstractData, partial: bool = False) -> dict:
    fields = data.model_dump(exclude_unset=partial)
    if "authors_data" in fields and fields["authors_data"] is not None:
        fields["authors"] = ", ".join(item["name"] for item in fields["authors_data"])
        fields["affiliation"] = ", ".join(dict.fromkeys(
            item["organization"] for item in fields["authors_data"]
        ))[:255]
    return fields


@router.post("", response_model=AbstractResponse, status_code=201)
def create_abstract(
    data: AbstractData,
    db: Session = Depends(get_db),
    user: User = Depends(require_author),
):
    check_section(db, data.section_id)
    abstract = Abstract(uploader_id=user.id, **submission_fields(data))
    db.add(abstract)
    db.flush()
    record_event(db, abstract, user.id, "Черновик создан")
    db.commit()
    db.refresh(abstract)
    return abstract


@router.get("", response_model=list[AbstractResponse])
def list_abstracts(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = select(Abstract).where(Abstract.uploader_id == user.id).order_by(Abstract.id)
    return db.scalars(query).all()


@router.get("/{abstract_id}", response_model=AbstractResponse)
def get_abstract(
    abstract_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return get_own_abstract(db, abstract_id, user)


@router.patch("/{abstract_id}", response_model=AbstractResponse)
def update_abstract(
    abstract_id: int,
    data: AbstractData,
    db: Session = Depends(get_db),
    user: User = Depends(require_author),
):
    abstract = get_own_draft(db, abstract_id, user)
    changes = submission_fields(data, partial=True)
    check_section(db, changes.get("section_id"))
    for field, value in changes.items():
        setattr(abstract, field, value)
    abstract.updated_at = func.now()
    db.commit()
    db.refresh(abstract)
    return abstract


@router.delete("/{abstract_id}", status_code=204)
def delete_draft(abstract_id: int, db: Session = Depends(get_db), user: User = Depends(require_author)):
    abstract = get_own_draft(db, abstract_id, user)
    paths = [UPLOAD_DIR / Path(version.file_url).name for version in abstract.versions]
    for version in list(abstract.versions):
        db.delete(version)
    db.query(AbstractEvent).filter(AbstractEvent.abstract_id == abstract.id).delete()
    db.delete(abstract)
    db.commit()
    for path in paths:
        path.unlink(missing_ok=True)


@router.post("/{abstract_id}/submit", response_model=AbstractResponse)
def submit_abstract(
    abstract_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_author),
):
    abstract = get_own_draft(db, abstract_id, user)
    missing = [
        name
        for name in REQUIRED_FOR_SUBMIT
        if not str(getattr(abstract, name) or "").strip()
    ]
    if missing:
        raise HTTPException(400, f"Не заполнены поля: {', '.join(missing)}")
    if abstract.authors_data is not None and (
        not abstract.contact_email or any(
            not author["name"].strip() or not author["organization"].strip()
            for author in abstract.authors_data
        )
    ):
        raise HTTPException(400, "Заполните сведения об авторах и контактный email")
    if not abstract.versions:
        raise HTTPException(400, "Загрузите файл тезисов")
    transition(db, abstract, "submitted", user.id)
    db.commit()
    notify_author(db, user.id, abstract.contact_email or user.email,
                  "Заявка получена", abstract.title or "")
    db.refresh(abstract)
    return abstract


@router.post("/{abstract_id}/versions", response_model=VersionResponse, status_code=201)
def upload_version(
    abstract_id: int,
    file: UploadFile = File(...),
    change_description: str | None = Form(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(require_author),
):
    # Блокировка строки заявки не даёт двум загрузкам получить один номер версии
    abstract = get_own_abstract(db, abstract_id, user, lock=True)
    if abstract.status not in ("draft", "revision"):
        raise HTTPException(409, "Загрузка доступна только для черновика или доработки")
    if abstract.status == "revision" and not (change_description or "").strip():
        raise HTTPException(400, "Укажите описание изменений")

    original_name = Path(file.filename or "").name
    file_format = Path(original_name).suffix.lower().lstrip(".")
    if file_format not in ALLOWED_FORMATS:
        raise HTTPException(400, "Допустимы только файлы .pdf и .docx")
    if len(original_name) > 255:
        raise HTTPException(400, "Слишком длинное имя файла")

    content = file.file.read(MAX_FILE_SIZE + 1)
    if not content:
        raise HTTPException(400, "Файл пустой")
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(413, "Размер файла превышает 10 МБ")

    last_number = db.scalar(
        select(func.max(AbstractVersion.version_number)).where(
            AbstractVersion.abstract_id == abstract.id
        )
    )
    if abstract.status == "revision":
        previous = db.scalar(
            select(AbstractVersion).where(
                AbstractVersion.abstract_id == abstract.id,
                AbstractVersion.version_number == last_number,
            )
        )
        if previous and previous.revision_deadline and datetime.now(timezone.utc) > previous.revision_deadline:
            raise HTTPException(409, "Срок доработки истёк")
    stored_name = f"{uuid.uuid4().hex}.{file_format}"
    path = UPLOAD_DIR / stored_name
    UPLOAD_DIR.mkdir(exist_ok=True)
    path.write_bytes(content)

    previous_path = None
    version = abstract.versions[-1] if abstract.status == "draft" and abstract.versions else None
    if version:
        previous_path = UPLOAD_DIR / Path(version.file_url).name
        version.file_name = original_name
        version.file_url = f"uploads/{stored_name}"
        version.file_format = file_format
        version.file_size = len(content)
        version.change_description = change_description or "Первоначальная версия"
        version.uploaded_at = func.now()
    else:
        version = AbstractVersion(
            abstract_id=abstract.id,
            version_number=(last_number or 0) + 1,
            file_name=original_name,
            file_url=f"uploads/{stored_name}",
            file_format=file_format,
            file_size=len(content),
            change_description=change_description or "Первоначальная версия",
        )
        db.add(version)
    is_revision = abstract.status == "revision"
    if is_revision:
        transition(db, abstract, "submitted", user.id, change_description)
    try:
        db.commit()
    except Exception:
        path.unlink(missing_ok=True)
        raise
    db.refresh(version)
    if previous_path:
        previous_path.unlink(missing_ok=True)
    if is_revision:
        notify_author(db, user.id, abstract.contact_email or user.email,
                      f"Получена версия v{version.version_number}", change_description or "")
    return version


@router.get("/{abstract_id}/versions", response_model=list[VersionDetail])
def list_versions(
    abstract_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    abstract = get_own_abstract(db, abstract_id, user)
    return db.scalars(
        select(AbstractVersion)
        .where(AbstractVersion.abstract_id == abstract.id)
        .order_by(AbstractVersion.version_number)
    ).all()


@router.get("/{abstract_id}/events", response_model=list[EventResponse])
def list_events(
    abstract_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    abstract = get_own_abstract(db, abstract_id, user)
    return db.scalars(
        select(AbstractEvent)
        .where(AbstractEvent.abstract_id == abstract.id)
        .order_by(AbstractEvent.created_at, AbstractEvent.id)
    ).all()


@router.get("/{abstract_id}/versions/{number}/file", response_class=FileResponse)
def version_file(abstract_id: int, number: int, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    version = db.scalar(select(AbstractVersion).where(
        AbstractVersion.abstract_id == abstract_id,
        AbstractVersion.version_number == number,
    ))
    if not version:
        raise HTTPException(404, "Файл не найден")
    allowed = user.role == "organizer" or version.abstract.uploader_id == user.id
    if user.role == "reviewer":
        allowed = any(review.reviewer_id == user.id for review in version.reviews)
    path = UPLOAD_DIR / Path(version.file_url).name
    if not allowed or not path.is_file():
        raise HTTPException(404, "Файл не найден")
    return FileResponse(path, filename=version.file_name, media_type="application/octet-stream",
                        headers={"Cache-Control": "private, no-store"})


@router.get("/{abstract_id}/feedback")
def version_feedback(abstract_id: int, db: Session = Depends(get_db),
                     user: User = Depends(get_current_user)):
    abstract = get_own_abstract(db, abstract_id, user)
    return {
        "comments": {version.version_number: [
            comment for review in version.reviews if review.status == "completed"
            for comment in (review.comments or [])
        ] for version in abstract.versions if version.organizer_decision},
        "awaiting_decision": bool(abstract.status == "under_review" and abstract.versions
            and abstract.versions[-1].reviews
            and all(review.status == "completed" for review in abstract.versions[-1].reviews)),
    }
