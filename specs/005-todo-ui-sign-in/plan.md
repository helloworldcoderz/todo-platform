# Implementation Plan: Sign-in for the Todo Web Application

**Branch**: `005-todo-ui-sign-in` | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-todo-ui-sign-in/spec.md`

## Summary

Add Microsoft Entra ID sign-in to `services/todo-ui` with `@azure/msal-browser` and
`@azure/msal-react`. Sign-in uses the authorization code flow with PKCE and a full-page
redirect. The authority is the organization's tenant. MSAL keeps its cache in session storage
only, so each browser tab has its own session and closing the browser ends it.

The tenant ID, UI client ID, and API scope come from `TODO_UI_*` environment variables when
the container starts. They are never baked into the build. The nginx image's entrypoint
writes them to `/config.js`, which `index.html` loads before the app. The Vite dev server
serves the same file from the same variables.

The existing `src/lib/apiClient.js` wraps the generated client: before each protected call it
gets a fresh access token and adds it as a Bearer header. It then turns 401 and 403 responses
into a shared recovery decision. One coordinator makes sure there is never more than one
automatic sign-in redirect per recovery, even when several requests fail at once.

An `AuthGate` shows exactly one of these screens: loading, configuration error, signed out,
sign-in failed ("Sign in again"), access denied, or the todo list. The todo list only mounts
while the user is signed in. Signing out is local only and unmounts the list, so todo data
leaves memory. The API, `contracts/openapi.yaml`, and the generated client do not change.

## Technical Context

**Language/Version**: JavaScript ES modules; Node 22 (build and test); React 19

**Primary Dependencies**: React, Vite 6, Tailwind CSS 3, superagent (used by the generated
client). New: `@azure/msal-browser` and `@azure/msal-react`, at the newest major versions
whose peer range includes React 19, pinned through `yarn.lock` (see research R1).

**Storage**: None for business data. MSAL cache and MSAL's temporary request state use
session storage. Local storage holds only `todo-ui-theme`.

**Testing**: Vitest 2, React Testing Library, jsdom. MSAL is mocked (`vi.mock` of
`@azure/msal-browser` and `@azure/msal-react`, plus a fake MSAL instance injected into the
auth coordinator). Coverage stays at 70% or more, and the coverage `include` list is
extended to the new auth and config code.

**Target Platform**: Desktop browsers. nginx 1.27-alpine container on Docker Desktop at
`http://localhost:8080`. The Vite dev server also runs on port 8080.

**Project Type**: Web application. The UI service consumes the existing todo-api service.

**Performance Goals**: No new targets. Token lookups are served from MSAL's in-session cache
and only reach Microsoft when renewal is due.

**Constraints**:
- No client secret.
- No real IDs in committed files.
- No edits under `src/generated/`.
- No changes to the API or its CORS settings.
- No tokens in local storage or in logs.
- At most one automatic sign-in redirect per recovery.
- Redirect URI and post-logout redirect URI are both `http://localhost:8080`.

**Scale/Scope**: About 6 new screens or components, 1 auth coordinator, 1 runtime-config
module, an entrypoint script, a Vite dev plugin, and changes to `apiClient.js`, `main.jsx`,
`AppHeader.jsx`, `index.html`, nginx config, the Dockerfile, `compose.yaml`, `.env.example`,
the CI Compose job's environment, and the smoke script.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

The project constitution is version 2.0.1.

