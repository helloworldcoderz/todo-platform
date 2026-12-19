# Feature Specification: Sign-in for the Todo Web Application

**Feature Branch**: `005-todo-ui-sign-in`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "Sign-in for the todo web application (Spec 005)."

## Clarifications

### Session 2026-12-19

- Q: After returning from sign-in, what happens if a todo request is still rejected as unauthorized? → A: No further automatic redirect; the app shows the "Sign in again" error screen. At most one automatic sign-in redirect is made per recovery.
- Q: Does Sign out also sign the user out of Microsoft? → A: No. Sign out ends only the application's own session, so choosing Sign in again may complete without asking for a password.
- Q: Is the sign-in session shared across browser tabs? → A: No. Each browser tab keeps its own sign-in session, so a new tab may need to sign in again.
- Q: Does the "Sign-in failed" screen show why sign-in failed? → A: Yes. It shows the error code returned by sign-in (for example `invalid_resource`), so the cause can be diagnosed without developer tools.
- Q: Should the app also write the sign-in error code and Microsoft's error message to the browser console when sign-in fails? → A: Yes. It logs the error code and Microsoft's error message (for example the AADSTS text) to the browser console, never tokens.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in before using todos (Priority: P1)

An organization member opens the todo application while signed out. The application sends
them to the organization's Microsoft sign-in page before displaying, requesting, or caching
todo data. After successful sign-in, they return to the same todo view they requested,
including the page, search, status filter, and sort in the address.

**Why this priority**: Without sign-in, the application cannot use the now-protected todo API
or safely show a user's todos.

**Independent Test**: Open a todo URL in a signed-out browser and verify that no todo request
or data exposure occurs before sign-in, then sign in with an organizational account and
verify that the exact URL state is restored and the user's todos load.

**Acceptance Scenarios**:

1. **Given** a visitor is signed out and opens a todo view, **When** the application checks
   the session, **Then** it shows a clear loading state and requests no todo data until the
   visitor is signed in.
2. **Given** a visitor is signed out, **When** the application requires authentication,
   **Then** it sends the visitor to Microsoft sign-in before showing or requesting todos.
3. **Given** an organization member successfully signs in after opening a URL containing
   page, search, status-filter, and sort state, **When** sign-in completes, **Then** the
   application returns to that same URL state and loads only that signed-in user's todos.
4. **Given** an account outside the configured organization's directory attempts to sign in,
   **When** authentication completes, **Then** the application denies access and requests
   no todo data.
5. **Given** required sign-in configuration is missing or invalid, **When** the application
   starts, **Then** it shows a clear configuration error and does not show or request todos.

---

### User Story 2 - Keep access current and handle interruptions (Priority: P1)

A signed-in user can continue working while their Microsoft session remains valid. The
application renews access in the background. If the user must interact again or the API
rejects a request as unauthorized, the application takes them through sign-in and returns
them to the same view. Permission failures and service errors are handled distinctly without
redirect loops.

**Why this priority**: Reliable renewal and predictable recovery keep todo work available
without exposing data or trapping the user in repeated sign-in redirects.

**Independent Test**: With a signed-in session, exercise silent renewal, an interaction-required
renewal, an API unauthorized response, a permission-denied response, and an API/server error.
Verify the expected recovery for each and confirm no tokens are shown to the user.

**Acceptance Scenarios**:

1. **Given** a user is signed in and their session remains valid, **When** they use any todo
   operation, **Then** the application sends that user's authorization with every request and
   renews access silently when needed.
2. **Given** a user's session requires interaction or a todo request receives an unauthorized
   response, **When** the application handles the interruption, **Then** it sends the user
   through sign-in and returns them to the same URL view; unsaved dialog input may be lost.
3. **Given** sign-in fails or is cancelled during recovery, **When** the attempt ends, **Then**
   the application stops automatic redirects and shows a clear error with a "Sign in again"
   button.
4. **Given** the user has just returned from a sign-in redirect made to recover access,
   **When** a todo request is still rejected as unauthorized, **Then** the application makes
   no further automatic redirect and shows the "Sign in again" error screen.
