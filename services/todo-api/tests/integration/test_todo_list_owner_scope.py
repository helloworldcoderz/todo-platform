import uuid
from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient


@pytest.mark.asyncio
async def test_list_excludes_other_owners_todos(
    client: TestClient,
    token_factory: Callable[[dict[str, object] | None], str],
) -> None:
    other_owner_id = uuid.uuid4()
    other_headers = {
        "Authorization": f"Bearer {token_factory({'oid': str(other_owner_id)})}",
    }
    owned_response = client.post(
        "/v1/todos",
        json={"title": "Owned alpha task", "description": "Visible"},
    )
    assert owned_response.status_code == 201

    other_response = client.post(
        "/v1/todos",
        json={"title": "Secret alpha task", "description": "Must not leak"},
        headers=other_headers,
    )
    assert other_response.status_code == 201

    response = client.get("/v1/todos", params={"search": "alpha"})

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert [item["id"] for item in response.json()["items"]] == [owned_response.json()["id"]]
