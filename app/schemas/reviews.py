from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Decision = Literal["accepted", "revision", "rejected"]


class AssignmentCreate(BaseModel):
    version_number: int = Field(ge=1)
    reviewer_id: int
    stage_number: int = Field(default=1, ge=1)
    due_at: datetime


class AssignmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    version_id: int
    reviewer_id: int
    stage_number: int
    status: str
    due_at: datetime | None
    assigned_at: datetime
    decision: str | None
    comments: list[str] | None
    reviewed_at: datetime | None


class DirectoryEntry(BaseModel):
    id: int
    full_name: str


class ReviewDraftInput(BaseModel):
    decision: Decision | None = None
    comments: str = Field(default="", max_length=20000)


class ReviewSubmitInput(ReviewDraftInput):
    decision: Decision


class ReviewRecord(BaseModel):
    version_number: int
    decision: Decision
    comments: list[str]
    reviewed_at: datetime


class ReviewQueueItem(BaseModel):
    id: int
    abstract_id: int
    title: str
    section: str
    annotation: str
    version_number: int
    file_name: str
    uploaded_at: datetime
    change_description: str | None
    due_at: datetime | None
    status: str
    draft_decision: Decision | None
    draft_comments: str | None
    draft_updated_at: datetime | None
    review: ReviewRecord | None
    previous_reviews: list[ReviewRecord]