5. **Given** the API reports that the signed-in user lacks permission, **When** the response
   is shown, **Then** the user sees "You don't have access to this application" and the
   application does not retry or redirect.
6. **Given** the API is unreachable or returns a server error, **When** the user retries using
   the existing error flow, **Then** the application keeps the user signed in and does not
   start a sign-in redirect.
7. **Given** a browser session has ended, **When** the user next visits the application,
   **Then** the application requires sign-in again before any todo data is requested or shown.
8. **Given** a user is signed in in one browser tab, **When** they open the application in a
   new tab, **Then** that tab checks its own sign-in session and may send the user through
   sign-in before any todo data is requested or shown.

---

### User Story 3 - See account status and sign out (Priority: P2)

A signed-in user can identify the account in use and sign out. Signing out clears todo data
from the application and leaves a signed-out screen with an explicit sign-in action.

**Why this priority**: Users need to verify which account is accessing their private todos and
to end access deliberately, especially on a shared device.

**Independent Test**: Sign in, verify the displayed account name and sign-out control, then
sign out and verify todo data disappears and the application waits on a signed-out screen
until the user chooses to sign in again.

**Acceptance Scenarios**:

1. **Given** a user is signed in, **When** they view the application header, **Then** it shows
   their name and a Sign out button next to the existing theme toggle.
2. **Given** a user chooses Sign out, **When** sign-out completes, **Then** the application
   clears todo data from the screen and its active session, and shows a signed-out screen
   with a Sign in button without immediately redirecting to Microsoft.
3. **Given** a user is signed out after choosing Sign out, **When** they choose Sign in,
   **Then** the application begins Microsoft sign-in; because Sign out does not end the
   Microsoft session, sign-in may complete without asking for a password.

---

### Edge Cases

- Sign-in is cancelled or fails during an initial visit or recovery; the application must
  stop automatic redirects and provide a clear retry action.
- The authentication configuration is incomplete, malformed, or cannot identify the
  organization's directory; no todo data may be requested or shown.
- A user is signed out while todos are visible; all todo data must be cleared from the
  application view and active session.
- A todo request is still rejected as unauthorized after returning from a recovery sign-in;
  the application must make no further automatic redirect and must show the "Sign in again"
  error screen (at most one automatic sign-in redirect per recovery).
- The API returns permission denied while the user is otherwise signed in; the application
  must show the access message without retrying or redirecting.
- A network failure or server error occurs during a todo operation; the existing retry
  message remains available and the user stays signed in.
- The user closes the browser and later returns; the previous application sign-in session
  must not remain active.
- The user opens the application in a new browser tab; that tab has its own sign-in session
  and may require sign-in again.
- The user signs out and then chooses Sign in; the Microsoft session is still active, so
  sign-in may complete without a password prompt.
- The user reloads the page after signing out; the application stays on the signed-out
  screen and does not redirect until the user chooses Sign in.
- Search, status filter, sort, or page state is present in the address during sign-in or
  recovery; that state must be restored after successful sign-in.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The application MUST determine whether the user is signed in before showing,
  requesting, or caching any todo data.
- **FR-002**: While checking or completing sign-in, the application MUST show a clear loading
  state instead of the todo list or a temporary empty list.
- **FR-003**: A visitor who is not signed in MUST be sent to Microsoft sign-in before any
  todo data is requested, except on the signed-out screen after an explicit sign-out
  (FR-013), where sign-in starts when the user chooses Sign in.
- **FR-004**: The application MUST allow sign-in only for accounts in the configured
  organization's directory.
- **FR-005**: After successful sign-in, the application MUST return the user to the same
  address and restore its page, search, status-filter, and sort state.
- **FR-006**: Every todo request MUST carry authorization for the currently signed-in user.
  The user MUST NOT need to enter or see authorization tokens.
- **FR-007**: The application MUST renew authorization silently while the user's session
  permits it. The application sign-in session MUST end with the browser session, so a later
  visit after closing the browser requires sign-in again. There MUST be no inactivity
  timeout beyond Microsoft's session limits.
