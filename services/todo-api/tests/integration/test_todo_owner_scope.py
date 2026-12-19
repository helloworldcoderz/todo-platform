import uuid
from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient


@pytest.mark.asyncio
async def test_other_owner_todo_is_indistinguishable_from_missing(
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
    other_todo_id = created.json()["id"]

    inaccessible = client.get(f"/v1/todos/{other_todo_id}")
    missing = client.get(f"/v1/todos/{uuid.uuid4()}")

    assert inaccessible.status_code == missing.status_code == 404
    assert inaccessible.headers["content-type"].startswith("application/problem+json")
    assert inaccessible.json() == missing.json()
