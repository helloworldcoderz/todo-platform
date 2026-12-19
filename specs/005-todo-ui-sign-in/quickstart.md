# Quickstart: Validate Sign-in for the Todo Web Application

This guide shows how to check the feature end to end. Details are in
[contracts/runtime-config.md](./contracts/runtime-config.md),
[contracts/auth-ui-behavior.md](./contracts/auth-ui-behavior.md), and
[data-model.md](./data-model.md).

## 1. Prerequisites

- Docker Desktop, Node 22, and Corepack (Yarn 4).
- Two Microsoft Entra ID app registrations in the organization's tenant:
  - **todo-api**: exposes the delegated scope `access_as_user`, with access-token version 2
    (from Spec 004).
  - **todo-ui**: a Single-page application platform with redirect URI
    `http://localhost:8080/`, front-channel logout not required, and **no client secret**.
    Under API permissions it has the delegated `todo-api` / `access_as_user` permission,
    with admin consent if the tenant requires it.
- A repo-root `.env` (gitignored) copied from `.env.example`, with real values for:
  - `TODO_API_TENANT_ID`, `TODO_API_AUDIENCE`, `TODO_API_REQUIRED_SCOPE` (Spec 004);
  - `TODO_UI_TENANT_ID`, the same tenant as the API;
  - `TODO_UI_CLIENT_ID`, the todo-ui application (client) ID;
  - `TODO_UI_API_SCOPE`, the todo-api scope, for example
    `api://<todo-api-client-id>/access_as_user`.

Check that `git status` never lists `.env`, and that committed files contain only
placeholder IDs: `git grep -nE "[0-9a-f]{8}-[0-9a-f]{4}-" -- ':!*.lock'` shows only the
all-zero and `1111…` placeholders.

## 2. Automated checks (no Azure needed)

```powershell
cd services/todo-ui
corepack yarn install --immutable
corepack yarn lint
corepack yarn format:check
corepack yarn test:coverage        # expect ≥70% on lines/statements/functions/branches
corepack yarn generate:client; git diff --exit-code -- src/generated/   # expect no drift
corepack yarn build                # must succeed without any TODO_UI_* variables set
```

## 3. Run the stack

```powershell
docker compose up --build -d
# "Stack is up" = the todo-api container reports healthy (its Docker healthcheck calls /health/ready)
docker inspect --format='{{.State.Health.Status}}' $(docker compose ps -q todo-api)   # healthy
./scripts/compose-nginx-smoke.ps1
```

The smoke script should pass and confirm all of these:
- `GET /v1/todos` without a token → 401, `application/problem+json`,
  `WWW-Authenticate: Bearer`;
- `GET /` → 200 HTML;
- `GET /config.js` → 200, contains `window.__TODO_UI_CONFIG__`, `Cache-Control: no-store`.

Missing variable check: run `docker compose config` with `TODO_UI_CLIENT_ID` unset. It fails
with "TODO_UI_CLIENT_ID is required".

**Dev mode instead**: stop the container (`docker compose stop todo-ui`), then run
`corepack yarn dev` in `services/todo-ui`. Vite serves port 8080, `/config.js` comes from the
same `TODO_UI_*` values in the repo-root `.env`, and `/v1` is proxied to the API.

## 4. Acceptance scenarios → evidence

