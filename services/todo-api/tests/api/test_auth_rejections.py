import time
import uuid
from collections.abc import Callable
from typing import Any
from unittest.mock import AsyncMock

import jwt
import pytest
from fastapi.testclient import TestClient

TODO_OPERATIONS = [
    ("POST", "/v1/todos", {"title": "Rejected", "description": "Must not persist"}),
    ("GET", "/v1/todos", None),
    ("GET", f"/v1/todos/{uuid.uuid4()}", None),
    ("PATCH", f"/v1/todos/{uuid.uuid4()}", {"title": "Rejected"}),
    ("DELETE", f"/v1/todos/{uuid.uuid4()}", None),
]

INVALID_TOKEN_CASES: list[tuple[str, dict[str, object] | None]] = [
    ("missing", None),
    ("malformed", {"__malformed__": True}),
    ("expired", {"exp": int(time.time()) - 61}),
    ("wrong-issuer", {"iss": "https://invalid.example/tenant/v2.0"}),
    ("wrong-audience", {"aud": "api://another-api"}),
    ("additional-audience", {"aud": ["api://todo-api-test", "api://another-api"]}),
    ("wrong-tenant", {"tid": "22222222-2222-4222-8222-222222222222"}),
    ("wrong-version", {"ver": "1.0"}),
    ("tampered-signature", {"__tampered__": True}),
    ("missing-oid", {"oid": None}),
    ("invalid-oid", {"oid": "not-a-uuid"}),
    ("missing-expiry", {"exp": None}),
    ("non-rs256", {"__algorithm__": "HS256"}),
]

INSUFFICIENT_SCOPE_CASES = [
    ("app-only-token-without-scp", {"scp": None, "roles": ["Todo.Read"]}),
    ("missing-required-scope", {"scp": "Todo.Read"}),
    ("scope-substring-does-not-match", {"scp": "prefix_access_as_user"}),
    ("tab-separated-scopes-do-not-match", {"scp": "Todo.Read\taccess_as_user"}),
]


def _token_for_case(
    case: dict[str, object] | None,
    token_factory: Callable[[dict[str, object] | None], str],
) -> str | None:
    if case is None:
        return None
    if case.get("__malformed__"):
        return "not-a-jwt"

    token = token_factory(
        {
            claim: value
            for claim, value in case.items()
            if not claim.startswith("__") and claim != "exp"
        }
        | ({"exp": case["exp"]} if "exp" in case else {})
    )
    if case.get("__tampered__"):
        header, payload, signature = token.split(".")
        replacement = "A" if signature[-1] != "A" else "B"
        return f"{header}.{payload}.{signature[:-1]}{replacement}"
    if case.get("__algorithm__"):
        claims = jwt.decode(
            token,
            options={"verify_signature": False},
            algorithms=["RS256"],
        )
        return jwt.encode(
            claims,
            "test-only-hmac-key-for-non-rs256-validation",
            algorithm=str(case["__algorithm__"]),
        )
    return token


def _repository_mocks(monkeypatch: pytest.MonkeyPatch) -> list[AsyncMock]:
    from src.api import todos

    names = ("create_todo", "list_todos", "get_todo", "update_todo", "delete_todo")
    mocks = [AsyncMock() for _ in names]
    for name, mock in zip(names, mocks, strict=True):
        monkeypatch.setattr(todos, name, mock)
    return mocks


@pytest.mark.parametrize(("method", "path", "body"), TODO_OPERATIONS)
@pytest.mark.parametrize(
    ("case_name", "claims"),
    INVALID_TOKEN_CASES,
    ids=[case_name for case_name, _ in INVALID_TOKEN_CASES],
)
def test_invalid_tokens_are_rejected_before_todo_access(
    auth_client: TestClient,
    token_factory: Callable[[dict[str, object] | None], str],
    monkeypatch: pytest.MonkeyPatch,
    method: str,
    path: str,
    body: dict[str, Any] | None,
    case_name: str,
    claims: dict[str, object] | None,
) -> None:
    mocks = _repository_mocks(monkeypatch)
    token = _token_for_case(claims, token_factory)
    headers = {"Authorization": f"Bearer {token}"} if token is not None else {}
    request_options: dict[str, Any] = {"headers": headers}
    if body is not None:
        request_options["json"] = body

    response = auth_client.request(method, path, **request_options)

    assert response.status_code == 401, case_name
    assert response.headers["content-type"].startswith("application/problem+json")
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json()["status"] == 401
    for mock in mocks:
        mock.assert_not_awaited()


@pytest.mark.parametrize(("method", "path", "body"), TODO_OPERATIONS)
@pytest.mark.parametrize(
    ("case_name", "claims"),
    INSUFFICIENT_SCOPE_CASES,
    ids=[case_name for case_name, _ in INSUFFICIENT_SCOPE_CASES],
)
def test_valid_tokens_without_delegated_scope_are_forbidden_before_todo_access(
    auth_client: TestClient,
    token_factory: Callable[[dict[str, object] | None], str],
    monkeypatch: pytest.MonkeyPatch,
    method: str,
    path: str,
    body: dict[str, Any] | None,
    case_name: str,
    claims: dict[str, object],
) -> None:
    mocks = _repository_mocks(monkeypatch)
    token = token_factory(claims)
    request_options: dict[str, Any] = {
        "headers": {"Authorization": f"Bearer {token}"},
    }
    if body is not None:
        request_options["json"] = body

    response = auth_client.request(method, path, **request_options)

    assert response.status_code == 403, case_name
    assert response.headers["content-type"].startswith("application/problem+json")
    assert response.json()["status"] == 403
    for mock in mocks:
        mock.assert_not_awaited()


def test_access_token_with_expiry_within_sixty_second_leeway_is_accepted(
    auth_client: TestClient,
    token_factory: Callable[[dict[str, object] | None], str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from src.api import todos

    monkeypatch.setattr(todos, "list_todos", AsyncMock(return_value=([], 0)))
    token = token_factory({"exp": int(time.time()) - 59})
    response = auth_client.get(
        "/v1/todos",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200


def test_access_token_beyond_sixty_second_leeway_is_rejected(
    auth_client: TestClient,
    token_factory: Callable[[dict[str, object] | None], str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    mocks = _repository_mocks(monkeypatch)
    token = token_factory({"exp": int(time.time()) - 61})
    response = auth_client.get(
        "/v1/todos",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    for mock in mocks:
        mock.assert_not_awaited()
