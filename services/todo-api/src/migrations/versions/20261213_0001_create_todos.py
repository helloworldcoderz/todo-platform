"""Create todos table

Revision ID: 20261213_0001
Revises:
Create Date: 2026-12-13
"""

import sqlalchemy as sa
from alembic import op

revision = "20261213_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "todos",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=50), nullable=False),
        sa.Column("description", sa.String(length=100), nullable=False),
        sa.Column(
            "status",
            sa.Enum("todo", "in_progress", "done", name="todostatus"),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_todos_owner_created", "todos", ["owner_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_todos_owner_created", table_name="todos")
    op.drop_table("todos")
    op.execute("DROP TYPE IF EXISTS todostatus")
