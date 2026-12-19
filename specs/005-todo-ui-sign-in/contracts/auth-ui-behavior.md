# Contract: todo-ui Authentication Behavior

This contract covers what the UI does for each authentication outcome and API response.
It consumes the existing `contracts/openapi.yaml` and does not change it. All todo
operations already declare `BearerAuth` with 401 and 403 problem responses.

## Request authorization

- Every todo operation is a generated call whose `authNames` includes `BearerAuth`. Each one
  is sent with `Authorization: Bearer <access token>`.
- The token is obtained for exactly one scope, `TODO_UI_API_SCOPE`, by
  `acquireTokenSilent` just before each request. MSAL serves it from the session cache or
  renews it silently.
- Health endpoints (no `authNames`) get no token. The UI doesn't call them.
- Tokens are never rendered, logged, or written by the app to any storage.

## Response and error → outcome

| Trigger | Condition | Outcome | Redirect? | Spec |
|---|---|---|---|---|
| No account on page load, `signedOut=1` marker present | — | Signed-out screen with **Sign in** | No | US3 scenario 2, FR-013 |
| No account on page load, no redirect error | No marker | Loading screen, then `loginRedirect` (state.reason=`initial`) | Yes (1) | US1 scenarios 1–2, FR-001–003 |
| Redirect returns an error | User cancelled, or any other failure | "Sign-in failed" or "Sign-in was cancelled", the error code, and a **Sign in again** button; the console gets `todo-ui sign-in failed: <code>` plus the error message | No | US2 scenario 3, FR-009 |
| Account tenant ≠ configured tenant | — | "You don't have access to this application" | No | US1 scenario 4, FR-004 |
| `acquireTokenSilent` throws `InteractionRequiredAuthError` | Not returned from sign-in this page load | Recovery `loginRedirect` (state.reason=`recovery`, keeps the address) | Yes (1) | US2 scenario 2, FR-008 |
| API **401** | Not returned from sign-in this page load | Same as the row above | Yes (1) | US2 scenario 2, FR-008 |
| API 401 or interaction-required | **Returned from sign-in this page load** and no protected request has succeeded since | "Your session could not be renewed", with a **Sign in again** button | **No** | US2 scenario 4, clarification 1, FR-008/FR-009 |
| Several requests hit 401 or interaction-required together | — | Exactly one `loginRedirect`; the other requests wait on it and never settle | Yes (1 total) | SC-004 |
| API **403** | — | "You don't have access to this application"; the todo page unmounts | No; no retry | US2 scenario 5, FR-010 |
| Network failure, 5xx, or non-interaction MSAL error | — | Existing list error "Could not retrieve todos" with **Retry**, or the existing mutation error message; the user stays signed in | No | US2 scenario 6, FR-011 |
| 404 / 422 | — | Existing behavior unchanged | No | FR-016 |

"Returned from sign-in this page load" is cleared by the first successful protected
request. A 401 much later in the same page load therefore starts a new recovery, which is
again limited to one automatic redirect.

## Screens

| Screen | Role / landmark | Content | Actions |
|---|---|---|---|
| Loading | `role="status"` | "Checking sign-in…" or "Redirecting to sign-in…" | — |
| Configuration error | `role="alert"` | "Sign-in is not configured" plus the affected variable names | — |
| Signed out | `main` | "You are signed out." | **Sign in** button → `loginRedirect` (reason=`user`) |
| Sign-in failed | `role="alert"` | "Sign-in was cancelled." / "Sign-in failed." / "Your session could not be renewed.", plus "Error code: `<code>`" when the failure came from a sign-in error | **Sign in again** button → `loginRedirect` (reason=`user`) |
| Access denied | `role="alert"` | "You don't have access to this application" | — (no retry) |
| Signed in | existing todo page | Header: app title · the user's name · **Sign out** · theme toggle | Existing todo actions |

All screens render the existing header with the theme toggle. Only the signed-in header
shows the name and Sign out. Buttons are native `<button>` elements, so they work from the
keyboard. Both themes keep readable contrast.

## Address preservation

- Before any `loginRedirect`, the UI captures `location.pathname + location.search + location.hash`
  minus the `signedOut` marker parameter, and puts it in MSAL `state` as `returnTo`.
- After returning, a `returnTo` that starts with a single `/` is restored with
  `history.replaceState` before rendering. Anything else falls back to `/`.
- Unsaved dialog input is not preserved.

## Sign-in error reporting (FR-009)

- When sign-in returns an error (at start-up or when a redirect cannot start), the
  Sign-in failed screen shows "Error code: `<code>`" (data-model.md
  `SignedInSession.errorCode`; `unknown_error` when the error has no code).
- The same failure writes one console warning: `todo-ui sign-in failed: <code>` followed by
  the error message from MSAL/Entra (for example the AADSTS text).
- Neither the screen nor the console ever includes a token.
- `recoveryFailed` (a 401 right after returning from sign-in) is not a sign-in error, so it
  shows no error code.

## Sign out

- The **Sign out** button calls
  `clearCache({ account })` (MSAL v5). This clears this tab's
  MSAL cache only; the Microsoft session is not ended.
- Status becomes `signedOut`: the todo page unmounts (todo data leaves memory) and the
  signed-out screen appears. There is no automatic redirect.
- The UI adds `signedOut=1` to the address with `history.replaceState` (data-model.md
  §SignedOutMarker). A page reload with this marker and no account shows the signed-out
  screen again, still with no automatic redirect.
- **Sign in** removes the marker from the address and from the captured `returnTo`.
- A later **Sign in** may finish without a password prompt because the Microsoft session is
  still active.

## Sessions

- MSAL `cacheLocation` is `sessionStorage` (MSAL v5 keeps temporary request state there too) and `verifySSO` is off. Each tab has its
  own session, and a new tab signs in on its own (it may redirect).
- Closing the browser ends the session.
- No inactivity timer exists.
