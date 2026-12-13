# Data Model

## Todo

| Field | Rules |
|---|---|
| id | UUID primary key; assigned by the system |
| owner_id | Fixed development-user identifier; assigned by the system |
| title | Required string; 1-50 characters; whitespace-only values are invalid |
| description | Required string; 1-100 characters; whitespace-only values are invalid |
| status | todo, in_progress, or done; defaults to todo |
| created_at | System timestamp; assigned on create |
| updated_at | System timestamp; assigned on create and changed on update |

## Ownership and relationships

Each Todo belongs to exactly one owner. todo-api owns this entity and owner identity is supplied
by the get_current_user dependency.

## Required persistence constraints

- Primary index: UUID `id`
- Composite index: `(owner_id, created_at)`
- Status values are constrained to the three allowed values
- Every create or update is atomic
- Deletes remove rows permanently

## State transitions

```text
todo -> in_progress -> done
todo -> done
in_progress -> todo
done -> todo
done -> in_progress
```

Status transitions are not restricted except by the allowed status enum.

## Validation and invariants

- Create requires title and description.
- Update requires at least one allowed field.
- Title and description cannot be blank or only whitespace.
- Clients cannot provide id, owner_id, created_at, or updated_at.
- List offset is nonnegative.
- List limit is from 1 through 10.
