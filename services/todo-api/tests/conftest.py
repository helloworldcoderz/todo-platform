import asyncio
import sys
from collections.abc import AsyncIterator, Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool
from testcontainers.community.postgres import PostgresContainer

SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

from src.app import app  # noqa: E402
from src.database import get_session  # noqa: E402
from src.models.todo import Base  # noqa: E402


@pytest.fixture(scope="session")
def postgres_container() -> PostgresContainer:
    with PostgresContainer("postgres:16") as postgres:
        yield postgres


@pytest.fixture
def test_session_factory(
    postgres_container: PostgresContainer,
) -> Iterator[async_sessionmaker[AsyncSession]]:
    database_url = postgres_container.get_connection_url(driver="asyncpg")
    engine = create_async_engine(database_url, pool_pre_ping=True, poolclass=NullPool)

    async def create_schema() -> None:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    async def drop_schema() -> None:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.drop_all)

    asyncio.run(create_schema())
    yield async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    asyncio.run(drop_schema())
    asyncio.run(engine.dispose())


@pytest.fixture
def client(
    test_session_factory: async_sessionmaker[AsyncSession],
) -> Iterator[TestClient]:
    async def override_get_session() -> AsyncIterator[AsyncSession]:
        async with test_session_factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_get_session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
