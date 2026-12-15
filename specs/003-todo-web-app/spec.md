# Feature Specification: Todo Web Application

**Feature Branch**: `003-todo-web-app`

**Created**: 2026-12-15

**Status**: Draft

**Input**: User description: "Build a desktop-only Todo Platform web app for the existing todo capability and its single development user. Its only page provides a searchable, filterable, sortable, paginated list with address-persisted view state; create, edit, quick status change, and permanent delete flows; light and dark themes; accessible controls; and clear loading, empty, and error states. Authentication, mobile layouts, due dates, tags, priority, sharing, bulk operations, browser end-to-end tests, and Kubernetes deployment are out of scope."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Browse and Navigate Todos (Priority: P1)

A user opens the app to view and find todos, adjust the list order, and navigate between pages while being able to share or return to the same view.

**Why this priority**: The list is the app's main and only page and the starting point for every todo-management action.

**Independent Test**: Provide more than ten todos with different titles, statuses, and update times; verify the default list, combined search/filter/sort results, page controls, and restoration of the view from its address.

**Acceptance Scenarios**:

1. **Given** the user opens the app with no list settings, **When** todos are available, **Then** the app shows the first page of up to 10 todos, all statuses, no search, and created-time newest-first order; each row shows title, description, status, last-updated time, and status/edit/delete controls.
2. **Given** the user enters a title search, **When** typing pauses briefly, **Then** matching todos whose titles contain the search text are shown regardless of letter case.
3. **Given** the user chooses a status filter, sort field, or sort direction, **When** the list refreshes, **Then** only matching todos appear in the chosen order and the view returns to page 1.
4. **Given** matching todos span multiple pages, **When** the user navigates the list, **Then** the app shows the current page, total pages, and total matching todos; previous is disabled on page 1 and next is disabled on the last page.
5. **Given** the user has selected a page, search, status, sort field, and sort direction, **When** the user refreshes, uses browser back, or opens a copied address, **Then** the same list view is restored.
6. **Given** the list is loading or cannot be retrieved, **When** the app is waiting or an error occurs, **Then** it shows a loading indicator or a clear error with a retry action.
7. **Given** the user has no todos, **When** the list loads, **Then** an empty message invites the user to create one; **Given** todos exist but none match the current search or filter, **Then** a distinct message offers to clear those settings.
8. **Given** a todo shown in the list no longer exists, **When** the app encounters that condition, **Then** it explains that the todo is unavailable and refreshes the list.

### User Story 2 - Create and Edit Todos (Priority: P1)

A user creates a todo or edits an existing todo using the same dialog, with immediate field guidance and clear save feedback.

**Why this priority**: Users need to add and maintain todo details from the main page.

**Independent Test**: Create a valid todo, edit its title and description, and verify limits, field errors, successful confirmation, and API error handling in the dialog.

**Acceptance Scenarios**:

1. **Given** the user chooses New todo, **When** the dialog opens, **Then** it contains title, description, and status fields with status defaulted to todo.
2. **Given** the user chooses to edit a row, **When** the dialog opens, **Then** it contains that todo's current title, description, and status.
3. **Given** the user enters a title or description, **When** the value changes, **Then** a character counter shows the current length against limits of 50 and 100 characters respectively.
4. **Given** the title or description is blank or contains only spaces, **When** the user saves, **Then** a message appears below the invalid field and the dialog remains open.
5. **Given** the service rejects a create or edit request, **When** the error is returned, **Then** a clear error appears in the dialog, the dialog remains open with the user's entries, and the user can correct or retry the save.
6. **Given** a create or edit request succeeds, **When** the result is received, **Then** the dialog closes, the list refreshes, and the user sees confirmation that the change was saved.

### User Story 3 - Change Status and Delete Todos (Priority: P2)

A user changes a todo's status directly from its row or permanently deletes it after confirming the action.

**Why this priority**: Quick completion and removal controls let users keep their list current without opening the edit dialog.

