import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.models.todo import Todo, TodoStatus


@pytest.mark.asyncio
async def test_list_excludes_other_owners_todos(
    client: TestClient,
    test_session_factory: async_sessionmaker[AsyncSession],
) -> None:
    other_owner_id = uuid.UUID("00000000-0000-0000-0000-000000000002")
    async with test_session_factory() as session:
        session.add(
            Todo(
                owner_id=other_owner_id,
                title="Secret alpha task",
                description="Must not leak",
                status=TodoStatus.TODO,
            )
        )
        await session.commit()

    response = client.get("/v1/todos", params={"search": "alpha"})

    assert response.status_code == 200
    assert response.json()["items"] == []
