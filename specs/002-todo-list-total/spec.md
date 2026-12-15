# Feature Specification: Todo List Total Count

**Feature Branch**: `002-todo-list-total`

**Created**: 2026-12-15

**Status**: Draft

**Input**: User description: "Extend the todo list capability so that a client can show page numbers and know when there are no more pages. The list response includes the total number of todos that match the current status filter and title search, regardless of the current offset and limit, and still includes the requested page. When no todos match, the total is 0 and the page is empty. The total only counts todos owned by the current user. All existing list behavior is unchanged. The response shape may change; there are no consumers other than tests. No other API change, authentication, or UI work is included."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Navigate a Todo List (Priority: P1)

A client requests a page of todos and uses the same response to show the page contents, the total number of matching todos, and whether more pages are available.

**Why this priority**: Knowing the total alongside the current page lets clients present useful page navigation without making a separate request.

**Independent Test**: Create owned todos that match and do not match a status and title search, request a limited page, and verify that the response contains both that page and the exact total of owned matches.

**Acceptance Scenarios**:

1. **Given** more owned todos match the selected status and title search than fit on one page, **When** a client requests a page, **Then** the response contains only the requested page and the total count of all owned todos matching those filters.
2. **Given** no owned todos match the selected filters, **When** a client requests a page, **Then** the response contains an empty page and a total of 0.
3. **Given** another user's todos match the selected filters, **When** a client requests a page, **Then** those todos are excluded from both the page and the total.
4. **Given** matching owned todos exist, **When** a client requests an offset beyond the matching results, **Then** the page is empty while the total still reports all matching owned todos.
5. **Given** a client uses existing supported filters, search, sorting, and pagination options, **When** it requests a list, **Then** the existing filtering and sorting behavior and pagination defaults and limits are preserved.
6. **Given** a client supplies an invalid status filter, negative offset, or limit outside the valid range, **When** it requests a list, **Then** the existing validation error is returned.

### Edge Cases

- A page containing the last matching todo reports the full matching total, even though no later page contains todos.
- An offset beyond the end of the matching results returns an empty page without changing the total.
- Matching todos owned by other users never affect either the page or the total.
- A filter combination with no matches returns a total of 0 and an empty page.
- Existing invalid filter, search, sort, offset, or limit inputs retain their current validation behavior.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The list response MUST include both the requested page of todos and the total number of todos matching the request.
- **FR-002**: The total MUST count todos matching the current status filter and title search before applying the requested offset and limit.
- **FR-003**: The page MUST contain only the todos selected by the requested offset and limit, in the requested sort order.
- **FR-004**: The page and total MUST include only todos owned by the current user.
- **FR-005**: When no owned todos match the status filter and title search, the response MUST report a total of 0 and an empty page.
- **FR-006**: The list MUST preserve existing behavior: status filters accept todo, in_progress, or done; title search is case-insensitive; sorting remains available by created time, updated time, title, or status in ascending or descending order, defaulting to created time descending; offset defaults to 0; limit defaults to 10 and has a maximum of 10; negative offsets and limits below 1 or above 10 remain invalid.
- **FR-007**: The list response MUST allow a client to determine the total number of matching todos and the todos on the requested page from a single response.
- **FR-008**: This feature MUST NOT change other API operations, authentication behavior, or the user interface.

### Key Entities *(include if feature involves data)*

- **Todo**: A work item owned by a user, with status and title values that determine whether it matches the list filters.
- **Todo list response**: The requested page of owned todos together with the total number of owned todos matching the active status and title filters.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of tested list requests, the reported total equals the number of todos belonging to the current user that match the selected status and title search, regardless of page offset or limit.
- **SC-002**: In 100% of tested list requests, the returned page contains exactly the requested slice of matching todos in the established sort order.
- **SC-003**: In 100% of no-match requests, the response reports a total of 0 and contains no todos.
- **SC-004**: Clients can determine both the total number of matching todos and the contents of the requested page using one list response.
- **SC-005**: Existing list filtering, searching, sorting, pagination defaults and limits, validation errors, and owner scoping continue to behave as before.

## Assumptions

- The existing current-user identity and list filters remain unchanged; this feature only extends the list response.
- Existing list pagination defaults, maximum page size, sorting options, and validation rules remain the source of behavior and are not redefined here.
- The requested page and total are returned together in the list response; no separate count request is introduced.
- Only the todo list response is in scope. Other API operations, authentication, and the UI are explicitly out of scope.
