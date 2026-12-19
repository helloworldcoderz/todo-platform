---

description: "Task list for Sign-in for the Todo Web Application"
---

# Tasks: Sign-in for the Todo Web Application

**Input**: Design documents from `specs/005-todo-ui-sign-in/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/runtime-config.md, contracts/auth-ui-behavior.md, quickstart.md

**Tests**: Requested (plan input: "Vitest with MSAL mocked, covering every acceptance scenario in spec.md; coverage ≥70%"). Test tasks precede implementation in each story and should fail before the implementation lands.

**Organization**: Grouped by user story. All UI paths are relative to `services/todo-ui/` unless they start with a repo-root file (`compose.yaml`, `.env.example`, `.gitattributes`, `.github/`, `scripts/`).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1, US2, US3 from spec.md

## Ground rules for every task

- Never edit `services/todo-ui/src/generated/**` (constitution VI). Never change `contracts/openapi.yaml` or `services/todo-api/**`.
- No real tenant/client IDs in any committed file; placeholders only (all-zero GUID).
- The app writes nothing to `localStorage` except the existing `todo-ui-theme`, and nothing of its own to `sessionStorage` (research R3, R6).
- Never log tokens; MSAL logger PII off.
- MSAL is mocked in all tests: inject a fake instance into `createAuthSession` (research R12) and `vi.mock("@azure/msal-react")` in component tests.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependencies, repo plumbing, and environment wiring

- [X] T001 Add `@azure/msal-browser` and `@azure/msal-react` with `corepack yarn add` (choose the newest majors whose `@azure/msal-react` peer range includes React 19; check with `corepack yarn npm info @azure/msal-react peerDependencies`) so `services/todo-ui/package.json` and `services/todo-ui/yarn.lock` are updated (research R1)
- [X] T002 [P] Create `.gitattributes` at repo root with `*.sh text eol=lf` so the nginx entrypoint script keeps LF endings under `core.autocrlf=true`
- [X] T003 [P] Append `TODO_UI_TENANT_ID=00000000-0000-0000-0000-000000000000`, `TODO_UI_CLIENT_ID=00000000-0000-0000-0000-000000000000`, `TODO_UI_API_SCOPE=api://00000000-0000-0000-0000-000000000000/access_as_user` with a one-line comment per variable to `.env.example` (contracts/runtime-config.md §Environment variables)
- [X] T004 [P] Add an `environment:` block to the `todo-ui` service in `compose.yaml` passing `TODO_UI_TENANT_ID`, `TODO_UI_CLIENT_ID`, `TODO_UI_API_SCOPE` via `${VAR:?VAR is required}` exactly as in contracts/runtime-config.md
- [X] T005 [P] Add placeholder `TODO_UI_TENANT_ID`, `TODO_UI_CLIENT_ID`, `TODO_UI_API_SCOPE` to the `validate` job `env:` in `.github/workflows/ci.yaml` using the existing `${{ vars.X || '<placeholder>' }}` pattern (plan flag F5); leave the `todo-ui` job unchanged
- [X] T006 [P] Extend `coverage.include` in `services/todo-ui/vitest.config.js` with `src/config/**/*.js`, `src/features/auth/**/*.js`, `src/features/auth/**/*.jsx`, `src/bootstrap.jsx`; keep the 70% thresholds

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Runtime configuration delivery and the auth coordinator skeleton that every story builds on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Tests

- [X] T007 [P] Write `services/todo-ui/tests/config/runtimeConfig.test.js`: valid config → `{ ok: true, config }`; missing `window.__TODO_UI_CONFIG__`; each of data-model.md `RuntimeConfig.tenantId`, `RuntimeConfig.clientId` empty / malformed / all-zero GUID; data-model.md `RuntimeConfig.apiScope` empty / containing whitespace / missing scope segment; problems name the variable (`TODO_UI_…`) and never include the value
- [X] T008 [P] Write `services/todo-ui/tests/features/auth/msalConfig.test.js`: options built from a valid config have `auth.authority` = `https://login.microsoftonline.com/<tenantId>`, `redirectUri` and `postLogoutRedirectUri` = `window.location.origin + "/"`, `auth.verifySSO` = false, `cache.cacheLocation` = `"sessionStorage"`, logger PII disabled (MSAL v5: `navigateToLoginRequestUrl: false` is passed to `handleRedirectPromise` in bootstrap, see T029) (covers US2-7, US2-8, FR-015 storage config)

