# Quickstart: Validate Todo List Total Count

## Prerequisites

- Python 3.12 or newer and `uv`.
- Docker running, for the PostgreSQL Testcontainers tests.
- Repository dependencies installed for `services/todo-api`.

If dependencies are not installed, run:

```powershell
uv sync --project services/todo-api --all-groups
```

## Run focused tests and contract validation

From the repository root:

```powershell
uv run --project services/todo-api pytest -o addopts= services/todo-api/tests/api/test_todo_list.py services/todo-api/tests/integration/test_todo_list_owner_scope.py services/todo-api/tests/test_openapi_drift.py
```

The targeted run disables the repository-wide coverage threshold; run the complete suite to validate that gate:

```powershell
uv run --project services/todo-api pytest
```

## Run lint and type checks

From the repository root:

```powershell
Push-Location services/todo-api
uv run ruff check src tests
uv run mypy src
Pop-Location
```

## Expected outcomes

- Filtered requests return only the requested page, while `total` counts every matching todo owned by the current user before offset and limit.
- Requests with no matches return an empty `items` array and `total` equal to 0.
- Todos owned by another user affect neither the page nor the total.
- Existing filtering, search, sorting, pagination, and validation behavior remains unchanged.
- The generated application OpenAPI matches the committed `contracts/openapi.yaml`.

See [the response contract](./contracts/todo-list-response.md) and [the data model](./data-model.md) for the expected response semantics.
