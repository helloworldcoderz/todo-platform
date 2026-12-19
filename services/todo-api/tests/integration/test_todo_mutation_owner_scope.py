import uuid
from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient


@pytest.mark.asyncio
async def test_other_owner_todo_cannot_be_updated_or_deleted(
    client: TestClient,
    token_factory: Callable[[dict[str, object] | None], str],
) -> None:
    other_owner_id = uuid.uuid4()
    other_headers = {
        "Authorization": f"Bearer {token_factory({'oid': str(other_owner_id)})}",
    }
    created = client.post(
        "/v1/todos",
        json={"title": "Private title", "description": "Private description"},
        headers=other_headers,
    )
    assert created.status_code == 201
    other_todo_id = uuid.UUID(created.json()["id"])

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

    persisted = client.get(f"/v1/todos/{other_todo_id}", headers=other_headers)
    assert persisted.status_code == 200
    assert persisted.json()["title"] == "Private title"
    assert persisted.json()["owner_id"] == str(other_owner_id)
