import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.models.todo import Todo, TodoStatus


@pytest.mark.asyncio
async def test_other_owner_todo_is_indistinguishable_from_missing(
    client: TestClient,
    test_session_factory: async_sessionmaker[AsyncSession],
) -> None:
    other_owner_id = uuid.UUID("00000000-0000-0000-0000-000000000002")
    other_todo_id = uuid.uuid4()

    async with test_session_factory() as session:
        session.add(
            Todo(
                id=other_todo_id,
                owner_id=other_owner_id,
                title="Private title",
                description="Private description",
                status=TodoStatus.TODO,
            )
        )
        await session.commit()

    inaccessible = client.get(f"/v1/todos/{other_todo_id}")
    missing = client.get(f"/v1/todos/{uuid.uuid4()}")

    assert inaccessible.status_code == missing.status_code == 404
    assert inaccessible.headers["content-type"].startswith("application/problem+json")
    assert inaccessible.json() == missing.json()
