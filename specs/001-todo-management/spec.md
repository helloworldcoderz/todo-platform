# Feature Specification: Todo Management

**Feature Branch**: `001-todo-management`

**Created**: 2026-12-13

**Status**: Draft

**Input**: User description: "Build the core todo management capability for the Todo Platform's todo-api service. Auth, GUI, and every other service are out of scope."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create and View Todos (Priority: P1)

A development user creates a todo with a title and description, optionally chooses its
initial status, and views it later by its identifier.

**Why this priority**: Creating and retrieving todos is the minimum useful capability.

**Independent Test**: Create a valid todo and retrieve it using the returned identifier.

**Acceptance Scenarios**:

1. **Given** valid title and description, **When** the user creates a todo without a status,
   **Then** the todo is created with status `todo`.
2. **Given** valid title, description, and status `in_progress`, **When** the user creates
   the todo, **Then** the todo is created with that status.
3. **Given** an existing todo owned by the fixed development user, **When** the user views
   it by identifier, **Then** the todo and all client-visible fields are returned.
4. **Given** a nonexistent todo identifier or an identifier owned by another user,
   **When** the user views it, **Then** the user receives the same not-found result.

---

### User Story 2 - Find and Organize Todos (Priority: P2)

A development user lists todos, filters by status, searches titles, chooses sorting, and
uses pagination while combining these options.

**Why this priority**: Listing and discovery let a user manage multiple todos efficiently.

**Independent Test**: Combine status filtering, title search, sorting, and pagination and
verify that only matching owned todos are returned in the requested order.

**Acceptance Scenarios**:

1. **Given** multiple owned todos, **When** the user lists todos without options,
   **Then** the system returns up to 10 todos starting at offset 0, sorted by created time
   newest first.
2. **Given** an owned todo in each status, **When** the user filters by `done`, **Then** only
   owned todos with status `done` are returned.
3. **Given** titles with mixed letter casing, **When** the user searches for text contained
   in a title, **Then** matching titles are returned regardless of case.
4. **Given** combined filter, search, sort, and pagination options, **When** the user requests
   a page, **Then** every option is applied consistently to the owned todos.

---

### User Story 3 - Change or Delete Todos (Priority: P3)

A development user partially updates selected fields, marks a todo done through status,
or permanently deletes it.

**Why this priority**: Update and deletion complete the todo lifecycle.

**Independent Test**: Update one allowed field, confirm the change, and independently delete
and verify that the deleted todo is unavailable.

**Acceptance Scenarios**:

1. **Given** an owned todo, **When** the user sends only a valid title change, **Then** only
   the title is changed and the update time is advanced.
2. **Given** an owned todo, **When** the user sets status to `done`, **Then** the todo is
   marked complete without a separate completion action.
3. **Given** an owned todo, **When** the user permanently deletes it, **Then** it cannot be
   retrieved or restored.
4. **Given** a nonexistent todo or another user's todo, **When** the user updates or deletes
   it, **Then** the same not-found result is returned.

---

### Edge Cases

- Title or description consisting only of whitespace is rejected.
- Title longer than 50 characters or description longer than 100 characters is rejected.
- An unknown status is rejected.
- A limit below 1, above 10, or a negative offset is rejected.
- An update containing no fields is rejected.
- An update containing identifier, owner, created time, or updated time is rejected.
- Filtering by an unknown status is rejected.
- Invalid input produces no partial create, update, or deletion.
- Deleted todos remain permanently unavailable.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST create a todo with a required title and required description.
- **FR-002**: The system MUST accept only todo, in_progress, or done as status values.
- **FR-003**: The system MUST default a created todo's status to todo when status is omitted.
- **FR-004**: The system MUST assign identifier, owner, created time, and updated time and
  prevent clients from setting them.
- **FR-005**: The system MUST allow the fixed development user to retrieve one owned todo by
  identifier.
- **FR-006**: The system MUST return the same not-found result for a nonexistent identifier
  and an identifier belonging to another owner.
- **FR-007**: The system MUST list only todos owned by the fixed development user.
- **FR-008**: The system MUST support offset and limit pagination with default offset 0,
  default limit 10, and maximum limit 10.
- **FR-009**: The system MUST reject negative offsets and limits below 1 or above 10.
- **FR-010**: The system MUST allow filtering by one status value at a time.
- **FR-011**: The system MUST allow case-insensitive title search for text contained anywhere
  in the title.
- **FR-012**: The system MUST allow sorting by created time, updated time, title, or status
  in ascending or descending direction.
- **FR-013**: The system MUST default sorting to created time in descending, newest-first order.
- **FR-014**: The system MUST allow status, search, sort, and pagination options to be combined.
- **FR-015**: The system MUST allow partial updates containing only title, description, or status.
- **FR-016**: The system MUST reject updates that contain no fields or client-controlled fields.
- **FR-017**: The system MUST permanently delete an owned todo.
- **FR-018**: The system MUST reject title or description values that are blank or exceed 50
  or 100 characters respectively.
- **FR-019**: The system MUST reject invalid input with a clear validation error and make no
  changes.

### Key Entities *(include if feature involves data)*

- **Todo**: A user-owned work item with title, description, status, identifier, owner,
  created time, and updated time.
- **Owner**: The fixed development user acting as the owner of every todo until authentication
  is introduced.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of valid create and update operations preserve only permitted fields and
  produce the expected status and timestamps.
- **SC-002**: 100% of invalid titles, descriptions, statuses, pagination values, empty updates,
  and client-controlled update fields are rejected without changing existing data.
- **SC-003**: List operations return only owned todos and apply combined filtering, search,
  sorting, and pagination with 100% correctness across acceptance scenarios.
- **SC-004**: A deleted todo is inaccessible in 100% of subsequent view, update, and delete
  attempts.
- **SC-005**: A nonexistent todo and a todo owned by another user produce identical not-found
  outcomes in 100% of view, update, and delete attempts.

## Assumptions

- A fixed development user represents the current user because authentication is deferred.
- Sorting text fields uses the platform's standard case behavior; the default created-time
  ordering is newest first.
- The feature is limited to todo-api and excludes authentication, GUI, deployment, and every
  other planned service.
