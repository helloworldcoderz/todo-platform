import pytest
from pydantic import ValidationError

from src.models.todo import TodoStatus
from src.schemas.todo import TodoCreate, TodoResponse


def test_todo_create_defaults_status() -> None:
    todo = TodoCreate(title="Read a book", description="Read chapter one")

    assert todo.status is TodoStatus.TODO


def test_todo_create_accepts_allowed_status() -> None:
    todo = TodoCreate(title="Read a book", description="Read chapter one", status="in_progress")

    assert todo.status is TodoStatus.IN_PROGRESS


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("title", ""),
        ("title", "   "),
        ("title", "x" * 51),
        ("description", ""),
        ("description", "   "),
        ("description", "x" * 101),
    ],
)
def test_todo_create_rejects_invalid_text(field: str, value: str) -> None:
    data = {"title": "valid", "description": "valid", field: value}

    with pytest.raises(ValidationError):
        TodoCreate.model_validate(data)


def test_todo_create_rejects_unknown_status() -> None:
    with pytest.raises(ValidationError):
        TodoCreate.model_validate({"title": "valid", "description": "valid", "status": "blocked"})


def test_todo_response_exposes_system_fields() -> None:
    assert set(TodoResponse.model_fields) == {
        "id",
        "owner_id",
        "title",
        "description",
        "status",
        "created_at",
        "updated_at",
    }
