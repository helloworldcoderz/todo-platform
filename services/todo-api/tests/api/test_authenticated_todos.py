import uuid

from fastapi.testclient import TestClient


def test_authenticated_user_can_use_every_todo_operation(
    client: TestClient,
    test_user_id: uuid.UUID,
) -> None:
    created = client.post(
        "/v1/todos",
        json={"title": "Read a book", "description": "Read chapter one"},
    )
    assert created.status_code == 201
    todo = created.json()
    assert todo["owner_id"] == str(test_user_id)

    listed = client.get("/v1/todos")
    assert listed.status_code == 200
    assert [item["id"] for item in listed.json()["items"]] == [todo["id"]]

    retrieved = client.get(f"/v1/todos/{todo['id']}")
    assert retrieved.status_code == 200
    assert retrieved.json() == todo

    updated = client.patch(f"/v1/todos/{todo['id']}", json={"title": "Read two chapters"})
    assert updated.status_code == 200
    assert updated.json()["title"] == "Read two chapters"

    deleted = client.delete(f"/v1/todos/{todo['id']}")
    assert deleted.status_code == 204
    assert client.get(f"/v1/todos/{todo['id']}").status_code == 404