### Implementation

- [X] T009 [P] Implement `readRuntimeConfig(source = window.__TODO_UI_CONFIG__)` in `services/todo-ui/src/config/runtimeConfig.js` validating data-model.md `RuntimeConfig.tenantId`, `RuntimeConfig.clientId`, `RuntimeConfig.apiScope` per contracts/runtime-config.md §Browser-side validation; returns `{ ok, config }` or `{ ok: false, problems }`
- [X] T010 [P] Implement `buildMsalOptions(config)` in `services/todo-ui/src/features/auth/msalConfig.js` per data-model.md §RuntimeConfig "Derived MSAL options" (no other MSAL options; no popup settings)
- [X] T011 [P] Create `services/todo-ui/nginx/40-todo-ui-config.sh` (POSIX `sh`, LF endings): for each of `TODO_UI_TENANT_ID`, `TODO_UI_CLIENT_ID`, `TODO_UI_API_SCOPE` copy the value only if it matches `^[A-Za-z0-9._:/-]+$`, otherwise use `""` and log the variable name (never the value) to stderr; write `/usr/share/nginx/html/config.js` in the exact shape from contracts/runtime-config.md §Generated file; always exit 0 (research R4)
- [X] T012 Update `services/todo-ui/Dockerfile` nginx stage: `COPY --chmod=755 nginx/40-todo-ui-config.sh /docker-entrypoint.d/40-todo-ui-config.sh` (depends on T011)
- [X] T013 [P] Add `location = /config.js { add_header Cache-Control "no-store"; try_files $uri =404; }` to `services/todo-ui/nginx/default.conf`, keeping the existing `/v1/` proxy and SPA fallback
- [X] T014 [P] Add `<script src="/config.js"></script>` to `services/todo-ui/index.html` before the `type="module"` script (after the theme script)
- [X] T015 [P] Update `services/todo-ui/vite.config.js`: add a dev-only plugin (`apply: "serve"`) whose `configureServer` middleware answers `GET /config.js` with `Content-Type: application/javascript`, `Cache-Control: no-store`, and the same body shape as the entrypoint, applying the same `^[A-Za-z0-9._:/-]+$` filter (non-matching values become `""`) and serializing the object with `JSON.stringify`, using `loadEnv(mode, <repo root>, "TODO_UI_")`; set `server.port: 8080`, `strictPort: true`; keep the existing `/v1` proxy and generated-client transform; do not change `envPrefix` (research R5)
- [X] T016 Create the coordinator skeleton `createAuthSession({ msal, config })` in `services/todo-ui/src/features/auth/authSession.js`: in-memory store holding data-model.md `SignedInSession.status` (enum values exactly as the Status table), `SignedInSession.account`, `SignedInSession.failureReason`, plus private `SignedInSession.returnedFromSignIn` and `SignedInSession.redirectInFlight`; expose `subscribe`, `getSnapshot` (returns a stable `{ status, account, failureReason }` object), and a `setStatus` helper; no browser storage
- [X] T017 Create `services/todo-ui/src/features/auth/useAuthSession.js`: `AuthSessionContext` (default `null`), `AuthSessionProvider`, and `useAuthSession()` returning `{ session, snapshot }` via `useSyncExternalStore`, or `null` outside a provider (so existing TodoListPage tests keep working) (depends on T016)

**Checkpoint**: `yarn test` passes T007–T008; `docker compose up --build` serves `/config.js`

---

## Phase 3: User Story 1 - Sign in before using todos (Priority: P1) 🎯 MVP

**Goal**: Signed-out visitors are redirected to Microsoft before any todo request; after sign-in they return to the exact address and their todos load with a Bearer token; wrong-tenant accounts and bad configuration are blocked.

**Independent Test**: Open `http://localhost:8080/?page=2&search=a&status=done&sort=title&order=asc` signed out → no `/v1` request before redirect; after sign-in the same query string is restored and `/v1/todos` returns 200 with `Authorization: Bearer …` (quickstart §4 rows US1-1…US1-5, US2-1).

### Tests for User Story 1

