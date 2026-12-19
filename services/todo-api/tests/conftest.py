import asyncio
import os
import sys
import time
import uuid
from collections.abc import AsyncIterator, Callable, Iterator
from pathlib import Path

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool
from testcontainers.community.postgres import PostgresContainer

SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

TEST_TENANT_ID = "11111111-1111-4111-8111-111111111111"
TEST_AUDIENCE = "api://todo-api-test"
TEST_SCOPE = "access_as_user"
TEST_KEY_ID = "todo-api-test-key"
TEST_PRIVATE_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
TEST_PUBLIC_KEY = TEST_PRIVATE_KEY.public_key()

os.environ["TODO_API_TENANT_ID"] = TEST_TENANT_ID
os.environ["TODO_API_AUDIENCE"] = TEST_AUDIENCE
os.environ["TODO_API_REQUIRED_SCOPE"] = TEST_SCOPE

from src.app import app  # noqa: E402
from src.database import get_session  # noqa: E402
from src.models.todo import Base  # noqa: E402


class LocalSigningKeyProvider:
    def get_signing_key(self, kid: str) -> rsa.RSAPublicKey:
        if kid != TEST_KEY_ID:
            raise KeyError(kid)
        return TEST_PUBLIC_KEY


@pytest.fixture
def test_user_id() -> uuid.UUID:
    return uuid.uuid4()


@pytest.fixture
def token_factory() -> Callable[[dict[str, object] | None], str]:
    def create_token(claims: dict[str, object] | None = None) -> str:
        now = int(time.time())
        payload: dict[str, object] = {
            "iss": f"https://login.microsoftonline.com/{TEST_TENANT_ID}/v2.0",
            "aud": TEST_AUDIENCE,
            "tid": TEST_TENANT_ID,
            "iat": now,
            "exp": now + 3600,
            "ver": "2.0",
            "scp": TEST_SCOPE,
            "oid": str(uuid.uuid4()),
        }
        if claims:
            for claim, value in claims.items():
                if value is None:
                    payload.pop(claim, None)
                else:
                    payload[claim] = value
        return jwt.encode(
            payload,
            TEST_PRIVATE_KEY,
            algorithm="RS256",
            headers={"kid": TEST_KEY_ID},
        )

    return create_token


@pytest.fixture
def local_signing_key_provider() -> LocalSigningKeyProvider:
    return LocalSigningKeyProvider()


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
def auth_client(
    local_signing_key_provider: LocalSigningKeyProvider,
) -> Iterator[TestClient]:
    from src.auth.signing_key_provider import get_signing_key_provider

    app.dependency_overrides[get_signing_key_provider] = lambda: local_signing_key_provider
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def client(
    auth_client: TestClient,
    test_session_factory: async_sessionmaker[AsyncSession],
    test_user_id: uuid.UUID,
    token_factory: Callable[[dict[str, object] | None], str],
) -> Iterator[TestClient]:
    async def override_get_session() -> AsyncIterator[AsyncSession]:
        async with test_session_factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_get_session
    auth_client.headers.update(
        {"Authorization": f"Bearer {token_factory({'oid': str(test_user_id)})}"}
    )
    yield auth_client
    app.dependency_overrides.clear()
