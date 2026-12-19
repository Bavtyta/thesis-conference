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
