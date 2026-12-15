from fastapi.testclient import TestClient


def test_list_combines_filter_search_sort_and_pagination(client: TestClient) -> None:
    todos = [
        {"title": "alpha zebra", "description": "first", "status": "todo"},
        {"title": "Alpha apple", "description": "second", "status": "todo"},
        {"title": "ALPHA middle", "description": "third", "status": "todo"},
        {"title": "alpha other status", "description": "fourth", "status": "done"},
        {"title": "beta apple", "description": "fifth", "status": "todo"},
    ]
    for todo in todos:
        response = client.post("/v1/todos", json=todo)
        assert response.status_code == 201

    response = client.get(
        "/v1/todos",
        params={
            "status": "todo",
            "search": "AlPhA",
            "sort": "title",
            "order": "asc",
            "offset": 1,
            "limit": 1,
        },
    )

    assert response.status_code == 200
    assert response.json()["offset"] == 1
    assert response.json()["limit"] == 1
    assert response.json()["total"] == 3
    assert [item["title"] for item in response.json()["items"]] == ["ALPHA middle"]


def test_list_total_is_zero_when_no_todos_match(client: TestClient) -> None:
    response = client.get("/v1/todos", params={"search": "missing"})

    assert response.status_code == 200
    assert response.json()["total"] == 0
    assert response.json()["items"] == []


def test_list_total_is_unaffected_by_offset_beyond_matches(client: TestClient) -> None:
    for title in ("Alpha one", "Alpha two"):
        response = client.post(
            "/v1/todos",
            json={"title": title, "description": "test"},
        )
        assert response.status_code == 201

    response = client.get("/v1/todos", params={"search": "alpha", "offset": 5, "limit": 1})

    assert response.status_code == 200
    assert response.json()["total"] == 2
    assert response.json()["items"] == []


def test_list_defaults_to_ten_newest_first(client: TestClient) -> None:
    created = []
    for title in ("Old", "New"):
        response = client.post(
            "/v1/todos",
            json={"title": title, "description": "test"},
        )
        assert response.status_code == 201
        created.append(response.json())

    response = client.get("/v1/todos")

    assert response.status_code == 200
    assert response.json()["offset"] == 0
    assert response.json()["limit"] == 10
    assert [item["id"] for item in response.json()["items"]] == [
        todo["id"] for todo in reversed(created)
    ]


def test_list_rejects_invalid_pagination_and_status(client: TestClient) -> None:
    for params in ({"offset": -1}, {"limit": 0}, {"limit": 11}, {"status": "blocked"}):
        response = client.get("/v1/todos", params=params)
        assert response.status_code == 422
        assert response.headers["content-type"].startswith("application/problem+json")
