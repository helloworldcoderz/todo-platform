import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.models.todo import Todo, TodoStatus


@pytest.mark.asyncio
async def test_other_owner_todo_cannot_be_updated_or_deleted(
    client: TestClient,
    test_session_factory: async_sessionmaker[AsyncSession],
) -> None:
    other_owner_id = uuid.UUID("00000000-0000-0000-0000-000000000002")
    other_todo_id = uuid.uuid4()

    async with test_session_factory() as session:
        todo = Todo(
            id=other_todo_id,
            owner_id=other_owner_id,
            title="Private title",
            description="Private description",
            status=TodoStatus.TODO,
        )
        session.add(todo)
        await session.commit()

    updated = client.patch(
        f"/v1/todos/{other_todo_id}",
        json={"title": "Changed title"},
    )
    deleted = client.delete(f"/v1/todos/{other_todo_id}")
    missing_update = client.patch(
        f"/v1/todos/{uuid.uuid4()}",
        json={"title": "Changed title"},
    )
    missing_delete = client.delete(f"/v1/todos/{uuid.uuid4()}")

    assert updated.status_code == deleted.status_code == 404
    assert updated.headers["content-type"].startswith("application/problem+json")
    assert updated.json() == missing_update.json()
    assert deleted.json() == missing_delete.json()

    async with test_session_factory() as session:
        persisted = await session.scalar(select(Todo).where(Todo.id == other_todo_id))

    assert persisted is not None
    assert persisted.title == "Private title"
    assert persisted.owner_id == other_owner_id
