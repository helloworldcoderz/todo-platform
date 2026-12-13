import pytest
from pydantic import ValidationError

from src.models.todo import TodoStatus
from src.schemas.todo import TodoListParams


def test_list_params_defaults() -> None:
    params = TodoListParams()

    assert params.offset == 0
    assert params.limit == 10
    assert params.status is None
    assert params.search is None
    assert params.sort == "created_at"
    assert params.order == "desc"


@pytest.mark.parametrize(
    "values",
    [
        {"offset": -1},
        {"limit": 0},
        {"limit": 11},
        {"status": "blocked"},
        {"sort": "owner_id"},
        {"order": "sideways"},
    ],
)
def test_list_params_reject_invalid_values(values: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        TodoListParams.model_validate(values)


def test_list_params_accept_filter_and_sort_values() -> None:
    params = TodoListParams(
        status=TodoStatus.DONE,
        search="report",
        sort="title",
        order="asc",
        offset=5,
        limit=1,
    )

    assert params.status is TodoStatus.DONE
    assert params.search == "report"
    assert params.sort == "title"
    assert params.order == "asc"
    assert params.offset == 5
    assert params.limit == 1
