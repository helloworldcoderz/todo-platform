# Research: Sign-in for the Todo Web Application

Feature: `005-todo-ui-sign-in` · Date: 2026-12-19

Every Technical Context item is resolved below. No NEEDS CLARIFICATION remains.

## R1. MSAL libraries and versions

- **Decision**: Use `@azure/msal-browser` and `@azure/msal-react`, choosing the newest major
  versions whose `@azure/msal-react` peer range includes React 19. Add them with
  `corepack yarn add` so `yarn.lock` pins the exact versions. Before adding, check the peer
  range with `yarn npm info @azure/msal-react peerDependencies`.
- **Rationale**: The constitution requires both libraries. msal-react supplies
  `MsalProvider`, which wraps the app and gives MSAL's React context. The header and the gate
  read the account from the app's own auth coordinator (`useAuthSession`), not from
  `useMsal`/`useAccount`. Pinning
  through the lockfile keeps CI's `--immutable` install reproducible.
- **Alternatives considered**: Use `msal-browser` only with a hand-rolled context. Rejected:
  the constitution requires msal-react.

## R2. Flow, authority, and redirect URIs

- **Decision**: Use the authorization code flow with PKCE, which MSAL.js 2+ always uses for
  SPAs. Sign in with a full-page `loginRedirect` and no popups.
  - `authority`: `https://login.microsoftonline.com/<TODO_UI_TENANT_ID>`.
  - `redirectUri` and `postLogoutRedirectUri`: `window.location.origin + "/"`. In both
    supported setups (the Compose container and the Vite dev server on port 8080) this is
    `http://localhost:8080/`, which matches the Azure SPA registration.
  - `handleRedirectPromise({ navigateToLoginRequestUrl: false })`, because the app restores the
    address itself (R6). In MSAL v5 this is a call option, not configuration.
- **Rationale**: The redirect follows the page's own address instead of hard-coding a host,
  in the same spirit as the "no hard-coded API base" rule, and it still equals the registered
  URI. A tenant-specific authority stops personal accounts and accounts from other tenants
  at Microsoft.
- **Alternatives considered**:
  - `TODO_UI_REDIRECT_URI` as a fourth variable. Rejected: an extra knob with no supported
    use.
  - The `organizations` or `common` authority. Rejected: the spec requires a single tenant.

## R3. Cache location and storage

- **Decision**: `cache.cacheLocation = "sessionStorage"` and
  `auth.verifySSO = false`. MSAL v5 has no `temporaryCacheLocation` option and always keeps
  temporary request state in session storage; `verifySSO` is the only v5 feature that writes
  local storage, and it stays off.
  The app itself writes nothing to browser storage. Local storage keeps only
  `todo-ui-theme`.
- **Rationale**: Meets FR-015 and Principle VI. Each tab has its own session storage, which
  gives the per-tab sessions from clarification 3. Closing the browser clears it (FR-007).
- **Alternatives considered**: `memoryStorage`. Rejected: the redirect flow needs request
  state to survive the full-page round trip, and every reload would force a new sign-in.

## R4. Runtime configuration injection (container)

- **Decision**:
  - The official nginx image runs every executable `*.sh` in `/docker-entrypoint.d/` before
    nginx starts. Add `services/todo-ui/nginx/40-todo-ui-config.sh`, copied with
    `COPY --chmod=755` to `/docker-entrypoint.d/`.
  - The script reads `TODO_UI_TENANT_ID`, `TODO_UI_CLIENT_ID`, and `TODO_UI_API_SCOPE`. It
    writes `/usr/share/nginx/html/config.js` containing
    `window.__TODO_UI_CONFIG__ = {"tenantId":"…","clientId":"…","apiScope":"…"};`.
  - Each value is copied only if it matches a safe character set (`[A-Za-z0-9._:/-]`).
    Otherwise it is written as an empty string. The UI then shows the configuration error
    screen, and nothing unescaped is ever put into JavaScript.
  - The script logs which variables are missing or rejected, by name only.
  - nginx serves `location = /config.js` with `Cache-Control: no-store`.
  - `index.html` loads `<script src="/config.js"></script>` before the module script. Vite
    leaves a non-module script alone during the build.
- **Rationale**: The same image works with any tenant or registration. Nothing is baked in
  at build time. No extra runtime packages are needed (alpine has no `jq`), and it fits the
  base image's documented extension point.
- **Alternatives considered**:
  - `envsubst` over an HTML template. Rejected: needs escaping, and it rewrites the built
    asset.
  - `VITE_*` build-time variables. Rejected: the spec forbids baking values in.
  - Fetching `/config.json` before rendering. Workable, but it adds an async failure path; a
    script tag is simpler.

## R5. Runtime configuration in Vite dev mode

