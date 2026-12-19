# Data Model: Sign-in for the Todo Web Application

The UI has no persistent business data. The "entities" below are in-memory client state
plus the runtime configuration. Todo data is still owned by todo-api; its shape is defined
by `contracts/openapi.yaml`, which does not change.

## RuntimeConfig

The source is `window.__TODO_UI_CONFIG__`, written by the nginx entrypoint or the Vite dev
plugin. See [contracts/runtime-config.md](./contracts/runtime-config.md).

| Field | Type | Validation | Source variable |
|---|---|---|---|
| `tenantId` | string | GUID (`8-4-4-4-12` hex), not the all-zero GUID | `TODO_UI_TENANT_ID` |
| `clientId` | string | GUID, not the all-zero GUID | `TODO_UI_CLIENT_ID` |
| `apiScope` | string | No whitespace; matches `^[a-z][a-z0-9+.-]*://\S+/[^\s/]+$` (for example `api://<id>/access_as_user`) | `TODO_UI_API_SCOPE` |

The result is either `{ ok: true, config }` or `{ ok: false, problems: string[] }`. Each
problem names a variable, never its value. If the result is not `ok`, the app shows the
`configError` screen and MSAL is never created (FR-014, US1 scenario 5).

Derived MSAL options:

- `auth.clientId = clientId`
- `auth.authority = https://login.microsoftonline.com/{tenantId}`
- `auth.redirectUri = auth.postLogoutRedirectUri = window.location.origin + "/"`
- `auth.verifySSO = false` (the only MSAL v5 feature that writes local storage)
- `cache.cacheLocation = "sessionStorage"` (MSAL v5 always keeps its temporary request state
  in session storage; there is no `temporaryCacheLocation` option)
- `handleRedirectPromise({ navigateToLoginRequestUrl: false })` at startup (a call option in
  MSAL v5, not configuration)
- `system.loggerOptions`: PII off, level Warning

## SignedInSession (auth coordinator state)

| Field | Type | Meaning |
|---|---|---|
| `status` | enum (see below) | Which screen `AuthGate` renders |
| `account` | MSAL `AccountInfo` or null | Active account. The header shows `account.name`, falling back to `account.username` |
| `failureReason` | `"cancelled"` / `"failed"` / `"recoveryFailed"` / null | Wording on the sign-in-failed screen |
| `errorCode` | string or null | Set only together with `signInFailed` from a sign-in error: the MSAL/Entra error code (for example `invalid_resource`), or `unknown_error` when the error has none. Null otherwise; cleared when a redirect starts. Never contains a token. Shown on the sign-in-failed screen and logged to the console with the error message (FR-009) |
| `returnedFromSignIn` | boolean | True after this page load came back from Microsoft. Cleared by the first successful protected request |
| `redirectInFlight` | boolean | True once a `loginRedirect` has started. Later recovery requests join the same pending promise |

Only `status`, `account`, `failureReason`, and `errorCode` are exposed to React, through
`useSyncExternalStore`. Nothing is written to browser storage by the app.

### Status values

| Status | Screen | Todo page mounted? | Todo requests allowed? |
|---|---|---|---|
| `configError` | Configuration error | No | No |
| `initializing` | Loading ("Checking sign-in…") | No | No |
| `redirecting` | Loading ("Redirecting to sign-in…") | No | No |
| `signedIn` | Todo app + header with name and Sign out | Yes | Yes |
| `signedOut` | Signed out, with a Sign in button | No | No |
| `signInFailed` | Error, with a "Sign in again" button | No | No |
| `accessDenied` | "You don't have access to this application" | No | No |

### Transitions

```text
start ── config invalid ───────────────────────────────▶ configError (terminal)
start ── config ok ────────────────────────────────────▶ initializing
initializing ── redirect error (cancel/fail) ──────────▶ signInFailed(cancelled|failed)
initializing ── account, wrong tenant ─────────────────▶ accessDenied
initializing ── account ok ────────────────────────────▶ signedIn     (signed-out marker removed if present)
initializing ── no account, signed-out marker present ─▶ signedOut    (no redirect)
initializing ── no account, no error ──────────────────▶ redirecting  (loginRedirect, reason=initial)
signedIn ── 401 or interaction_required,
            returnedFromSignIn = false ────────────────▶ redirecting  (one loginRedirect, reason=recovery;
                                                                     concurrent callers join it)
signedIn ── 401 or interaction_required,
            returnedFromSignIn = true ─────────────────▶ signInFailed(recoveryFailed)  (no redirect)
signedIn ── 403 ───────────────────────────────────────▶ accessDenied (no retry, no redirect)
signedIn ── network / 5xx / other ─────────────────────▶ signedIn     (existing error + Retry)
signedIn ── successful protected request ──────────────▶ signedIn     (returnedFromSignIn := false)
signedIn ── Sign out ──────────────────────────────────▶ signedOut    (local MSAL cache cleared; marker added)
signedOut ── Sign in ──────────────────────────────────▶ redirecting  (reason=user; marker removed)
signInFailed ── Sign in again ─────────────────────────▶ redirecting  (reason=user)
redirecting ── page leaves for Microsoft ──────────────▶ (new page load → start)
```

Leaving the `signedIn` state unmounts `TodoListPage`, which drops all todo data held in
component state (FR-013, SC-001).

## SignInRedirectState (MSAL `state` parameter)

| Field | Type | Validation |
|---|---|---|
| `returnTo` | string | Must start with `/` and not `//`, and contain no scheme; otherwise `/` is used |
| `reason` | `"initial"` / `"recovery"` / `"user"` | Informational; any successful return sets `returnedFromSignIn` |

Serialized as JSON in `loginRedirect({ state })`. After return it is restored with
`history.replaceState` before the first render (FR-005).

## SignedOutMarker

Keeps the signed-out screen in place across page reloads without any browser storage
(constitution VI, 2.0.1: no automatic redirect after an explicit sign-out).

| Field | Type | Validation |
|---|---|---|
| `signedOut` | URL query parameter | Present only with the value `1`. Any other value is ignored and treated as absent |

- **Set**: by Sign out, with `history.replaceState`, keeping the existing path, the other query
  parameters, and the hash.
- **Read**: at startup. If it is present and there is no account and no redirect result, the
  status becomes `signedOut` and no redirect happens.
- **Removed**: by Sign in, both from the current address and from the captured
  `SignInRedirectState.returnTo`. It is also removed whenever an account is signed in at
  startup.
- **Not removed**: by a reload. A copied URL that still has the marker opens the signed-out
  screen in a new tab, which is acceptable because the user can choose Sign in there.

## TodoViewAddress

This entity already exists. `useListViewState` stores the page, search, status, sort, and
order in the URL query string. This feature does not change it; the sign-in flow only
captures and restores `pathname + search + hash`, with the `SignedOutMarker.signedOut`
parameter removed from the captured value.