| Principle / rule | Plan | Result |
|---|---|---|
| I. todo-ui gets business data only through todo-api's HTTP API; Entra ID is the identity provider | Data still comes only through `/v1`; Entra ID only; no custom identity service | PASS |
| II. `contracts/openapi.yaml` is the source of truth; bearer scheme with 401/403 | Contract unchanged. It already defines `BearerAuth` with 401/403, and the generated client already lists `BearerAuth` for todo operations | PASS |
| III / Quality: Vitest + RTL, MSAL mocked, ≥70% coverage, ESLint, Prettier, client freshness check, build | All kept. Coverage scope is extended so the new code counts | PASS |
| V. No auth bypass; tokens not logged | No bypass or dev user in the UI. MSAL logger set to PII off and level Warning; the app never logs tokens | PASS |
| VI. React/Vite/Yarn 4/Tailwind; generated client not hand-edited | Token is attached in `src/lib/apiClient.js` by subclassing; `src/generated/` untouched | PASS |
| VI. Same-origin `/v1`, base address not hard-coded, CORS unchanged | Unchanged | PASS |
| VI. MSAL browser + react, auth code + PKCE, full-page redirect | `loginRedirect`, `acquireTokenSilent`; no popups | PASS |
| VI. Tenant ID, client ID, API scope supplied at container start; no client secret | `TODO_UI_*` → `/config.js` written by the entrypoint; public client only | PASS |
| VI. Session storage only for MSAL; local storage only for UI preferences | `cacheLocation` is `sessionStorage` (MSAL v5 keeps temporary request state there too) and `verifySSO` is off. The recovery marker travels in MSAL's `state` parameter, not in app storage | PASS (see flag F1) |
| VI. Silent renewal; on interaction-required or 401, send the user back through sign-in to the same view, capped at one automatic redirect per recovery, then an explicit "Sign in again" | Silent first; one automatic redirect that keeps the address; a second 401 shows "Sign in again" | PASS (2.0.1; F2 resolved) |
| VI. Unauthenticated users are required to sign in before any todo data is requested; after explicit sign-out, a signed-out screen with Sign in and no automatic redirect | First visit redirects automatically. After an explicit sign-out or a failed sign-in, the user gets a screen with a button and no todo data is requested | PASS (2.0.1; F3 resolved) |
| VI. Header shows the user's name and a sign-out button; no inactivity timeout | `AppHeader` shows the account name and Sign out next to `ThemeToggle`; no timers | PASS |
| Secrets/configuration come from the environment; no secrets committed | `.env` stays gitignored; `.env.example` holds placeholders; `compose.yaml` uses `${VAR:?}` | PASS |
| Docker: multi-stage Node build, nginx serving | Kept; adds an entrypoint script in the nginx stage | PASS |

**Gate result**: PASS. Nothing needs a Complexity Tracking entry. The points below are
interpretations or follow-ups, not violations. The user asked for them to be flagged rather
than settled silently.

### Flags for the user

- **F1 – Session storage scope.** The constitution says "MSAL's token cache MAY use session
  storage". MSAL also keeps temporary sign-in request state in session storage: the PKCE
  verifier, `state`, and `nonce`. The plan reads that as part of MSAL's cache. The app adds
  no session-storage keys of its own.
- **F2 – One automatic redirect. RESOLVED by constitution 2.0.1**, which now states the cap.
  Original note: Principle VI said that on a 401 the UI MUST send the user
  back through sign-in. The spec caps automatic redirects at one per recovery. A second 401
  shows "Sign in again", so the user still goes through sign-in, but only after a click. This
  matches the spec and prevents redirect loops. An optional PATCH amendment to the
  constitution could state the cap explicitly.
- **F3 – Screens with no redirect. RESOLVED by constitution 2.0.1**, which now says "required
  to sign in" and allows the signed-out screen. Original note: Principle VI said unauthenticated users MUST be
  redirected before any todo data is requested. After an explicit sign-out, a failed or
  cancelled sign-in, or a failed recovery, the spec requires a screen with a button instead
  of an immediate redirect. No todo data is requested in either case. The plan treats the
  constitution's goal (no data before sign-in) as met. A PATCH amendment could reword the
  rule as "required to sign in".
- **F4 – Merge gate inherited from 004.** The 004 plan says the API's token enforcement MUST
  NOT be merged to `main` until this feature is verified end to end. That makes task T-verify
  (real Entra sign-in) a release gate for both features.
- **F5 – CI change outside the UI job.** With `${TODO_UI_*:?}` in `compose.yaml`, the
  `validate` job's `docker compose up` fails unless those variables are set. The `validate`
  job's `env` block needs placeholder `TODO_UI_*` values. **The `todo-ui` CI job needs no
  change**: the production build and tests do not read runtime configuration, and the
  coverage threshold lives in `vitest.config.js`.
- **F6 – Smoke check already expects 401.** `scripts/compose-nginx-smoke.ps1` already
  expects 401 with `problem+json` and `WWW-Authenticate: Bearer` (from 004). The plan keeps
  that and adds checks that nginx serves `/` and `/config.js`. The "stack is up" signal stays
  the todo-api container health status, which comes from the Docker healthcheck on
  `/health/ready`. nginx does not proxy `/health/*`, and the plan does not add that route.
