from pydantic import BaseModel, ConfigDict, Field


class SectionCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None


class SectionUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None


class SectionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None