# Data Model: Todo Web Application

The UI introduces no server-side entities, migrations, or persistent business-data storage.
`Todo` and the list envelope are API-owned representations defined in
`contracts/openapi.yaml`; the UI model below describes client-side state only.

## Todo (API read model)

| Field | Type | Source and use |
|---|---|---|
| `id` | UUID string | Stable key for row actions |
| `owner_id` | UUID string | Returned by API; ownership is enforced by the API |
| `title` | String | Visible title; maximum 50 characters in create/edit forms |
| `description` | String | Visible description; maximum 100 characters in create/edit forms |
| `status` | `todo` \| `in_progress` \| `done` | Row status, quick update, and edit form |
| `created_at` | Date-time string | Used by API sorting |
| `updated_at` | Date-time string | Displayed in local time as the last-updated value |

The API owns todo persistence and validation. The UI validates the title and description
limits for immediate feedback and rejects blank or spaces-only values before submission.

## Todo List Response

| Field | Type | Invariant |
|---|---|---|
| `items` | Array of Todo | Only the requested page |
| `offset` | Non-negative integer | Derived from the one-based page and page size |
| `limit` | Integer | Fixed to 10 by the UI and within the API maximum |
| `total` | Non-negative integer | Matching count before pagination |

The UI derives `pageCount = ceil(total / 10)`. If `total` is zero, it shows the appropriate
empty state, treats the current page as 1, and hides page navigation.

## List View State

| Field | Type | Default | Persistence |
|---|---|---|---|
| `page` | Positive integer | `1` | URL query |
| `search` | String | Empty | URL query; applied after 300 ms |
| `status` | `all` \| Todo status | `all` | URL query |
| `sort` | `created_at` \| `updated_at` \| `title` \| `status` | `created_at` | URL query |
| `order` | `asc` \| `desc` | `desc` | URL query |
| page size | Constant `10` | `10` | Not user-configurable |

Changing search, status, sort field, or order resets `page` to 1. The API offset is
`(page - 1) * 10`. Browser history changes restore the represented state. Invalid or absent
query values normalize to the documented defaults; a page beyond the available range is
corrected after the list response is known.

## Todo Draft

| Field | Type | Rules |
|---|---|---|
| `title` | String | Required; trimmed value must not be empty; at most 50 characters |
| `description` | String | Required; trimmed value must not be empty; at most 100 characters |
| `status` | Todo status | Required in the form; defaults to `todo` for creation |

The edit draft is initialized from the selected Todo. A validation or API error leaves the
dialog open and preserves draft values. The API remains authoritative for all writes.

## Theme Preference

| Field | Type | Rules |
|---|---|---|
| explicit theme | `light` \| `dark` \| absent | Stored as a UI preference only |

If no explicit preference exists, the operating-system color-scheme preference determines
the initial theme. Selecting a theme stores the explicit value. No todo data is persisted in
browser storage.

## Mutation and Feedback State

The UI keeps transient pending/error/confirmation state for create, edit, quick status
change, and delete operations. A failed operation is never represented as successful. A
successful mutation refreshes the affected list. A 404 for a todo action produces an
unavailable message and a list refresh. Deleting the sole item on a page greater than 1
decrements the page before refreshing.
