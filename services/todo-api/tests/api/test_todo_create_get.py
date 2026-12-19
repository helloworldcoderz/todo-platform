import uuid

from fastapi.testclient import TestClient


def test_create_and_get_todo(client: TestClient, test_user_id: uuid.UUID) -> None:
    response = client.post(
        "/v1/todos",
        json={"title": "Read a book", "description": "Read chapter one"},
    )

    assert response.status_code == 201
    created = response.json()
    assert created["title"] == "Read a book"
    assert created["description"] == "Read chapter one"
    assert created["status"] == "todo"
    assert created["owner_id"] == str(test_user_id)
    assert created["id"]
    assert created["created_at"]
    assert created["updated_at"]

    retrieved = client.get(f"/v1/todos/{created['id']}")

    assert retrieved.status_code == 200
    assert retrieved.json() == created


def test_create_todo_accepts_optional_status(client: TestClient) -> None:
    response = client.post(
        "/v1/todos",
        json={
            "title": "Read a book",
            "description": "Read chapter one",
            "status": "in_progress",
        },
    )

    assert response.status_code == 201
    assert response.json()["status"] == "in_progress"


def test_create_rejects_client_controlled_fields(client: TestClient) -> None:
    response = client.post(
        "/v1/todos",
        json={
            "id": "00000000-0000-0000-0000-000000000099",
            "owner_id": "00000000-0000-0000-0000-000000000099",
            "title": "Read a book",
            "description": "Read chapter one",
        },
    )

    assert response.status_code == 422
    assert response.headers["content-type"].startswith("application/problem+json")


def test_get_missing_todo_returns_problem_details(client: TestClient) -> None:
    response = client.get("/v1/todos/00000000-0000-0000-0000-000000000099")

    assert response.status_code == 404
    assert response.headers["content-type"].startswith("application/problem+json")
    assert response.json()["status"] == 404
