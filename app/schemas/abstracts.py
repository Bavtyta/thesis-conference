from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class AuthorData(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    organization: str = Field(min_length=1, max_length=255)


class AbstractData(BaseModel):
    """Поля черновика: все необязательны, проверяются на полноту при подаче."""

    section_id: int | None = None
    title: str | None = Field(default=None, max_length=300)
    authors: str | None = None
    affiliation: str | None = Field(default=None, max_length=255)
    annotation: str | None = Field(default=None, max_length=600)
    authors_data: list[AuthorData] | None = None
    contact_email: EmailStr | None = None


class AbstractResponse(AbstractData):
    model_config = ConfigDict(from_attributes=True)

    id: int
    uploader_id: int
    status: str
    created_at: datetime
    updated_at: datetime
    submitted_at: datetime | None


class VersionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    abstract_id: int
    version_number: int
    file_name: str
    file_url: str
    file_format: str
    file_size: int
    change_description: str | None
    uploaded_at: datetime


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    title: str
    detail: str | None
    created_at: datetime


class VersionDetail(VersionResponse):
    organizer_decision: str | None
    organizer_comment: str | None
    revision_deadline: datetime | None
    decided_at: datetime | None


class ReviewDetail(BaseModel):
    id: int
    reviewer_id: int
    reviewer_name: str
    version_number: int
    stage_number: int
    due_at: datetime | None
    status: str
    decision: str | None
    comments: list[str] | None
    reviewed_at: datetime | None


class AbstractDetail(AbstractResponse):
    section_title: str | None
    owner_name: str
    contact_email: str
    versions: list[VersionDetail]
    events: list[EventResponse]
    reviews: list[ReviewDetail]
