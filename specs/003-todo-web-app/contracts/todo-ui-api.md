# Todo UI/API Contract

The UI consumes the existing HTTP contract in `contracts/openapi.yaml`; this document
records the UI's operation mapping and does not define or change API behavior.

## Same-Origin Routing

- Browser operations use relative `/v1` URLs only.
- During local Vite development, the `/v1` path is proxied to the local todo-api.
- In the container, nginx proxies `/v1` to the `todo-api` service on the Compose network.
- The browser bundle MUST NOT contain an API hostname or absolute API base address.
- No CORS configuration change is required or permitted for this UI.

## Operations Used

| UI action | HTTP operation | Request | Success behavior | Relevant errors |
|---|---|---|---|---|
| Load/search/filter/sort/page todos | `GET /v1/todos` | `offset`, `limit=10`, optional `status`, `search`, `sort`, `order` | Consume `items` and `total`; offset/limit are also returned | `422` and service/network errors show a retryable list error |
| Create todo | `POST /v1/todos` | Title, description, status | `201` closes dialog, refreshes list, confirms save | `422` stays in dialog with error and draft preserved |
| Edit todo | `PATCH /v1/todos/{todoId}` | Changed title, description, and/or status | `200` closes dialog, refreshes list, confirms save | `404` reports unavailable and refreshes; `422` stays in dialog |
| Quick status change | `PATCH /v1/todos/{todoId}` | Status only | `200` updates row after success | `404` reports unavailable and refreshes; other errors retain old status |
| Delete todo | `DELETE /v1/todos/{todoId}` | No request body | `204` refreshes list and confirms deletion | `404` reports unavailable and refreshes; other errors remain retryable |

All API errors use the existing problem response contract. The UI must not infer that a
mutation succeeded from a transport failure or error response.

## List Query Mapping

| UI state | API parameter |
|---|---|
| Page size (10) | `limit=10` |
| One-based page | `offset=(page - 1) * 10` |
| All statuses | Omit `status` |
| Specific status | `status=todo`, `in_progress`, or `done` |
| Title search | `search` |
| Sort field | `sort=created_at`, `updated_at`, `title`, or `status` |
| Sort direction | `order=asc` or `desc` |

The `total` response value is the number of todos matching the current status and search
before pagination. The API remains responsible for sorting, search semantics, user scoping,
validation, and persistence.