- [X] T018 [P] [US1] Write `services/todo-ui/tests/features/auth/returnAddress.test.js`: `captureReturnAddress()` returns `pathname+search+hash`; `encodeRedirectState`/`decodeRedirectState` round-trip data-model.md `SignInRedirectState.returnTo` and `SignInRedirectState.reason`; unsafe `returnTo` (`//evil`, `https://x`, `javascript:`, empty, non-string, malformed JSON) → `/`; `restoreReturnAddress` calls `history.replaceState` with the safe value; `captureReturnAddress()` drops the data-model.md `SignedOutMarker.signedOut` parameter and keeps all other query parameters; `hasSignedOutMarker()` is true only for `signedOut=1`; `setSignedOutMarker()` / `clearSignedOutMarker()` add or remove it with `history.replaceState`, keeping path, other parameters, and hash
- [X] T019 [P] [US1] Write initial-sign-in cases in `services/todo-ui/tests/features/auth/authSession.test.js` with a fake MSAL: (US1-2) no account and no redirect error → status `redirecting` and `loginRedirect` called once with `scopes: [apiScope]` and state reason `initial` carrying the current address; (US1-3) redirect result present → `setActiveAccount`, status `signedIn`, `returnedFromSignIn` true; (US1-4) redirect error (`user_cancelled`, `access_denied`, other) → `signInFailed` with `failureReason` `cancelled`/`failed` and no `loginRedirect`; account `tenantId` ≠ config → `accessDenied` and `acquireTokenSilent` never called; existing cached account → `signedIn` without redirect; `getAccessToken()` calls `acquireTokenSilent({ scopes: [apiScope], account })` and returns `accessToken`
- [X] T020 [P] [US1] Extend `services/todo-ui/tests/lib/apiClient.test.js`: with a stub session, every todo operation (`v1TodosGet`, `v1TodosPost`, `v1TodosTodoIdGet`, `v1TodosTodoIdPatch`, `v1TodosTodoIdDelete`) sends `Authorization: Bearer <token>` and calls `getAccessToken` once per request (fresh token per call; mock superagent or intercept `super.callApi`); `healthLiveGet`/`healthReadyGet` send no header and never call `getAccessToken`; two concurrent calls with different tokens do not cross headers; `createTodoApiClient()` stays synchronous
- [X] T021 [P] [US1] Write `services/todo-ui/tests/features/auth/AuthGate.test.jsx`: `initializing` and `redirecting` render a `role="status"` loading message and do not render children (assert a children spy/API mock is never called — US1-1); `signedIn` renders children; `signInFailed` renders `role="alert"` with a "Sign in again" button that calls `session.signIn("user")`; `accessDenied` renders "You don't have access to this application" with no buttons
- [X] T022 [P] [US1] Write `services/todo-ui/tests/bootstrap.test.jsx`: invalid/missing config renders "Sign-in is not configured" listing variable names and never constructs `PublicClientApplication` (mock `@azure/msal-browser`) (US1-5); with valid config a `role="status"` loading screen is rendered before `initialize()`/`handleRedirectPromise()` resolve (FR-002, US1-1); valid config calls `initialize()` then `handleRedirectPromise()`, restores `state.returnTo` via `history.replaceState` before rendering, and renders `<App>` inside the (mocked) `MsalProvider`

### Implementation for User Story 1