| Spec scenario | Automated test (Vitest, MSAL mocked) | Manual check against real Entra |
|---|---|---|
| US1-1 loading, no todo request before sign-in | AuthGate: `initializing`/`redirecting` render status and the API mock is not called | Open `http://localhost:8080/?page=2&search=a&status=done&sort=title&order=asc` signed out; DevTools Network shows no `/v1` call before the Microsoft redirect |
| US1-2 redirect to Microsoft | authSession: no account → `loginRedirect` once, reason `initial` | Browser lands on login.microsoftonline.com/<tenant> |
| US1-3 return to the exact address, own todos | returnAddress + bootstrap: state.returnTo restored via `replaceState`; unsafe values → `/` | After sign-in the same query string is shown; `/v1/todos` returns 200 with a Bearer header |
| US1-4 account from another directory denied | authSession: redirect error → `signInFailed`; tenant mismatch → `accessDenied`; no API call | Sign in with a personal or other-tenant account: Microsoft rejects it. Pass if Microsoft's own error page (for example AADSTS50020) is shown, or the app shows the failure screen; either way no `/v1` request is made |
| US1-5 configuration missing or invalid | runtimeConfig: each field invalid or missing, all-zero GUID; bootstrap renders the configuration error and never creates MSAL | Start with `TODO_UI_API_SCOPE=bad value` → "Sign-in is not configured" |
| US2-1 Bearer on every request, silent renewal | apiClient: header added per call; `acquireTokenSilent` called per call; health calls get no header | Network tab: every `/v1` request has `Authorization: Bearer …` |
| US2-2 interaction-required or 401 → one redirect, keeps the address | authSession/apiClient: 401 → `loginRedirect` once with returnTo; interaction-required likewise | Delete the MSAL entries from session storage in DevTools and act → redirect and return to the same view |
| US2-3 cancel or fail during recovery → "Sign in again" | authSession: redirect error → `signInFailed`, no further `loginRedirect` | Cancel on the Microsoft page → error screen with the button |
| US2-4 second 401 after return → "Sign in again", no redirect (clarification 1) | authSession: `returnedFromSignIn` + 401 → `signInFailed(recoveryFailed)`, `loginRedirect` not called | Temporarily set `TODO_API_AUDIENCE` wrong → one redirect, then the error screen, no loop |
| Several requests failing at once → one redirect | apiClient: three parallel 401s → `loginRedirect` called once | — |
| US2-5 403 → access message, no retry or redirect | apiClient/AuthGate: 403 → `accessDenied`; no Retry button; `loginRedirect` not called | Remove the `access_as_user` consent, or use an app-only token → message shown |
| US2-6 network or server error → existing Retry, still signed in | apiClient: 500 / network error passed through; status stays `signedIn`; TodoListPage tests unchanged | `docker compose stop todo-api` → "Could not retrieve todos" + Retry; restart, Retry works |
| US2-7 browser session ended → sign in again | (Storage is session-scoped; config test asserts `cacheLocation` = `sessionStorage` and `verifySSO` = false) | Close every browser window, reopen → redirect to sign-in |
| US2-8 new tab has its own session (clarification 3) | Config assertion as above | Open a second tab → that tab goes through sign-in itself |
| US3-1 header shows name and Sign out next to the theme toggle | AppHeader: renders `account.name` (falls back to username), Sign out button, ThemeToggle | Visual check |
| US3-2 Sign out clears data, signed-out screen, no redirect | authSession: `clearCache({ account })` called, `logoutRedirect` never called; AuthGate unmounts the todo page; no `loginRedirect` | After Sign out: no todos on screen; MSAL session-storage keys gone; the address has `signedOut=1`; stays on the screen |
| US3-2 reload after Sign out (constitution 2.0.1) | authSession: `start()` with the `signedOut=1` marker and no account → `signedOut`, no `loginRedirect` | Press F5 on the signed-out screen: it stays, with no Microsoft redirect |
| US3-3 Sign in after sign-out (clarification 2) | SignedOut screen: button → `loginRedirect` reason `user`; the marker is removed and `returnTo` has no `signedOut` | Sign in completes, possibly without a password prompt |
| FR-015 no tokens in local storage | runtimeConfig/msalConfig test asserts storage options; no app code calls `localStorage` except `useTheme` | DevTools → Local Storage holds only `todo-ui-theme` |
| FR-016 existing todo features unchanged | Existing todo tests keep passing | Create, edit, status change, delete, search, filter, sort, paging, theme toggle |

## 5. Real Entra verification (release gate)

Do this as soon as US1 builds, before US2 and US3 work continues.

1. Fill `.env` with the real registration values, then run `docker compose up --build -d`.
2. Open `http://localhost:8080`, sign in with an organization account, and confirm:
   - the todo list loads (200 from `/v1/todos`);
   - the header shows your name;
   - local storage holds only `todo-ui-theme`.
3. Decode the access token in DevTools (do not paste it into external sites). Confirm:
   - `ver` = `2.0`;
   - `scp` contains `access_as_user`;
   - `tid` matches `TODO_UI_TENANT_ID`;
   - `aud` matches `TODO_API_AUDIENCE`. For v2 tokens `aud` is usually the todo-api
     **client ID**, not the `api://` URI; adjust `.env` if the API returns 401.
4. Record the result in the feature's PR. The Spec 004 merge gate depends on it.

## 6. Troubleshooting seen during verification

| Symptom | Cause | Fix |
|---|---|---|
| "Sign-in failed." with error code `invalid_resource` (AADSTS500011) | `TODO_UI_API_SCOPE` named the todo-ui app instead of todo-api | Use the todo-api **Application ID URI** from todo-api → Expose an API, plus `/access_as_user`. With the default URI its GUID equals `TODO_API_AUDIENCE` |
| `TODO_UI_CLIENT_ID` rejected as invalid | A copy/paste slip left 9 characters in the first block | Use the portal's copy button; the format is 8-4-4-4-12 |

## Verification log

- 2026-12-19, T032 (real Entra registration, Docker Compose at `http://localhost:8080`): **PASS**. Sign-in through
  Microsoft completed, the user returned to the app, and `GET /v1/todos` returned 200 through nginx, so the API
  accepted the token after checking issuer, audience, `ver` 2.0 and the `access_as_user` scope. The API logs contain
  no tokens. Local Storage was confirmed in T051 (check A).
- 2026-12-19, T051 (manual walk-through of §4 against the real registration, Docker Compose at
  `http://localhost:8080`): **PASS**, as reported by the tester. All checks passed:
  - A: Local Storage holds only `todo-ui-theme`; MSAL entries are in Session Storage only.
  - B: create, edit, status change, delete, search, filter, sort, paging and the theme toggle work as before.
  - C: with `todo-api` stopped, "Could not retrieve todos" with Retry and the user stays signed in; after
    `docker compose start todo-api`, Retry loads the list (US2-6).
  - D: Sign out clears the todos and shows the signed-out screen with `signedOut=1`; F5 stays on it with no
    redirect (US3-2, SC-005).
  - E: Sign in after Sign out completes without a password and returns to the same view (US3-3).
  - F: a new tab goes through Microsoft sign-in on its own (US2-8). Because Sign out is local only (FR-013),
    Microsoft signs the user straight back in without a password; this is the specified behaviour.
  - G: after quitting and reopening the browser, sign-in is required again (US2-7).
  - H: cancelling on the Microsoft page shows the cancelled/failed screen with Sign in again, or stays on
    Microsoft's page; no redirect loop (US1-4).
  - I: wrong API audience gives one redirect, then "Your session could not be renewed" with no second
    redirect (US2-4); `TODO_API_AUDIENCE` was restored afterwards.