- **Decision**:
  - `vite.config.js` adds a dev-only plugin whose `configureServer` middleware answers
    `GET /config.js` with the same `window.__TODO_UI_CONFIG__ = …` body.
  - The values come from `loadEnv(mode, <repo root>, "TODO_UI_")`, so the repo-root `.env`
    used by Compose also feeds dev mode, and shell environment variables override it.
  - `envPrefix` stays `VITE_`, so `TODO_UI_*` values are not compiled into
    `import.meta.env`.
  - The dev server sets `server.port = 8080` and `strictPort: true`, so the registered
    redirect URI works. Stop the Compose `todo-ui` service first, because the port is shared.
- **Rationale**: Dev and container use the same variable names, file shape, and validation.
- **Alternatives considered**:
  - A committed `public/config.js`. Rejected: it risks committing real IDs.
  - Registering `http://localhost:5173` as a second redirect URI. Rejected: the spec fixes
    the registration to 8080.

## R6. Preserving the address across redirects

- **Decision**: Before every `loginRedirect`, capture `pathname + search + hash`. Pass it in
  MSAL's `state` parameter as JSON: `{ "returnTo": "/?page=2&…", "reason": "initial" | "recovery" | "user" }`.
  - After `handleRedirectPromise()` returns, parse `result.state`.
  - Accept `returnTo` only if it starts with a single `/` (not `//`) and has no scheme.
    Otherwise use `/`.
  - Restore it with `history.replaceState` before the first render, so `useListViewState`
    reads the restored query string.
- **Rationale**: Satisfies FR-005 and SC-002. Using `state` instead of MSAL's
  `navigateToLoginRequestUrl` avoids a second full page load and doesn't depend on
  deprecated options across MSAL majors. The checks prevent an open redirect.
- **Alternatives considered**: An app-owned session-storage key. Rejected: the constitution
  only allows MSAL's cache there.

## R7. Attaching a fresh token without editing generated code

- **Decision**: In `src/lib/apiClient.js`, define
  `class AuthenticatedApiClient extends ApiClient`, overriding `callApi(path, method, pathParams, queryParams, headerParams, formParams, body, authNames, ...rest)`.
  1. If `authNames` includes `BearerAuth`, run
     `const token = await session.getAccessToken()`.
  2. Call `super.callApi(..., { ...headerParams, Authorization: \`Bearer ${token}\` }, ...)`.
  3. Catch errors:
     - `status === 401` → `return session.handleUnauthorized()`. This either starts the
       single redirect and returns a promise that never settles, or moves to
       `signInFailed` and throws.
     - `status === 403` → `session.handleForbidden()` and rethrow.
     - Anything else → rethrow unchanged.
  4. On success, call `session.markRequestSucceeded()`, which ends the recovery window.

  `createTodoApiClient()` stays synchronous and returns
  `new DefaultApi(new AuthenticatedApiClient(""))`.
- **Rationale**:
  - The generated `applyAuthToRequest` only accepts a synchronous token or token function,
    and superagent plugins are synchronous too. Overriding the async `callApi` is the one
    place where awaiting a token per request fits.
  - Passing the header as an argument, instead of changing `authentications.BearerAuth`,
    keeps concurrent calls independent.
  - Existing hooks and their mocks don't change.
  - The Vite transform that strips `http://localhost` from the generated `ApiClient.js` is
    unaffected.
- **Alternatives considered**:
  - Make `createTodoApiClient` async and set `accessToken`. Rejected: touches every hook,
    and two calls through one client could race.
  - A global superagent/fetch interceptor. Rejected: hidden coupling, and it can't await.

## R8. Silent renewal and interaction-required

- **Decision**: `getAccessToken()` calls
  `acquireTokenSilent({ scopes: [apiScope], account })`. MSAL returns a cached token or
  renews it with the refresh token or a hidden iframe.
  - `InteractionRequiredAuthError` → `startRecovery()`. This is the same single-redirect
    path as a 401.
  - Any other MSAL error (for example a network failure) is thrown to the caller, so the
    existing "Could not retrieve todos / Retry" flow handles it and the user stays signed in
    (FR-011).
- **Rationale**: Matches FR-007, FR-008, and FR-011. MSAL refreshes about 5 minutes before
  expiry, and no app timer is needed, so there is no inactivity timeout.
- **Alternatives considered**: Proactive refresh on a timer. Rejected: unnecessary, and it
  would look like an inactivity policy.

## R9. Single-redirect coordinator and concurrency