- [X] T023 [P] [US1] Implement `services/todo-ui/src/features/auth/returnAddress.js` (`captureReturnAddress`, `encodeRedirectState`, `decodeRedirectState`, `restoreReturnAddress`, `hasSignedOutMarker`, `setSignedOutMarker`, `clearSignedOutMarker`) validating data-model.md `SignInRedirectState.returnTo` and `SignInRedirectState.reason`, and handling data-model.md `SignedOutMarker.signedOut` (only the value `1` counts; it is never included in `returnTo`) (research R6, R11)
- [X] T024 [US1] Extend `services/todo-ui/src/features/auth/authSession.js` with `start(redirectOutcome)` (handles `{ result }` / `{ error }` / none per data-model.md §Transitions rows from `initializing`, including the tenant check against data-model.md `RuntimeConfig.tenantId`), `signIn(reason)` (sets `redirecting`, calls `msal.loginRedirect({ scopes: [config.apiScope], state: encodeRedirectState(...) })`), and `getAccessToken()` via `acquireTokenSilent`; map MSAL error codes to data-model.md `SignedInSession.failureReason`: `user_cancelled` and `access_denied` → `cancelled`, any other redirect error → `failed` (depends on T016, T023)
- [X] T025 [P] [US1] Implement `services/todo-ui/src/features/auth/AuthScreens.jsx` with `LoadingScreen` (message prop), `ConfigErrorScreen` (problems list), `SignInFailedScreen` (wording per data-model.md `SignedInSession.failureReason`, "Sign in again" button), and `AccessDeniedScreen`; each renders the existing `AppHeader` with theme toggle (via `useTheme`) and follows the roles/text in contracts/auth-ui-behavior.md §Screens; semantic HTML, native buttons, Tailwind classes matching existing light/dark styles
- [X] T026 [US1] Rewrite `services/todo-ui/src/lib/apiClient.js`: `createTodoApiClient()` returns `new DefaultApi(new AuthenticatedApiClient(""))`; `AuthenticatedApiClient extends ApiClient` overrides `callApi(path, httpMethod, pathParams, queryParams, headerParams, formParams, bodyParam, authNames, ...rest)` to `await session.getAccessToken()` when `authNames` includes `BearerAuth` and pass `{ ...headerParams, Authorization: \`Bearer ${token}\` }`; the session comes from a module-level `setAuthSession(session)` / `getAuthSession()` registry set by bootstrap; never mutate `this.authentications` (research R7) (depends on T024)
- [X] T027 [US1] Implement `services/todo-ui/src/features/auth/AuthGate.jsx` mapping each data-model.md `SignedInSession.status` value to its screen per data-model.md §Status values; renders `children` only for `signedIn`; wraps content in `AuthSessionProvider` (depends on T017, T025)
- [X] T028 [US1] Update `services/todo-ui/src/App.jsx` to `export default function App({ session })` rendering `<AuthGate session={session}><TodoListPage /></AuthGate>` (`AuthGate` takes the coordinator as its `session` prop and feeds `AuthSessionProvider`), and update `services/todo-ui/tests/App.test.jsx` to render `<App session={stubSession} />` with a stub session in `signedIn` state (and mock the API client as existing tests do) (depends on T027)
- [X] T029 [US1] Create `services/todo-ui/src/bootstrap.jsx` exporting `bootstrap(rootElement)`: create the React root and immediately render `LoadingScreen` ("Checking sign-in…") so the page is never blank while MSAL starts or a redirect returns (spec FR-002); `readRuntimeConfig()` → on failure render `ConfigErrorScreen` into the same root and return; else `new PublicClientApplication(buildMsalOptions(config))`, `await initialize()`, `await handleRedirectPromise({ navigateToLoginRequestUrl: false })` (catch → `{ error }`), `restoreReturnAddress` from `decodeRedirectState(result.state)`, `createAuthSession`, `setAuthSession`, `session.start(outcome)`, render `<StrictMode><MsalProvider instance={msal}><App session={session} /></MsalProvider></StrictMode>` into the same root, replacing the loading screen (`App` passes `session` to `AuthGate` as defined in T028) (depends on T009, T010, T024, T026, T028)
- [X] T030 [US1] Reduce `services/todo-ui/src/main.jsx` to importing `./styles.css` and calling `bootstrap(document.getElementById("root"))` (depends on T029)
- [X] T031 [US1] Run `corepack yarn lint`, `corepack yarn format:check`, `corepack yarn test:coverage`, `corepack yarn build` in `services/todo-ui/` and fix failures; confirm `yarn build` succeeds with no `TODO_UI_*` set

### Early real-Entra verification (release gate, plan flag F4)

- [X] T032 [US1] Verify sign-in against the real Entra registration (todo-ui SPA registration, todo-api `access_as_user` scope) following `specs/005-todo-ui-sign-in/quickstart.md` §5 with real values only in the gitignored repo-root `.env`: `docker compose up --build -d`, sign in at `http://localhost:8080`, confirm `/v1/todos` 200 with Bearer header, address restored, Local Storage contains only `todo-ui-theme`, token claims `ver`=2.0 / `scp` contains `access_as_user` / `tid` matches / `aud` matches `TODO_API_AUDIENCE`; record the result (no IDs, no tokens) in `specs/005-todo-ui-sign-in/quickstart.md` under a new "Verification log" line, and stop to fix configuration before continuing if it fails

**Checkpoint**: MVP — signed-out users are redirected, signed-in users see their todos with Bearer tokens, misconfiguration and wrong tenant are blocked

---

## Phase 4: User Story 2 - Keep access current and handle interruptions (Priority: P1)

**Goal**: Silent renewal; one automatic sign-in redirect per recovery on interaction-required or 401 (shared across concurrent requests) that preserves the address; a second 401 after returning shows "Sign in again"; 403 shows the access message without retry; network/server errors keep the existing Retry flow.

