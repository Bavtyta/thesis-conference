"""initial_schema
Revision ID: debe2689b7f8
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = 'debe2689b7f8'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
##1
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("full_name", sa.String(150), nullable=False),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("role", sa.String(20), nullable=False,
                  server_default="participant"),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),

        sa.CheckConstraint(
            "role IN ('participant', 'reviewer', 'organizer')",
            name="ck_users_role"
        ),
    )
##2
    op.create_table(
        "sections",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(200), nullable=False, unique=True),
        sa.Column("description", sa.Text(), nullable=True),
    )
##3
    op.create_table(
        "abstracts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("uploader_id", sa.Integer(),
                  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("section_id", sa.Integer(),
                  sa.ForeignKey("sections.id"), nullable=True),
        sa.Column("title", sa.String(300), nullable=True),
        sa.Column("authors", sa.Text(), nullable=True),
        sa.Column("affiliation", sa.String(255), nullable=True),
        sa.Column("annotation", sa.String(600), nullable=True),
        sa.Column("status", sa.String(20), nullable=False,
                  server_default="draft"),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column("submitted_at", sa.DateTime(timezone=True),
                  nullable=True),

        sa.CheckConstraint(
            "status IN ('draft', 'submitted', 'under_review', "
            "'revision', 'accepted', 'rejected')",
            name="ck_abstracts_status"
        ),
    )
##4
    op.create_table(
        "abstract_versions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("abstract_id", sa.Integer(),
                  sa.ForeignKey("abstracts.id"), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("file_name", sa.String(255), nullable=False),
        sa.Column("file_url", sa.String(500), nullable=False),
        sa.Column("file_format", sa.String(4), nullable=False),
        sa.Column("file_size", sa.Integer(), nullable=False),
        sa.Column("change_description", sa.Text(), nullable=True),
        sa.Column("organizer_decision", sa.String(20), nullable=True),
        sa.Column("organizer_comment", sa.Text(), nullable=True),
        sa.Column("decided_by", sa.Integer(),
                  sa.ForeignKey("users.id"), nullable=True),
        sa.Column("revision_deadline", sa.DateTime(timezone=True),
                  nullable=True),
        sa.Column("decided_at", sa.DateTime(timezone=True),
                  nullable=True),
        sa.Column("uploaded_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),

        sa.UniqueConstraint(
            "abstract_id", "version_number",
            name="uq_abstract_versions_number"
        ),
        sa.CheckConstraint(
            "version_number >= 1",
            name="ck_abstract_versions_number"
        ),
        sa.CheckConstraint(
            "file_format IN ('pdf', 'docx')",
            name="ck_abstract_versions_format"
        ),
        sa.CheckConstraint(
            "file_size BETWEEN 1 AND 10485760",
            name="ck_abstract_versions_size"
        ),
        sa.CheckConstraint(
            "organizer_decision IN ('accepted', 'rejected', 'revision')",
            name="ck_abstract_versions_decision"
        ),
    )
##5
    op.create_table(
        "reviews",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("version_id", sa.Integer(),
                  sa.ForeignKey("abstract_versions.id"), nullable=False),
        sa.Column("reviewer_id", sa.Integer(),
                  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("assigned_by", sa.Integer(),
                  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("stage_number", sa.Integer(), nullable=False,
                  server_default=sa.text("1")),
        sa.Column("status", sa.String(20), nullable=False,
                  server_default="assigned"),
        sa.Column("decision", sa.String(20), nullable=True),
        sa.Column("comments", postgresql.ARRAY(sa.Text()), nullable=True),
        sa.Column("assigned_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column("reviewed_at", sa.DateTime(timezone=True),
                  nullable=True),

        sa.UniqueConstraint(
            "version_id", "reviewer_id", "stage_number",
            name="uq_reviews_assignment"
        ),
        sa.CheckConstraint(
            "stage_number >= 1",
            name="ck_reviews_stage"
        ),
        sa.CheckConstraint(
            "status IN ('assigned', 'completed')",
            name="ck_reviews_status"
        ),
        sa.CheckConstraint(
            "decision IN ('accepted', 'rejected', 'revision')",
            name="ck_reviews_decision"
        ),
    )
##6
    op.create_table(
        "notifications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(),
                  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("sender_id", sa.Integer(),
                  sa.ForeignKey("users.id"), nullable=True),
        sa.Column("batch_id", postgresql.UUID(as_uuid=True),
                  nullable=True),
        sa.Column("recipient_email", sa.String(255), nullable=False),
        sa.Column("subject", sa.String(200), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("status_filter", sa.String(20), nullable=True),
        sa.Column("delivery_status", sa.String(20), nullable=False,
                  server_default="pending"),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column("sent_at", sa.DateTime(timezone=True),
                  nullable=True),

        sa.UniqueConstraint(
            "batch_id", "user_id",
            name="uq_notifications_batch_user"
        ),
        sa.CheckConstraint(
            "delivery_status IN ('pending', 'sent', 'failed')",
            name="ck_notifications_delivery_status"
        ),
    )


def downgrade() -> None:
    op.drop_table("notifications")
    op.drop_table("reviews")
    op.drop_table("abstract_versions")
    op.drop_table("abstracts")
    op.drop_table("sections")
    op.drop_table("users")