- **F7 – Reload after sign-out. RESOLVED (option A).** Sign out adds `signedOut=1` to the
  address with `history.replaceState`. At startup, that marker with no account shows the
  signed-out screen without redirecting, so constitution 2.0.1's "no automatic redirect
  after an explicit sign-out" holds across reloads with no browser storage. Sign in removes
  the marker (data-model.md §SignedOutMarker).

## Project Structure

### Documentation (this feature)

```text
specs/005-todo-ui-sign-in/
├── plan.md              # This file
├── research.md          # Phase 0 decisions
├── data-model.md        # Auth session state machine, runtime config, recovery state
├── quickstart.md        # Setup and end-to-end validation
├── contracts/
│   ├── runtime-config.md      # TODO_UI_* variables, /config.js shape, validation
│   └── auth-ui-behavior.md    # Screens, response → outcome mapping, redirect rules
├── checklists/requirements.md
└── tasks.md             # Created by /speckit-tasks
```

### Source Code (repository root)

```text
.gitattributes                       # NEW: *.sh text eol=lf (core.autocrlf=true on Windows)
.env.example                         # + TODO_UI_TENANT_ID / TODO_UI_CLIENT_ID / TODO_UI_API_SCOPE placeholders
compose.yaml                         # todo-ui gets TODO_UI_* via ${VAR:?message}
.github/workflows/ci.yaml            # validate job env only: placeholder TODO_UI_* values
scripts/compose-nginx-smoke.ps1      # keep the 401 check; add / and /config.js checks

services/todo-ui/
├── Dockerfile                       # nginx stage: COPY entrypoint script (chmod 755)
├── index.html                       # <script src="/config.js"> before the module script
├── nginx/
│   ├── default.conf                 # location = /config.js { Cache-Control: no-store }
│   └── 40-todo-ui-config.sh         # NEW: writes /usr/share/nginx/html/config.js from env
├── vite.config.js                   # dev plugin serves /config.js from TODO_UI_*; port 8080
├── vitest.config.js                 # coverage include += src/config/**, src/features/auth/**
├── package.json                     # + @azure/msal-browser, @azure/msal-react
├── src/
│   ├── main.jsx                     # thin: calls bootstrap()
│   ├── bootstrap.jsx                # NEW: read config → MSAL init → handleRedirectPromise → render
│   ├── App.jsx                      # <AuthGate><TodoListPage/></AuthGate>
│   ├── config/
│   │   └── runtimeConfig.js         # NEW: read + validate window.__TODO_UI_CONFIG__
│   ├── features/auth/
│   │   ├── msalConfig.js            # NEW: PublicClientApplication options from runtime config
│   │   ├── authSession.js           # NEW: coordinator: status store, getAccessToken, recovery
│   │   ├── useAuthSession.js        # NEW: useSyncExternalStore binding
│   │   ├── AuthGate.jsx             # NEW: picks the screen from the status
│   │   ├── AuthScreens.jsx          # NEW: Loading, ConfigError, SignedOut, SignInFailed, AccessDenied
│   │   └── returnAddress.js         # NEW: capture/restore path+search; signed-out marker helpers
│   ├── components/AppHeader.jsx     # + accountName, onSignOut (next to ThemeToggle)
│   ├── lib/apiClient.js             # AuthenticatedApiClient extends generated ApiClient
│   └── generated/                   # UNCHANGED (generated)
└── tests/
    ├── config/runtimeConfig.test.js
    ├── features/auth/authSession.test.js
    ├── features/auth/AuthGate.test.jsx
    ├── features/auth/returnAddress.test.js
    ├── bootstrap.test.jsx
    ├── components/AppHeader.test.jsx
    ├── lib/apiClient.test.js        # extended: bearer header, 401/403 mapping, concurrency
    └── App.test.jsx                 # updated for AuthGate
```

**Structure Decision**: Keep the existing single `services/todo-ui` layout. Auth code goes in
`src/features/auth/`, following the existing `features/` pattern. Runtime configuration goes
in `src/config/`. All token handling stays in `src/lib/apiClient.js` plus the auth
coordinator, so the existing todo hooks (`useTodoList`, `useSaveTodo`,
`useChangeTodoStatus`, `useDeleteTodo`) and their tests keep their current API-client
mocking.