**Independent Test**: quickstart §4 rows US2-2 … US2-6 and "several requests failing at once" pass in Vitest; manually, removing MSAL session-storage keys triggers exactly one redirect back to the same view, and a wrong `TODO_API_AUDIENCE` produces one redirect then the error screen.

### Tests for User Story 2

- [X] T033 [P] [US2] Add recovery cases to `services/todo-ui/tests/features/auth/authSession.test.js`: `handleUnauthorized()` with `returnedFromSignIn` false → status `redirecting`, `loginRedirect` once with reason `recovery` and current address, returned promise stays pending; three concurrent `handleUnauthorized()` calls → `loginRedirect` called once (data-model.md `SignedInSession.redirectInFlight`); `returnedFromSignIn` true → `signInFailed` with `failureReason` `recoveryFailed`, `loginRedirect` not called, promise rejects; `markRequestSucceeded()` clears `returnedFromSignIn` so a later 401 redirects again; `getAccessToken()` with `InteractionRequiredAuthError` follows the same paths; other MSAL errors are rethrown and status stays `signedIn`; `handleForbidden()` → `accessDenied` and never redirects
- [X] T034 [P] [US2] Add error-mapping cases to `services/todo-ui/tests/lib/apiClient.test.js`: 401 → `session.handleUnauthorized()` called and the call promise does not settle while redirecting; three parallel 401 calls → one `loginRedirect`; 401 after return → call rejects and status `signInFailed`; 403 → `session.handleForbidden()` and rejects; 500 and network error → rejected with the original error, no session method called; success → `markRequestSucceeded()` called
- [X] T035 [P] [US2] Add to `services/todo-ui/tests/features/auth/AuthGate.test.jsx`: `signInFailed` wording for each data-model.md `SignedInSession.failureReason` value (`cancelled`, `failed`, `recoveryFailed`); `accessDenied` screen has no Retry button and unmounts children that were previously rendered in `signedIn` (US2-5)
- [X] T036 [P] [US2] Add to `services/todo-ui/tests/features/todos/TodoListPage.test.jsx` a case confirming a rejected list request with a 500-style error still shows "Could not retrieve todos" and Retry reloads (US2-6 regression guard; mock the API client as the file already does)

### Implementation for User Story 2

- [X] T037 [US2] Extend `services/todo-ui/src/features/auth/authSession.js` with `handleUnauthorized()`, `handleForbidden()`, `markRequestSucceeded()`, and interaction-required handling inside `getAccessToken()` implementing the `signedIn` rows of data-model.md §Transitions, using data-model.md `SignedInSession.returnedFromSignIn` and `SignedInSession.redirectInFlight` (pending promise shared by concurrent callers; never-settling promise while redirecting) (research R8, R9) (depends on T024)
- [X] T038 [US2] Extend `AuthenticatedApiClient.callApi` in `services/todo-ui/src/lib/apiClient.js`: on error read `error.status` (superagent) — 401 → `return session.handleUnauthorized()`; 403 → `session.handleForbidden()` then rethrow; anything else rethrow unchanged; on success call `session.markRequestSucceeded()` (contracts/auth-ui-behavior.md §Response and error → outcome) (depends on T026, T037)
- [X] T039 [US2] Update `SignInFailedScreen` in `services/todo-ui/src/features/auth/AuthScreens.jsx` with the `recoveryFailed` wording "Your session could not be renewed." (depends on T025)
- [X] T052 [US2] Report sign-in errors per spec FR-009 and contracts/auth-ui-behavior.md §Sign-in error reporting: in `services/todo-ui/src/features/auth/authSession.js` add `errorCodeFor(error)` and set data-model.md `SignedInSession.errorCode` (with `signInFailed` only; cleared when a redirect starts) from redirect errors and failed `loginRedirect` calls, and write one `console.warn("todo-ui sign-in failed: <code>", <error message>)` that never includes a token; pass `errorCode` through `services/todo-ui/src/features/auth/AuthGate.jsx` to `SignInFailedScreen` in `services/todo-ui/src/features/auth/AuthScreens.jsx`, which shows "Error code: `<code>`" when present; cover it in `services/todo-ui/tests/features/auth/authSession.test.js` (code in the snapshot, console message, `unknown_error` fallback) and `services/todo-ui/tests/features/auth/AuthGate.test.jsx` (code shown on screen) (depends on T037, T039)

