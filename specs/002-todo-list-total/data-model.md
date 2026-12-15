# Data Model: Todo List Total Count

## Todo

Existing persisted entity; unchanged by this feature.

- **Identity and ownership**: Existing todo identifier and owner.
- **Filterable values**: Existing status and title.
- **Other fields**: Existing description and timestamps, returned as before.
- **Relationships**: Each todo belongs to one owner.

No database fields, relationships, constraints, or migrations are added.

## Todo List Response

Response value returned for one list request.

| Field | Type | Meaning and rules |
|---|---|---|
| `items` | Array of Todo | Only the requested page of matching todos owned by the current user, ordered according to the existing sort options. |
| `offset` | Non-negative integer | The effective requested offset, unchanged from existing behavior. |
| `limit` | Integer from 1 through 10 | The effective requested limit, unchanged from existing behavior. |
| `total` | Non-negative integer | Count of all current-user todos matching the optional status and title search, before offset and limit are applied. |

When there are no matching owned todos, `items` is empty and `total` is `0`. If the offset is beyond the matching set, `items` is empty but `total` remains the count of that set.

## Count and Page Relationship

The page and total use the same owner and filter criteria. Sorting and pagination select `items`; they do not alter `total`. No stored aggregate is introduced.