**Independent Test**: Change a todo's status, cancel one deletion, confirm another, and verify list refresh and page adjustment when the last row on a page is removed.

**Acceptance Scenarios**:

1. **Given** a todo row is visible, **When** the user chooses todo, in_progress, or done from its quick status control, **Then** the row reflects the new status after the save succeeds.
2. **Given** a status change fails, **When** the service reports an error, **Then** the app shows a clear message, keeps the displayed status unchanged, and allows the user to retry.
3. **Given** the user chooses delete, **When** the confirmation is shown, **Then** it states that deletion is permanent and offers cancel and confirm actions.
4. **Given** the user cancels deletion, **When** the confirmation closes, **Then** the todo remains unchanged.
5. **Given** the user confirms deletion, **When** deletion succeeds, **Then** the row is removed, the list refreshes, and the user sees confirmation.
6. **Given** the deleted todo was the only row on the current page and an earlier page exists, **When** the refreshed list is shown, **Then** the view moves to the previous page.
7. **Given** deletion fails, **When** the service reports an error, **Then** the app shows a clear message, does not present deletion as successful, and allows the user to retry.

### User Story 4 - Choose an Appearance (Priority: P2)

A user can use a readable light or dark appearance and keep their chosen theme between visits.

**Why this priority**: A predictable, accessible appearance makes the single-page app comfortable to use across visits.

**Independent Test**: Open the app with each operating-system theme setting, switch themes, reload, and verify the selected appearance and keyboard usability.

**Acceptance Scenarios**:

1. **Given** the user has not selected a theme, **When** the app opens, **Then** it follows the operating-system light or dark setting.
2. **Given** the user changes the theme, **When** the choice is made, **Then** the appearance changes and the choice is remembered on the next visit.
3. **Given** the user navigates the app using a keyboard, **When** they use list controls and dialogs, **Then** controls are usable in a logical order, form fields are labeled, and content remains readable in both themes.
4. **Given** the user opens the app, **When** the header is shown, **Then** it displays "Todo Platform" and a light/dark theme toggle; the app uses the single development user's todos without sign-in or account screens.
5. **Given** the user reloads the app, **When** the list is restored, **Then** todo data comes from the existing todo capability and persistent browser storage retains only the theme preference.

### Edge Cases

