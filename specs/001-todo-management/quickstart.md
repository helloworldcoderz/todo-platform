# Quickstart Validation

## Prerequisites

- Python 3.12 or newer
- uv
- Docker for PostgreSQL test containers
- Environment variables for todo-api database configuration

## Validation scenarios

1. Start PostgreSQL and apply migrations.
2. Create a todo with valid title and description.
3. Verify the default status is `todo`.
4. Retrieve the created todo using its identifier.
5. List todos without parameters and verify default offset 0, limit 10, and newest-first
   created-time sorting.
6. Combine status, title search, sort, order, offset, and limit parameters.
7. Partially update title or status and verify the updated timestamp changes.
8. Delete the todo and verify subsequent view, update, and delete attempts return not-found.
9. Repeat view, update, and delete for another owner's todo and verify identical not-found
   responses.

## Negative validation

- Submit blank or overlong title and description values.
- Submit unknown status values.
- Submit offset -1 and limit 0 or 11.
- Submit an empty update or client-controlled fields.
- Submit a search or filter that matches no todos.

## Quality checks

From the repository root, run:

```powershell
uv run --project services/todo-api ruff check services/todo-api
uv run --project services/todo-api ruff format --check services/todo-api
uv run --project services/todo-api mypy services/todo-api/src
uv run --project services/todo-api pytest services/todo-api/tests --cov=src --cov-report=term-missing --cov-fail-under=70
uv run --project services/todo-api pytest services/todo-api/tests/test_openapi_drift.py --no-cov
uv run --project services/todo-api pytest services/todo-api/tests/test_migrations.py --no-cov
```

The migration test starts an empty PostgreSQL test container. The feature is ready only when
all checks pass and test coverage is at least 70%.
