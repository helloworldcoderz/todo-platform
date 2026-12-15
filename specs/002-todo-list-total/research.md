# Research: Todo List Total Count

## Decisions

### Preserve the existing list envelope and add `total`

- **Decision**: Keep the current `items`, `offset`, and `limit` response fields and add a required non-negative integer field named `total`.
- **Rationale**: The existing list already returns a response object with page items and pagination metadata. Adding the count to that object is the smallest contract change and lets a client obtain page contents and the matching-result count from one response.
- **Alternatives considered**: Return a bare array plus a separate count field outside the existing envelope; add a separate count endpoint. The first discards existing pagination metadata, while the second requires an extra request and does not meet the one-response requirement.

### Count the same owner-scoped filtered set before pagination

- **Decision**: Apply current-user ownership, optional status, and optional title-search conditions to the count and page selection. Apply offset and limit only to selecting the page items.
- **Rationale**: The requirement defines `total` as all matching todos independent of the requested page. The existing repository applies owner scoping and optional filters before ordering and pagination, so matching conditions must remain consistent for both results.
- **Alternatives considered**: Count only returned page items or count before applying owner and filter conditions. Both report a value different from the required total and risk crossing owner boundaries.

### Use an aggregate count alongside the existing page query

- **Decision**: Calculate the matching-set count separately from page retrieval using the same filter conditions; retain the existing deterministic page ordering and pagination.
- **Rationale**: The repository already builds a filtered SQLAlchemy query and then applies ordering, offset, and limit. A count over the matching set is direct and can still return a total when the requested page is empty, including an offset beyond the final result.
- **Alternatives considered**: A window count on page rows. This does not yield a count when the page has no rows without additional query logic. Strong cross-statement snapshot guarantees are not specified and would add complexity beyond the requested behavior.

### Keep the change within the todo-api list path

- **Decision**: Do not add a persistence entity or migration, new endpoint, authentication behavior, or UI changes.
- **Rationale**: The total is derived from existing todo records and the feature is explicitly limited to extending the list response.
- **Alternatives considered**: Persisting a materialized total or adding a count endpoint. Neither is needed for this per-request filtered count.

## Repository Evidence

- `TodoListResponse` currently contains `items`, `offset`, and `limit` in `services/todo-api/src/schemas/todo.py`.
- `list_todos` applies `owner_id`, optional status and title search, deterministic sorting, offset, and limit in `services/todo-api/src/repositories/todo_repository.py`.
- `GET /v1/todos` returns the response envelope from `services/todo-api/src/api/todos.py`.
- `contracts/openapi.yaml` is checked against generated application OpenAPI by `services/todo-api/tests/test_openapi_drift.py`.
- Existing API and owner-scope tests use pytest and a PostgreSQL Testcontainers fixture.
