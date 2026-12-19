"""Initialize conference sections for a fresh database."""

from alembic import op

revision = "20261219_sections"
down_revision = "20261219_contacts"
branch_labels = None
depends_on = None


def upgrade():
    op.execute(
        "INSERT INTO sections (title) VALUES ('Информатика'), ('Инженерия'), "
        "('Экономика'), ('Экология') ON CONFLICT (title) DO NOTHING"
    )


def downgrade():
    # Sections may be in use or may have existed before this migration.
    pass
