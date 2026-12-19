"""Persist unfinished review drafts."""

from alembic import op
import sqlalchemy as sa

revision = "20261219_drafts"
down_revision = "20261219_due"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("reviews", sa.Column("draft_decision", sa.String(20)))
    op.add_column("reviews", sa.Column("draft_comments", sa.Text()))
    op.add_column("reviews", sa.Column("draft_updated_at", sa.DateTime(timezone=True)))


def downgrade():
    op.drop_column("reviews", "draft_updated_at")
    op.drop_column("reviews", "draft_comments")
    op.drop_column("reviews", "draft_decision")
