import pytest
from pydantic import ValidationError

from src.models.todo import TodoStatus
from src.schemas.todo import TodoUpdate


@pytest.mark.parametrize(
    "data",
    [
        {"title": "Updated title"},
        {"description": "Updated description"},
        {"status": "done"},
        {"title": "Updated title", "status": "in_progress"},
    ],
)
def test_todo_update_accepts_allowed_partial_fields(data: dict[str, str]) -> None:
    update = TodoUpdate.model_validate(data)

    assert update.model_dump(exclude_unset=True) == data


@pytest.mark.parametrize(
    "data",
    [
        {},
        {"title": None},
        {"description": None},
        {"status": None},
        {"title": "   "},
        {"title": "x" * 51},
        {"description": "   "},
        {"description": "x" * 101},
        {"status": "blocked"},
        {"id": "00000000-0000-0000-0000-000000000099"},
        {"owner_id": "00000000-0000-0000-0000-000000000099"},
        {"created_at": "2026-01-01T00:00:00Z"},
        {"updated_at": "2026-01-01T00:00:00Z"},
    ],
)
def test_todo_update_rejects_empty_invalid_or_client_controlled_fields(
    data: dict[str, str | None],
) -> None:
    with pytest.raises(ValidationError):
        TodoUpdate.model_validate(data)


def test_todo_update_parses_status_enum() -> None:
    update = TodoUpdate.model_validate({"status": "done"})

    assert update.status is TodoStatus.DONE
