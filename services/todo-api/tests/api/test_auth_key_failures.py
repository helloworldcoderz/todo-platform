import json
import uuid
from collections.abc import Callable
from io import BytesIO
from unittest.mock import AsyncMock
from urllib.error import URLError

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from src.auth.signing_key_provider import (
    MicrosoftEntraSigningKeyProvider,
    SigningKeyServiceError,
)

TEST_TENANT_ID = "11111111-1111-4111-8111-111111111111"


def _repository_mocks(monkeypatch: pytest.MonkeyPatch) -> list[AsyncMock]:
    from src.api import todos

    names = ("create_todo", "list_todos", "get_todo", "update_todo", "delete_todo")
    mocks = [AsyncMock() for _ in names]
    for name, mock in zip(names, mocks, strict=True):
        monkeypatch.setattr(todos, name, mock)
    return mocks


@pytest.mark.parametrize("failure", ["discovery", "fetch", "parse"])
def test_signing_key_service_failures_return_logged_503_without_todo_access(
    auth_client: TestClient,
    token_factory: Callable[[dict[str, object] | None], str],
    local_signing_key_provider: object,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    failure: str,
) -> None:
    mocks = _repository_mocks(monkeypatch)

    def fail_to_get_key(kid: str) -> object:
        raise SigningKeyServiceError(f"{failure} failed")

    monkeypatch.setattr(local_signing_key_provider, "get_signing_key", fail_to_get_key)
    token = token_factory()
    response = auth_client.post(
        "/v1/todos",
        json={"title": "Not stored", "description": "No database access"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 503
    assert response.headers["content-type"].startswith("application/problem+json")
    assert response.json()["status"] == 503
    assert "Microsoft Entra signing-key service is unavailable" in caplog.text
    assert token not in caplog.text
    assert "Authorization" not in caplog.text
    for mock in mocks:
        mock.assert_not_awaited()


def test_key_discovery_fetch_failure_is_classified_as_service_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def fail_fetch(url: str, timeout: int) -> BytesIO:
        raise URLError("unavailable")

    monkeypatch.setattr("src.auth.signing_key_provider.urlopen", fail_fetch)
    provider = MicrosoftEntraSigningKeyProvider(TEST_TENANT_ID)

    with pytest.raises(SigningKeyServiceError):
        provider.get_signing_key("unknown")


def test_jwks_fetch_failure_is_classified_as_service_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    metadata = {
        "issuer": f"https://login.microsoftonline.com/{TEST_TENANT_ID}/v2.0",
        "jwks_uri": f"https://login.microsoftonline.com/{TEST_TENANT_ID}/discovery/keys",
    }
    calls = 0

    def fail_jwks_fetch(url: str, timeout: int) -> BytesIO:
        nonlocal calls
        calls += 1
        if calls == 1:
            return BytesIO(json.dumps(metadata).encode())
        raise URLError("unavailable")

    monkeypatch.setattr("src.auth.signing_key_provider.urlopen", fail_jwks_fetch)
    provider = MicrosoftEntraSigningKeyProvider(TEST_TENANT_ID)

    with pytest.raises(SigningKeyServiceError):
        provider.get_signing_key("unknown")


def test_invalid_openid_metadata_is_classified_as_service_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def malformed_metadata(url: str, timeout: int) -> BytesIO:
        return BytesIO(b"not-json")

    monkeypatch.setattr("src.auth.signing_key_provider.urlopen", malformed_metadata)
    provider = MicrosoftEntraSigningKeyProvider(TEST_TENANT_ID)

    with pytest.raises(SigningKeyServiceError):
        provider.get_signing_key("unknown")


def test_signing_keys_are_fetched_and_cached(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    jwk = jwt.algorithms.RSAAlgorithm.to_jwk(private_key.public_key(), as_dict=True)
    jwk.update({"kid": "cached-test-key", "use": "sig", "alg": "RS256"})
    metadata = {
        "issuer": f"https://login.microsoftonline.com/{TEST_TENANT_ID}/v2.0",
        "jwks_uri": f"https://login.microsoftonline.com/{TEST_TENANT_ID}/discovery/keys",
    }
    documents = iter(
        [
            BytesIO(json.dumps(metadata).encode()),
            BytesIO(json.dumps({"keys": [jwk]}).encode()),
        ]
    )
    calls = 0

    def fetch_documents(url: str, timeout: int) -> BytesIO:
        nonlocal calls
        calls += 1
        return next(documents)

    monkeypatch.setattr("src.auth.signing_key_provider.urlopen", fetch_documents)
    provider = MicrosoftEntraSigningKeyProvider(TEST_TENANT_ID)

    first_key = provider.get_signing_key("cached-test-key")
    second_key = provider.get_signing_key("cached-test-key")

    assert first_key is second_key
    assert calls == 2


def test_invalid_jwks_document_is_classified_as_service_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    metadata = {
        "issuer": f"https://login.microsoftonline.com/{TEST_TENANT_ID}/v2.0",
        "jwks_uri": f"https://login.microsoftonline.com/{TEST_TENANT_ID}/discovery/keys",
    }
    responses = iter(
        [
            BytesIO(json.dumps(metadata).encode()),
            BytesIO(json.dumps({"keys": "invalid"}).encode()),
        ]
    )

    def fetch_document(url: str, timeout: int) -> BytesIO:
        return next(responses)

    monkeypatch.setattr("src.auth.signing_key_provider.urlopen", fetch_document)
    provider = MicrosoftEntraSigningKeyProvider(TEST_TENANT_ID)

    with pytest.raises(SigningKeyServiceError):
        provider.get_signing_key("unknown")


def test_key_failure_response_does_not_read_todos(
    auth_client: TestClient,
    token_factory: Callable[[dict[str, object] | None], str],
    local_signing_key_provider: object,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    mocks = _repository_mocks(monkeypatch)

    def fail_to_get_key(kid: str) -> object:
        raise SigningKeyServiceError("Signing key parse failed")

    monkeypatch.setattr(local_signing_key_provider, "get_signing_key", fail_to_get_key)
    token = token_factory()
    response = auth_client.get(
        f"/v1/todos/{uuid.uuid4()}",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 503
    assert response.headers["content-type"].startswith("application/problem+json")
    for mock in mocks:
        mock.assert_not_awaited()
