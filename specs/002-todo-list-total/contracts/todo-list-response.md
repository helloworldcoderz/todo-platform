# Todo List Response Contract

The canonical interface definition remains [`contracts/openapi.yaml`](../../../contracts/openapi.yaml). Update that file first during implementation, then ensure the generated application contract passes the existing OpenAPI drift check.

## Operation

- **Method and path**: `GET /v1/todos`
- **Existing query parameters**: Offset, limit, status, search, sort, and order remain unchanged.
- **Success response**: HTTP 200 with the existing todo-list response envelope, extended with a required `total` field.
- **Validation response**: Existing HTTP 422 problem response remains unchanged.

## Response Shape

| Field | Required | Contract |
|---|---:|---|
| `items` | Yes | Array of todo objects for the requested page, preserving existing ordering and owner scoping. |
| `offset` | Yes | Existing non-negative offset value. |
| `limit` | Yes | Existing limit from 1 through 10. |
| `total` | Yes | Non-negative integer count of all current-user todos matching status and title search, before offset and limit. |

The total and `items` must be returned together. A request with no matching owned todos returns `items: []` and `total: 0`. An empty page caused by an offset beyond the results retains the full matching total.

No other operation, query parameter, error contract, or authentication behavior changes.