- **Decision**: The module-level coordinator (`authSession.js`) holds:
  - `redirectInFlight` (boolean): the first caller to `startRecovery()` sets it and calls
    `loginRedirect({ scopes, state: {returnTo, reason: "recovery"} })`. Callers while it is
    set get the same pending promise.
  - `returnedFromSignIn`: set when `handleRedirectPromise()` returned a result for this page
    load. Cleared by the first successful protected request.

  A 401 or interaction-required while `returnedFromSignIn` is still set means status
  `signInFailed` (reason `recoveryFailed`), with no redirect. Promises for requests that
  triggered the redirect never settle, so no error flashes before the page navigates away.
- **Rationale**: Implements clarification 1 and the "several requests failing at once"
  rule. Covers both the first sign-in and recovery: right after any return from Microsoft, a
  401 means a configuration or permission mismatch that another redirect cannot fix.
- **Alternatives considered**: A counter kept in session storage. Rejected: the constitution
  limits storage, and MSAL `state` already carries the context across the redirect.

## R10. Account outside the tenant, 403, and sign-in failures

- **Decision**:
  - The tenant authority makes Microsoft reject other-tenant and personal accounts. The
    resulting `handleRedirectPromise` error → `signInFailed`.
  - As a second check, if `account.tenantId !== config.tenantId`, the status becomes
    `accessDenied` with no token request.
  - An API 403 → `accessDenied` ("You don't have access to this application"). No retry and
    no redirect; the todo page unmounts.
  - User cancellation (`user_cancelled`, or `access_denied` from Entra) and any other
    redirect error → `signInFailed` with a "Sign in again" button. That button calls
    `loginRedirect` with reason `user`.
- **Rationale**: Matches US1 scenario 4, US2 scenarios 3 and 5, FR-009, and FR-010. A central
  screen means the four todo hooks don't each need 403 handling.
- **Alternatives considered**: Show the 403 inline in the list error area. Rejected: the
  spec says no retry, and the existing area has a Retry button.

## R11. Sign out

- **Decision**: `instance.clearCache({ account })`. In MSAL v5, `onRedirectNavigate` is only a
  global auth option, so the per-call local logout is not available; `clearCache` removes this
  tab's cached account and tokens without any navigation.
  Nothing navigates to the Microsoft logout endpoint, so the Microsoft session stays
  (clarification 2). Then the status becomes
  `signedOut`, the todo page unmounts, and the in-memory list and dialog state are released.
  The Sign in button calls `loginRedirect` with reason `user`.
  Sign out also adds `signedOut=1` to the address with `history.replaceState`. At startup,
  that marker with no account means the signed-out screen, with no redirect. Sign in removes
  the marker (data-model.md §SignedOutMarker).
- **Rationale**: Matches FR-013, SC-005, US3, and constitution VI (2.0.1): no automatic
  redirect after an explicit sign-out, even after a reload. The address marker needs no
  browser storage, so the storage rule still holds.
- **Alternatives considered**:
  - A full `logoutRedirect` to Microsoft. Rejected by clarification 2.
  - Keeping the signed-out flag only in memory. Rejected: a reload would redirect, which breaks
    constitution 2.0.1.
  - A session-storage flag. Rejected: the constitution limits browser storage to UI
    preferences and MSAL's cache.

## R12. Tests, coverage, smoke, and CI

- **Decision**:
  - **Unit tests**: inject a fake MSAL instance (`initialize`, `handleRedirectPromise`,
    `getAllAccounts`, `getActiveAccount`, `setActiveAccount`, `acquireTokenSilent`,
    `loginRedirect`, `clearCache`, `addEventCallback`) into `createAuthSession`.
  - **Component tests**: `vi.mock("@azure/msal-react")` to give a stub `MsalProvider`
    (pass-through) and `useMsal`/`useAccount`.
  - **Coverage**: add `src/config/**/*.js`, `src/features/auth/**/*.{js,jsx}`, and
    `src/bootstrap.jsx` to the coverage include list. Thresholds stay at 70%.
  - **Scenario map**: every acceptance scenario in spec.md maps to at least one test (see
    quickstart §4). Scenarios that depend on real browser behaviour (closing the browser, a
    new tab, Microsoft SSO after sign-out) also get a manual check.
  - **Smoke script**: keep the 401 check. Add `GET /` → 200 `text/html`, and
    `GET /config.js` → 200 with body containing `window.__TODO_UI_CONFIG__` and
    `Cache-Control: no-store`. "Stack is up" stays the todo-api health status from the
    Docker healthcheck on `/health/ready`, which the CI job already waits for.
  - **CI**: the `validate` job gets placeholder `TODO_UI_*` env values, using
    `vars.TODO_UI_* ||` defaults like the existing API variables. The `todo-ui` job needs no
    change.
- **Rationale**: Meets the constitution's quality gates without a live Azure dependency in
  CI.
- **Alternatives considered**: Playwright end-to-end tests. Rejected: not required by the
  constitution, and they would need a real tenant.
