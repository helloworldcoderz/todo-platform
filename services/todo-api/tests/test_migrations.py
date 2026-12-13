import asyncio
import os
import subprocess
import sys
from pathlib import Path

from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import create_async_engine
from testcontainers.community.postgres import PostgresContainer

SERVICE_ROOT = Path(__file__).resolve().parents[1]


def test_migrations_upgrade_an_empty_postgres_database() -> None:
    with PostgresContainer("postgres:16") as postgres:
        database_url = postgres.get_connection_url(driver="asyncpg")
        environment = {
            key: value for key, value in os.environ.items() if not key.startswith("COV_CORE_")
        }
        environment["TODO_API_DATABASE_URL"] = database_url
        result = subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "head"],
            cwd=SERVICE_ROOT,
            env=environment,
            capture_output=True,
            check=False,
            text=True,
            timeout=90,
        )
        assert result.returncode == 0, f"{result.stdout}\n{result.stderr}"

        asyncio.run(verify_migrated_schema(database_url))


async def verify_migrated_schema(database_url: str) -> None:
    engine = create_async_engine(database_url)
    try:
        async with engine.connect() as connection:
            table_names = await connection.run_sync(
                lambda sync_connection: inspect(sync_connection).get_table_names()
            )
            revision = await connection.scalar(text("SELECT version_num FROM alembic_version"))

        assert "todos" in table_names
        assert revision == "20261213_0001"
    finally:
        await engine.dispose()
