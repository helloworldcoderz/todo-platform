# Data Model: Authenticated Todo API Access

## Overview

Authentication introduces no persisted identity entity and requires no schema change to the
`todos` table. The authenticated principal is derived from a validated Microsoft Entra ID
access token, and the existing `owner_id` column continues to represent todo ownership.

## Entities

### Access Token (request-scoped)

| Claim | Required validation | Use |
|---|---|---|
| Signature and `kid` | Verify with a published Microsoft Entra signing key; allow only RS256. | Establish token authenticity. |
| `iss` | Exact match to the configured tenant's v2.0 metadata issuer. | Restrict the issuing authority. |
| `tid` | Must match `TODO_API_TENANT_ID`. | Restrict the request to the configured tenant. |
| `aud` | Must match `TODO_API_AUDIENCE`. | Restrict the token to this API. |
| `exp` | Must be present and later than the current time. | Reject expired tokens. |
| `ver` | Must equal `2.0`. | Reject access tokens for another token version. |
| `scp` | Must include `TODO_API_REQUIRED_SCOPE`, configured as `access_as_user`. | Authorize delegated access. |
| `oid` | Must be present and parse as a GUID. | Identify the owner of the request's todos. |

Tokens are transient input. The API does not persist or log them. Cryptographic and registered
claim validation precedes trust in any identity or authorization claim.

### Authenticated User (request-scoped)

| Field | Type | Source | Rule |
|---|---|---|---|
| `id` | UUID | Validated token `oid` | Used as `owner_id` for all todo repository operations. |

This identity is produced only by `get_current_user`. No user table is introduced.

### Todo (existing persisted entity)

| Field | Type | Rule |
|---|---|---|
| `id` | UUID | Existing primary key. |
| `owner_id` | UUID | Must equal the authenticated user's `oid`; all reads and changes are owner-scoped. |
| `title`, `description`, `status` | Existing fields | Existing validation and state behavior remain unchanged. |
| `created_at`, `updated_at` | Existing timestamps | Existing lifecycle behavior remains unchanged. |

The existing schema already stores `owner_id` as a UUID and the API already scopes repository
queries by it. Request bodies continue to reject client-controlled `owner_id` values.

### Authentication Configuration (runtime)

| Setting | Required | Rule |
|---|---|---|
| `TODO_API_TENANT_ID` | Yes | Configured organization's tenant GUID. |
| `TODO_API_AUDIENCE` | Yes | Exact audience registered for the todo API. |
| `TODO_API_REQUIRED_SCOPE` | Yes | Must be `access_as_user`. |

Missing or empty authentication settings prevent application startup. The existing database
setting remains unchanged.

## Relationships and Access Rules

- One authenticated user may own many todos; each todo has one `owner_id`.
- A todo is visible or mutable only when both its identifier and `owner_id` match the
  authenticated request.
- A missing todo and a todo owned by another user have the same not-found result.
- Unauthenticated or under-authorized requests are rejected before todo repository reads or
  writes.

## Migration and Lifecycle

Add a data migration after `20261213_0001` that deletes only rows owned by the former fixed
development user. This deletion is irreversible on downgrade; the downgrade must not recreate
or reassign records.

No persisted access-token lifecycle or user-profile state is introduced.