**Checkpoint**: US1 + US2 work; no redirect loop is possible; 403 and network/server outcomes are distinct

---

## Phase 5: User Story 3 - See account status and sign out (Priority: P2)

**Goal**: Header shows the user's name and Sign out next to the theme toggle; Sign out clears the local session and todo data and shows a signed-out screen with Sign in (no immediate redirect; Microsoft session kept).

**Independent Test**: quickstart §4 rows US3-1 … US3-3: after Sign out no todos are on screen, MSAL session-storage keys are gone, the address has `signedOut=1`, and the signed-out screen stays, even after a reload, until Sign in is chosen.

### Tests for User Story 3

- [X] T040 [P] [US3] Write `services/todo-ui/tests/components/AppHeader.test.jsx`: with `accountName` and `onSignOut` renders the name and a "Sign out" button next to the theme toggle and clicking calls `onSignOut`; without them renders only title and theme toggle (existing behaviour)
- [X] T041 [P] [US3] Add sign-out cases to `services/todo-ui/tests/features/auth/authSession.test.js`: `signOut()` calls `clearCache({ account })` with the active account and never calls `logoutRedirect`, sets status `signedOut`, clears data-model.md `SignedInSession.account`, and never calls `loginRedirect`; `signIn("user")` from `signedOut` calls `loginRedirect` with reason `user`; `signOut()` calls `setSignedOutMarker()`; `start()` with the marker present, no account and no redirect result → status `signedOut` and `loginRedirect` not called (the reload case); `start()` with the marker and an account or redirect result → `signedIn` and the marker is cleared; `signIn("user")` clears the marker and its `returnTo` has no `signedOut` parameter
- [X] T042 [P] [US3] Add to `services/todo-ui/tests/features/auth/AuthGate.test.jsx`: transition `signedIn` → `signedOut` unmounts children (todo data gone) and shows "You are signed out." with a Sign in button that calls `session.signIn("user")`; header in signed-in state shows the account name (falls back to `username`)

### Implementation for User Story 3

- [X] T043 [US3] Add `signOut()` to `services/todo-ui/src/features/auth/authSession.js` per research R11 and data-model.md §Transitions (`signedIn → signedOut` with the marker added, `signedOut → redirecting` with the marker removed). Extend `start()` so that the data-model.md `SignedOutMarker.signedOut` parameter with no account and no redirect result gives `signedOut` without a redirect, and an account at startup clears the marker. Make `signIn()` call `clearSignedOutMarker()` before capturing the return address (depends on T023, T024)
- [X] T044 [P] [US3] Add `SignedOutScreen` to `services/todo-ui/src/features/auth/AuthScreens.jsx` per contracts/auth-ui-behavior.md §Screens and map `signedOut` to it in `services/todo-ui/src/features/auth/AuthGate.jsx` (depends on T025, T027)
- [X] T045 [P] [US3] Extend `services/todo-ui/src/components/AppHeader.jsx` with optional `accountName` and `onSignOut` props rendering the name and a native "Sign out" button grouped with `ThemeToggle` (keyboard usable, readable contrast in both themes)
- [X] T046 [US3] In `services/todo-ui/src/features/todos/TodoListPage.jsx`, read `useAuthSession()` and pass `accountName` (data-model.md `SignedInSession.account` `.name`, falling back to `.username`) and `onSignOut={() => session.signOut()}` to `AppHeader`; when `useAuthSession()` returns `null` pass nothing so existing tests stay valid (depends on T017, T043, T045)