- Search, status, sort field, or sort direction changes while the user is on a later page return the view to page 1.
- When no todos match, the app shows the appropriate empty message and total of zero rather than an invalid page range.
- Deleting the only todo on page 1 leaves the app on page 1 and shows the no-todos empty state.
- Canceling a delete confirmation leaves the todo and current view unchanged.
- A service error during create, edit, or status change is not presented as a successful change.
- A todo deleted elsewhere produces a clear unavailable message and a refreshed list.
- Search results reflect the latest committed search if a user types again before an earlier search has finished.
- Theme preference persistence does not store todo data in the browser.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST let the single development user manage todos using the existing todo capability without sign-in or user-account flows.
- **FR-002**: The app MUST present the todo list as its main and only page, with a header showing "Todo Platform" and a light/dark theme toggle.
- **FR-003**: The main page MUST show up to 10 todos per page, with each row showing title, description, status, last-updated time, and controls for status change, edit, and delete.
- **FR-004**: The list MUST provide title search, an All/todo/in_progress/done status filter, created-time/updated-time/title/status sorting, and ascending/descending order.
- **FR-005**: The default list view MUST show all statuses, no search, page 1, and created-time newest-first order.
- **FR-006**: Search MUST match any part of a title without case sensitivity and MUST apply after a brief pause in typing.
- **FR-007**: Changing search, status filter, sort field, or sort direction MUST return the view to page 1.
- **FR-008**: The app MUST show previous and next controls, the current page and total page count, and the total matching todo count; previous and next MUST be disabled on the first and last pages respectively.
- **FR-009**: The address MUST retain the current page, search, status filter, sort field, and sort direction so refresh, browser back, and opening a copied address restore that view.
- **FR-010**: New todo and edit actions MUST use a dialog with title, description, and status; new todos MUST default to status todo and edit dialogs MUST be prefilled with the selected todo's values.
- **FR-011**: Title and description MUST be limited to 50 and 100 characters respectively, each with a current-length counter; blank and spaces-only values MUST be rejected with a message below the corresponding field.
- **FR-012**: A successful create or edit MUST close the dialog, refresh the list, and show a save confirmation. A service error MUST be shown in the dialog without closing it or discarding the user's entries, and the user MUST be able to retry.
- **FR-013**: Each todo row MUST provide a quick status change among todo, in_progress, and done, and show the new status only after the change succeeds. On failure, the app MUST show a clear error, retain the previous displayed status, and allow retry.
- **FR-014**: Delete MUST require confirmation that states deletion is permanent. On success, the app MUST refresh the list and confirm the deletion; if the deleted todo was the only row on a later page, the app MUST move to the previous page. If deletion fails, the app MUST show a clear error without presenting it as successful and allow retry.
- **FR-015**: The app MUST distinguish an account with no todos from a search or filter with no matches; the latter MUST provide a way to clear the active search and filters.
- **FR-016**: The app MUST show a loading indicator while retrieving the list and a clear error with a retry action when the todo capability cannot be reached or returns an error.
- **FR-017**: If a todo is no longer available, the app MUST show a clear message and refresh the list.
- **FR-018**: The app MUST offer light and dark themes, initially follow the operating-system preference, and remember the user's explicit theme choice.
- **FR-019**: The app MUST be designed for desktop browsers; mobile layouts are not required.
- **FR-020**: The app MUST use semantic elements, keyboard-usable controls, labeled form fields, and readable contrast in both themes.
- **FR-021**: The todo capability MUST remain the source of business data; persistent browser storage MUST be limited to UI preferences. Authentication and user accounts MUST remain out of scope, and the app MUST NOT be deployed publicly before auth-service exists.

### Key Entities *(include if feature involves data)*

- **Todo**: A work item with title, description, status, and last-updated time, managed through the existing service.
- **List view state**: The current page, search, status filter, sort field, and sort direction that identify a particular view.
- **Todo draft**: The title, description, and status being created or edited before a successful save.
- **Theme preference**: The user's explicit light or dark choice; absent a choice, the operating-system setting determines the initial appearance.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In all tested list scenarios, the app displays no more than 10 todos per page and shows the exact requested page, order, and matching total.
- **SC-002**: In all tested navigation scenarios, refresh, browser back, and a copied address restore the same page, search, status filter, sort field, and sort direction.
- **SC-003**: In all tested create and edit scenarios, valid saves show confirmation and refresh the list; invalid or rejected saves retain the dialog and show a clear error.
- **SC-004**: In all tested status-change and delete scenarios, the app reflects successful changes, does not report failed changes as successful, and moves to the previous page when its only row is deleted.
- **SC-005**: On first visit, the appearance matches the operating-system preference; after a user changes it, the chosen theme remains selected on subsequent visits.
- **SC-006**: Users can complete list navigation and dialog interactions using a keyboard, and labeled fields and readable contrast are present in both themes.

## Assumptions

- The existing todo service supports listing, filtering, searching, sorting, pagination, create, edit, status change, and delete for its single development user.
- The list uses a page size of 10 and the service's response includes the total matching count.
- A search pause is treated as 300 milliseconds before applying the search.
- The current page number is one-based; the app derives the service offset from that page and the page size.
- Last-updated time is shown in a readable form using the user's local time zone.
- When there are no matching todos, the app shows the appropriate empty state and total of zero without page-navigation controls; the view remains on page 1.
- Persistent browser storage is used only for the explicit theme preference; list state is represented in the address.
- Due dates, tags, priority, sharing, bulk operations, browser end-to-end tests, and Kubernetes deployment are out of scope.
