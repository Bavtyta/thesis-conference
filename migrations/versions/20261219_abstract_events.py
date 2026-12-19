"""Store the history of submission transitions."""

from alembic import op
import sqlalchemy as sa

revision = "20261219_events"
down_revision = "debe2689b7f8"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "abstract_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("abstract_id", sa.Integer(), sa.ForeignKey("abstracts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("actor_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("detail", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.execute(
        "INSERT INTO abstract_events (abstract_id, actor_id, title, created_at) "
        "SELECT id, uploader_id, 'Черновик создан', created_at FROM abstracts"
    )
    op.execute(
        "INSERT INTO abstract_events (abstract_id, actor_id, title, created_at) "
        "SELECT id, uploader_id, 'Заявка подана', submitted_at FROM abstracts WHERE submitted_at IS NOT NULL"
    )


def downgrade():
    op.drop_table("abstract_events")
