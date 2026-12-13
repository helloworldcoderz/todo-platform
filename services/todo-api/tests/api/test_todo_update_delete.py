import time

from fastapi.testclient import TestClient


def create_todo(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/v1/todos",
        json={"title": "Original title", "description": "Original description"},
    )
    assert response.status_code == 201
    return response.json()


def test_patch_updates_only_fields_sent_and_advances_updated_at(client: TestClient) -> None:
    created = create_todo(client)
    original_updated_at = created["updated_at"]
    time.sleep(0.01)

    response = client.patch(
        f"/v1/todos/{created['id']}",
        json={"title": "Changed title"},
    )

    assert response.status_code == 200
    updated = response.json()
    assert updated["title"] == "Changed title"
    assert updated["description"] == "Original description"
    assert updated["status"] == "todo"
    assert updated["updated_at"] > original_updated_at


def test_patch_can_mark_todo_done(client: TestClient) -> None:
    created = create_todo(client)

    response = client.patch(f"/v1/todos/{created['id']}", json={"status": "done"})

    assert response.status_code == 200
    assert response.json()["status"] == "done"


def test_patch_same_value_still_advances_updated_at(client: TestClient) -> None:
    created = create_todo(client)

    response = client.patch(
        f"/v1/todos/{created['id']}",
        json={"title": created["title"]},
    )

    assert response.status_code == 200
    assert response.json()["updated_at"] > created["updated_at"]


def test_patch_invalid_payload_returns_problem_without_changing_todo(
    client: TestClient,
) -> None:
    created = create_todo(client)

    response = client.patch(f"/v1/todos/{created['id']}", json={})

    assert response.status_code == 422
    assert response.headers["content-type"].startswith("application/problem+json")
    assert client.get(f"/v1/todos/{created['id']}").json() == created


def test_patch_rejects_client_controlled_fields(client: TestClient) -> None:
    created = create_todo(client)

    response = client.patch(
        f"/v1/todos/{created['id']}",
        json={"title": "Changed title", "owner_id": "00000000-0000-0000-0000-000000000002"},
    )

    assert response.status_code == 422
    assert client.get(f"/v1/todos/{created['id']}").json() == created


def test_delete_permanently_removes_todo(client: TestClient) -> None:
    created = create_todo(client)

    response = client.delete(f"/v1/todos/{created['id']}")

    assert response.status_code == 204
    assert response.content == b""
    assert client.get(f"/v1/todos/{created['id']}").status_code == 404
    assert client.patch(f"/v1/todos/{created['id']}", json={"title": "Again"}).status_code == 404
    assert client.delete(f"/v1/todos/{created['id']}").status_code == 404


def test_patch_missing_todo_returns_problem_details(client: TestClient) -> None:
    response = client.patch(
        "/v1/todos/00000000-0000-0000-0000-000000000099",
        json={"title": "Updated"},
    )

    assert response.status_code == 404
    assert response.headers["content-type"].startswith("application/problem+json")


def test_delete_missing_todo_returns_problem_details(client: TestClient) -> None:
    response = client.delete("/v1/todos/00000000-0000-0000-0000-000000000099")

    assert response.status_code == 404
    assert response.headers["content-type"].startswith("application/problem+json")
