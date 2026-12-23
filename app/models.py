import uuid
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(150))
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), server_default="participant")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    abstracts: Mapped[list["Abstract"]] = relationship(back_populates="uploader")

    __table_args__ = (
        CheckConstraint(
            "role IN ('participant', 'reviewer', 'organizer')",
            name="ck_users_role",
        ),
    )


class Section(Base):
    __tablename__ = "sections"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200), unique=True)
    description: Mapped[str | None] = mapped_column(Text)

    abstracts: Mapped[list["Abstract"]] = relationship(back_populates="section")


class Abstract(Base):
    __tablename__ = "abstracts"

    id: Mapped[int] = mapped_column(primary_key=True)
    uploader_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    section_id: Mapped[int | None] = mapped_column(ForeignKey("sections.id"))
    title: Mapped[str | None] = mapped_column(String(300))
    authors: Mapped[str | None] = mapped_column(Text)
    affiliation: Mapped[str | None] = mapped_column(String(255))
    authors_data: Mapped[list[dict[str, str]] | None] = mapped_column(JSON)
    contact_email: Mapped[str | None] = mapped_column(String(255))
    annotation: Mapped[str | None] = mapped_column(String(600))
    status: Mapped[str] = mapped_column(String(20), server_default="draft")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    uploader: Mapped[User] = relationship(back_populates="abstracts")
    section: Mapped[Section | None] = relationship(back_populates="abstracts")
    versions: Mapped[list["AbstractVersion"]] = relationship(
        back_populates="abstract", order_by="AbstractVersion.version_number"
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('draft', 'submitted', 'under_review', "
            "'revision', 'accepted', 'rejected')",
            name="ck_abstracts_status",
        ),
    )


class AbstractVersion(Base):
    __tablename__ = "abstract_versions"

    id: Mapped[int] = mapped_column(primary_key=True)
    abstract_id: Mapped[int] = mapped_column(ForeignKey("abstracts.id"))
    version_number: Mapped[int] = mapped_column(Integer)
    file_name: Mapped[str] = mapped_column(String(255))
    file_url: Mapped[str] = mapped_column(String(500))
    file_format: Mapped[str] = mapped_column(String(4))
    file_size: Mapped[int] = mapped_column(Integer)
    change_description: Mapped[str | None] = mapped_column(Text)
    organizer_decision: Mapped[str | None] = mapped_column(String(20))
    organizer_comment: Mapped[str | None] = mapped_column(Text)
    decided_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    revision_deadline: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    abstract: Mapped[Abstract] = relationship(back_populates="versions")
    decider: Mapped[User | None] = relationship()
    reviews: Mapped[list["Review"]] = relationship(back_populates="version")

    __table_args__ = (
        UniqueConstraint(
            "abstract_id", "version_number", name="uq_abstract_versions_number"
        ),
        CheckConstraint("version_number >= 1", name="ck_abstract_versions_number"),
        CheckConstraint(
            "file_format IN ('pdf', 'docx')", name="ck_abstract_versions_format"
        ),
        CheckConstraint(
            "file_size BETWEEN 1 AND 10485760", name="ck_abstract_versions_size"
        ),
        CheckConstraint(
            "organizer_decision IN ('accepted', 'rejected', 'revision')",
            name="ck_abstract_versions_decision",
        ),
    )


class Review(Base):
    __tablename__ = "reviews"

    id: Mapped[int] = mapped_column(primary_key=True)
    version_id: Mapped[int] = mapped_column(ForeignKey("abstract_versions.id"))
    reviewer_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    assigned_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    stage_number: Mapped[int] = mapped_column(Integer, server_default=text("1"))
    status: Mapped[str] = mapped_column(String(20), server_default="assigned")
    decision: Mapped[str | None] = mapped_column(String(20))
    comments: Mapped[list[str] | None] = mapped_column(
        postgresql.ARRAY(Text)
    )
    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    draft_decision: Mapped[str | None] = mapped_column(String(20))
    draft_comments: Mapped[str | None] = mapped_column(Text)
    draft_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    version: Mapped[AbstractVersion] = relationship(back_populates="reviews")
    reviewer: Mapped[User] = relationship(foreign_keys=[reviewer_id])
    assigner: Mapped[User] = relationship(foreign_keys=[assigned_by])

    __table_args__ = (
        UniqueConstraint(
            "version_id", "reviewer_id", "stage_number",
            name="uq_reviews_assignment",
        ),
        CheckConstraint("stage_number >= 1", name="ck_reviews_stage"),
        CheckConstraint(
            "status IN ('assigned', 'completed')", name="ck_reviews_status"
        ),
        CheckConstraint(
            "decision IN ('accepted', 'rejected', 'revision')",
            name="ck_reviews_decision",
        ),
    )


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    sender_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True)
    )
    recipient_email: Mapped[str] = mapped_column(String(255))
    subject: Mapped[str] = mapped_column(String(200))
    message: Mapped[str] = mapped_column(Text)
    status_filter: Mapped[str | None] = mapped_column(String(200))
    delivery_status: Mapped[str] = mapped_column(
        String(20), server_default="pending"
    )
    error_message: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    user: Mapped[User] = relationship(foreign_keys=[user_id])
    sender: Mapped[User | None] = relationship(foreign_keys=[sender_id])

    __table_args__ = (
        UniqueConstraint(
            "batch_id", "user_id", name="uq_notifications_batch_user"
        ),
        CheckConstraint(
            "delivery_status IN ('pending', 'sent', 'failed')",
            name="ck_notifications_delivery_status",
        ),
    )


class AbstractEvent(Base):
    __tablename__ = "abstract_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    abstract_id: Mapped[int] = mapped_column(ForeignKey("abstracts.id", ondelete="CASCADE"))
    actor_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    title: Mapped[str] = mapped_column(String(200))
    detail: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
