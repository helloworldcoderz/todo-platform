import pytest
from pydantic import ValidationError

from src.config import Settings


@pytest.mark.parametrize(
    ("missing_setting", "environment"),
    [
        (
            "TODO_API_TENANT_ID",
            {
                "TODO_API_AUDIENCE": "api://todo-api-test",
                "TODO_API_REQUIRED_SCOPE": "access_as_user",
            },
        ),
        (
            "TODO_API_AUDIENCE",
            {
                "TODO_API_TENANT_ID": "11111111-1111-4111-8111-111111111111",
                "TODO_API_REQUIRED_SCOPE": "access_as_user",
            },
        ),
        (
            "TODO_API_REQUIRED_SCOPE",
            {
                "TODO_API_TENANT_ID": "11111111-1111-4111-8111-111111111111",
                "TODO_API_AUDIENCE": "api://todo-api-test",
            },
        ),
    ],
)
def test_required_authentication_settings_cannot_be_missing(
    monkeypatch: pytest.MonkeyPatch,
    missing_setting: str,
    environment: dict[str, str],
) -> None:
    assert missing_setting not in environment
    for setting in (
        "TODO_API_TENANT_ID",
        "TODO_API_AUDIENCE",
        "TODO_API_REQUIRED_SCOPE",
    ):
        monkeypatch.delenv(setting, raising=False)
    for setting, value in environment.items():
        monkeypatch.setenv(setting, value)

    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_required_scope_must_be_access_as_user(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TODO_API_TENANT_ID", "11111111-1111-4111-8111-111111111111")
    monkeypatch.setenv("TODO_API_AUDIENCE", "api://todo-api-test")
    monkeypatch.setenv("TODO_API_REQUIRED_SCOPE", "other_scope")

    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_audience_must_not_be_empty(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TODO_API_TENANT_ID", "11111111-1111-4111-8111-111111111111")
    monkeypatch.setenv("TODO_API_AUDIENCE", "")
    monkeypatch.setenv("TODO_API_REQUIRED_SCOPE", "access_as_user")

    with pytest.raises(ValidationError):
        Settings(_env_file=None)