## Design Overview

1. **Startup** (`bootstrap.jsx`):
   1. Read `window.__TODO_UI_CONFIG__`. If it is invalid, render `ConfigErrorScreen` and
      stop: no MSAL, no requests.
   2. Create a `PublicClientApplication` and run `await initialize()`, then
      `await handleRedirectPromise()`.
   3. Create the auth coordinator with the redirect result, or with the redirect error.
   4. Render `<MsalProvider>` → `<App>`.
2. **Gate**: `AuthGate` subscribes to the coordinator status.
   - `initializing` and `redirecting` → loading screen.
   - `signedOut` → Sign in button.
   - `signInFailed` → "Sign in again" button.
   - `accessDenied` → "You don't have access to this application".
   - `signedIn` → children (the todo page).

   The coordinator starts the first-visit redirect itself when no account exists and no
   redirect error occurred.
3. **Tokens per request** (`apiClient.js`): `AuthenticatedApiClient` overrides `callApi`.
   - When `authNames` includes `BearerAuth`, it awaits `session.getAccessToken()` and passes
     `Authorization: Bearer <token>` through the `headerParams` argument. The shared
     `authentications` object is never changed, so concurrent calls are safe.
   - On a 401 it calls `session.handleUnauthorized()`; on a 403, `session.handleForbidden()`.
   - Other errors pass through unchanged to the existing retry flows.
   - `createTodoApiClient()` stays synchronous, so callers do not change.
4. **Recovery**: see [contracts/auth-ui-behavior.md](./contracts/auth-ui-behavior.md) and
   the state machine in [data-model.md](./data-model.md).
5. **Sign out**: `instance.clearCache({ account })` (MSAL v5)
   clears MSAL's cache for this tab without going to Microsoft. The status becomes
   `signedOut`, which unmounts the todo page and releases its data. The address gets
   `signedOut=1`, so a reload stays on the signed-out screen; Sign in removes it.
6. **Sign-in error reporting** (FR-009): when sign-in returns an error, the coordinator stores
   the MSAL error code (`SignedInSession.errorCode`) for the Sign-in failed screen and writes
   `todo-ui sign-in failed: <code>` plus the error message to the console. Tokens are never
   shown or logged. See contracts/auth-ui-behavior.md §Sign-in error reporting.

## Phase 0 / Phase 1 Outputs

- [research.md](./research.md): R1–R12, with no remaining NEEDS CLARIFICATION.
- [data-model.md](./data-model.md)
- [contracts/runtime-config.md](./contracts/runtime-config.md)
- [contracts/auth-ui-behavior.md](./contracts/auth-ui-behavior.md)
- [quickstart.md](./quickstart.md)

## Constitution Check (post-design)

Re-checked against the Phase 1 design. The result is unchanged: **PASS**.
- No generated files are edited.
- No new storage keys are added; the recovery marker travels in the MSAL `state` parameter.
- No API or contract changes.
- No secrets are committed.

F2 and F3 are resolved by constitution 2.0.1, and F7 by the signed-out address marker. F1 and
F4–F6 remain as notes; none blocks implementation.

## Sequencing Notes for /speckit-tasks

1. Setup: dependencies, `.gitattributes`, `.env.example`, compose variables, CI `validate`
   env (F5).
2. Runtime config: entrypoint script, `/config.js`, Vite dev plugin, `runtimeConfig.js`, and
   the configuration error screen.
3. Core sign-in (US1): MSAL config, bootstrap, coordinator, AuthGate, return address, and
   the token-attaching `apiClient.js`.
4. **T-verify (early)**: once US1 builds, sign in against the real Entra registration (the
   `todo-ui` SPA registration requesting the `todo-api` `access_as_user` scope). Check that
   `/v1/todos` returns 200 through nginx and that local storage holds only `todo-ui-theme`.
   This is a release gate (F4).
5. US2: recovery coordinator (single redirect, second-401 error screen, concurrency),
   403 access denied, and network/server pass-through.
6. US3: header account name, Sign out, signed-out screen.
7. Polish:
   - smoke script additions (F6);
   - coverage include list;
   - quickstart run-through, including every acceptance scenario that tests can't fully
     cover (browser close, new tab, Microsoft SSO after sign-out).

## Complexity Tracking

No constitution violations need justifying.
