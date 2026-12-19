import asyncio
import importlib.util
import os
import subprocess
import sys
from pathlib import Path
from uuid import UUID, uuid4

from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import create_async_engine
from testcontainers.community.postgres import PostgresContainer

SERVICE_ROOT = Path(__file__).resolve().parents[1]
MIGRATION_PATH = (
    SERVICE_ROOT
    / "src"
    / "migrations"
    / "versions"
    / "20261219_0002_remove_development_user_todos.py"
)


def former_development_owner_id() -> UUID:
    spec = importlib.util.spec_from_file_location("legacy_owner_migration", MIGRATION_PATH)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load migration at {MIGRATION_PATH}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    owner_id = vars(module)["FORMER_DEVELOPMENT_OWNER_ID"]
    if not isinstance(owner_id, UUID):
        raise TypeError("Former development owner ID must be a UUID")
    return owner_id


def test_migrations_upgrade_an_empty_postgres_database() -> None:
    with PostgresContainer("postgres:16") as postgres:
        database_url = postgres.get_connection_url(driver="asyncpg")
        former_owner_id = former_development_owner_id()
        unrelated_owner_id = uuid4()
        former_todo_id = uuid4()
        unrelated_todo_id = uuid4()

        run_migration(database_url, "upgrade", "20261213_0001")
        asyncio.run(
            insert_owner_rows(
                database_url,
                former_owner_id,
                unrelated_owner_id,
                former_todo_id,
                unrelated_todo_id,
            )
        )
        run_migration(database_url, "upgrade", "head")
        asyncio.run(
            verify_migration_results(
                database_url,
                expected_revision="20261219_0002",
                former_todo_id=former_todo_id,
                unrelated_todo_id=unrelated_todo_id,
                unrelated_owner_id=unrelated_owner_id,
            )
        )

        run_migration(database_url, "downgrade", "20261213_0001")
        asyncio.run(
            verify_migration_results(
                database_url,
                expected_revision="20261213_0001",
                former_todo_id=former_todo_id,
                unrelated_todo_id=unrelated_todo_id,
                unrelated_owner_id=unrelated_owner_id,
            )
        )


def run_migration(database_url: str, *arguments: str) -> None:
    environment = {
        key: value for key, value in os.environ.items() if not key.startswith("COV_CORE_")
    }
    environment["TODO_API_DATABASE_URL"] = database_url
    result = subprocess.run(
        [sys.executable, "-m", "alembic", *arguments],
        cwd=SERVICE_ROOT,
        env=environment,
        capture_output=True,
        check=False,
        text=True,
        timeout=90,
    )
    assert result.returncode == 0, f"{result.stdout}\n{result.stderr}"


async def insert_owner_rows(
    database_url: str,
    former_owner_id: UUID,
    unrelated_owner_id: UUID,
    former_todo_id: UUID,
    unrelated_todo_id: UUID,
) -> None:
    engine = create_async_engine(database_url)
    try:
        async with engine.begin() as connection:
            await connection.execute(
                text(
                    """
                    INSERT INTO todos
                        (id, owner_id, title, description, status, created_at, updated_at)
                    VALUES
                        (:former_id, :former_owner, 'Former', 'Delete', 'todo', now(), now()),
                        (:other_id, :other_owner, 'Other', 'Keep', 'todo', now(), now())
                    """
                ),
                {
                    "former_id": former_todo_id,
                    "former_owner": former_owner_id,
                    "other_id": unrelated_todo_id,
                    "other_owner": unrelated_owner_id,
                },
            )
    finally:
        await engine.dispose()


async def verify_migration_results(
    database_url: str,
    *,
    expected_revision: str,
    former_todo_id: UUID,
    unrelated_todo_id: UUID,
    unrelated_owner_id: UUID,
) -> None:
    engine = create_async_engine(database_url)
    try:
        async with engine.connect() as connection:
            table_names = await connection.run_sync(
                lambda sync_connection: inspect(sync_connection).get_table_names()
            )
            revision = await connection.scalar(text("SELECT version_num FROM alembic_version"))
            rows = (
                await connection.execute(text("SELECT id, owner_id FROM todos ORDER BY id"))
            ).all()

        assert "todos" in table_names
        assert revision == expected_revision
        assert len(rows) == 1
        assert rows[0].id == unrelated_todo_id
        assert rows[0].owner_id == unrelated_owner_id
        assert all(row.id != former_todo_id for row in rows)
    finally:
        await engine.dispose()