**Checkpoint**: All three stories functional and independently testable

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T047 [P] Extend `scripts/compose-nginx-smoke.ps1` (keep the existing 401/problem+json/`WWW-Authenticate: Bearer` checks): `GET /` → 200 `text/html`; `GET /config.js` → 200, body contains `window.__TODO_UI_CONFIG__`, header `Cache-Control` contains `no-store`; header comment states the script assumes the todo-api container is already healthy (`/health/ready`) as the "stack is up" signal (plan flag F6)
- [X] T048 [P] Add a test in `services/todo-ui/tests/features/auth/storagePolicy.test.js` that scans `src/**/*.{js,jsx}` (excluding `src/generated/`) and fails if the storage APIs are used: any `localStorage.` / `window.localStorage` access outside `src/features/theme/useTheme.js`, or any `sessionStorage.` / `window.sessionStorage` access anywhere. The string value `"sessionStorage"` used as an MSAL option in `src/features/auth/msalConfig.js` is not storage access and MUST NOT trip the check (FR-015 guard)
- [X] T049 Run `git grep -nE "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}" -- ':!*.lock' ':!services/todo-ui/src/generated'` from repo root and confirm only placeholder GUIDs appear; confirm `.env` is untracked
- [X] T050 Run full UI gates in `services/todo-ui/` (`lint`, `format:check`, `test:coverage` ≥70%, `generate:client` + `git diff --exit-code -- src/generated/`, `build`) and `docker compose up --build -d` + `./scripts/compose-nginx-smoke.ps1` from repo root; fix any failure
- [X] T051 Walk through every manual row of `specs/005-todo-ui-sign-in/quickstart.md` §4 against the real registration (browser close, new tab, reload after Sign out stays on the signed-out screen, Sign in after Sign out without password, cancel on Microsoft page, wrong audience → single redirect then error, `docker compose stop todo-api` → Retry flow, existing todo features and theme) and append pass/fail to the quickstart "Verification log"

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none. T001 must finish before any code importing MSAL.
- **Foundational (Phase 2)**: after Setup; blocks all stories. T012 ← T011; T017 ← T016.
- **US1 (Phase 3)**: after Foundational. T032 (real Entra) right after T031 and before Phase 4.
- **US2 (Phase 4)**: after US1 core (T024, T026, T025) — it extends the coordinator and API client.
- **US3 (Phase 5)**: after US1 core (T024, T025, T027); independent of US2, so it can run in parallel with Phase 4 by a second developer, except that both edit `authSession.js` and `AuthScreens.jsx` (coordinate or serialize T037/T043 and T039/T044).
- **Polish (Phase 6)**: after the desired stories.

### Within-file sequencing (not parallel)

- `src/features/auth/authSession.js`: T016 → T024 → T037 → T052 → T043
- `src/lib/apiClient.js`: T026 → T038
- `src/features/auth/AuthScreens.jsx`: T025 → T039 → T052 → T044
- `tests/features/auth/authSession.test.js`: T019 → T033 → T052 → T041
- `tests/features/auth/AuthGate.test.jsx`: T021 → T035 → T052 → T042
- `tests/lib/apiClient.test.js`: T020 → T034

---

## Parallel Examples

### Phase 2

```text
T007 runtimeConfig.test.js   T008 msalConfig.test.js
T009 runtimeConfig.js        T010 msalConfig.js
T011 40-todo-ui-config.sh    T013 nginx default.conf
T014 index.html              T015 vite.config.js
```

### User Story 1

```text
Tests:  T018 returnAddress.test.js · T019 authSession.test.js · T020 apiClient.test.js · T021 AuthGate.test.jsx · T022 bootstrap.test.jsx
Impl:   T023 returnAddress.js · T025 AuthScreens.jsx   (then T024 → T026 → T027 → T028 → T029 → T030)
```

### User Story 2

```text
Tests:  T033 authSession.test.js · T034 apiClient.test.js · T035 AuthGate.test.jsx · T036 TodoListPage.test.jsx
Impl:   T037 → T038 ; T039 in parallel with T037 ; then T052
```

### User Story 3

```text
Tests:  T040 AppHeader.test.jsx · T041 authSession.test.js · T042 AuthGate.test.jsx
Impl:   T043 · T044 · T045 in parallel, then T046
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 Setup → Phase 2 Foundational
2. Phase 3 US1 through T031
3. **STOP**: T032 real Entra verification — this is the release gate for both Spec 004 and 005; fix configuration before continuing
4. Demo: sign-in, address restore, Bearer-authorized todos

### Incremental Delivery

1. US1 → sign-in works (MVP)
2. US2 → resilient renewal and loop-free recovery (required before merge — also P1)
3. US3 → account display and sign-out
4. Polish → smoke, storage guard, full quickstart walk-through

Both US1 and US2 are P1: do not merge to `master` with only US1, because a 401 without US2 handling would surface as a generic list error.

---

## Notes

- Plan flags F2 and F3 are resolved by constitution 2.0.1 (one automatic redirect per recovery; signed-out screen after explicit sign-out). F7 is resolved by the `signedOut=1` address marker (data-model.md §SignedOutMarker), so a reload after sign-out does not redirect.
- Commit after each task or logical group; keep `src/generated/` untouched in every commit.