- **FR-008**: If renewal requires user interaction or the API rejects a request as
  unauthorized, the application MUST send the user through sign-in and return them to the
  same view. At most one automatic sign-in redirect MUST be made per recovery: if a todo
  request is still rejected as unauthorized after returning from that sign-in, the
  application MUST NOT redirect again and MUST show the "Sign in again" error screen
  (FR-009). Preserving unsaved dialog input is not required.
- **FR-009**: If sign-in fails or is cancelled, the application MUST stop automatic
  redirects and show a clear error screen with a "Sign in again" button. The screen MUST
  show the error code returned by sign-in when one is available (or `unknown_error`), and
  MUST NOT show tokens or other credentials. The application MUST also write the error code
  and the sign-in service's error message to the browser console; it MUST NOT log tokens.
- **FR-010**: If the API reports that the signed-in user lacks permission, the application
  MUST show "You don't have access to this application" and MUST NOT retry or redirect.
- **FR-011**: If the API is unreachable or returns a server error, the existing error
  message and retry behavior MUST remain available, and the user MUST stay signed in.
- **FR-012**: When signed in, the header MUST show the user's name and a Sign out button next
  to the existing theme toggle.
- **FR-013**: Signing out MUST end the application's own session, clear all todo data from
  the screen and active session, and show a signed-out screen with a Sign in button. It MUST
  NOT redirect the user to Microsoft automatically, including when the page is reloaded after
  signing out. Signing out MUST NOT end the user's
  Microsoft session, so a later Sign in may complete without a password prompt.
- **FR-014**: The organization's directory, application identifier, and API permission
  details MUST be supplied at application startup as non-secret configuration and MUST NOT
  be built into the application. Missing or invalid configuration MUST produce a clear
  configuration error and MUST prevent todo data from being shown or requested.
- **FR-015**: Authentication tokens MUST NOT be stored in persistent local storage.
  Authentication state MUST end when the browser session ends and MUST be kept separately
  per browser tab, so a new tab may require sign-in again; local storage MUST remain limited
  to UI preferences such as the theme.
- **FR-016**: Existing todo behavior MUST remain available to signed-in users: list, search,
  filter, sort, paging, create, edit, status change, and delete. Light and dark themes and
  keeping the current view in the address MUST remain unchanged.

### Key Entities

- **Signed-in session**: The current organization's account, whether the user is signed in,
  and whether that account is authorized to use the todo application.
- **Todo view address**: The URL and its page, search, status-filter, and sort state used to
  restore the user's view after sign-in.
- **Todo data**: The user's existing todo information, which remains owned and served by the
  todo API and is available in the UI only while the user is signed in.

## Out of Scope

- Roles and groups.
- Signing the user out of Microsoft (single sign-out); Sign out ends only the application's
  session.
- Sharing one sign-in session across browser tabs.
- Inactivity timeouts beyond Microsoft's session limits.
- User profile pages, account switching, and sign-up.
- Changes to the todo API or its contract.
- Mobile layouts.
- Deployment beyond local Docker Desktop use.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In all tested signed-out, sign-in-loading, configuration-error, and signed-out
  after sign-out states, zero todo data is requested, displayed, or retained by the
  application.
- **SC-002**: In 100% of tested successful sign-in and recovery flows, the user returns to
  the same address, including page, search, status-filter, and sort state.
- **SC-003**: Every tested todo operation made while signed in carries authorization for the
  current account, and users never need to view or enter a token.
- **SC-004**: Sign-in cancellation/failure, permission denial, and API/server errors each
  produce their specified distinct outcome without an automatic redirect loop; no recovery
  makes more than one automatic sign-in redirect.
- **SC-005**: After sign-out, todo data disappears and the user remains on the signed-out
  screen until choosing Sign in, including after a page reload.

## Assumptions

- The application is configured for one organization's Microsoft directory; accounts from
  other directories are not supported.
- The todo API already enforces the required delegated permission and is not changed by this
  feature.
- Existing address-based todo view state and existing API error/retry behavior are retained.
- Unsaved dialog input does not need to survive an authentication interruption.
- Authentication configuration is injected into the running application without a client
  secret.

