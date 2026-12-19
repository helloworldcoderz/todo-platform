---
description: "Implementation tasks for authenticated todo API access"
---

# Tasks: Authenticated Todo API Access

**Feature Branch**: Not created (current checkout: `master`) | **Status**: Draft

**Input**: Design documents from `specs/004-todo-api-auth/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
root `contracts/openapi.yaml`, and `quickstart.md`

**Tests**: Tests are included because the feature specification explicitly requires locally
generated signed-token tests and defines security outcomes that must be verified.

**Organization**: Tasks are grouped by the three prioritized user stories to preserve
independent implementation and validation.

## Scope and Release Gate

This feature is API-only. Constitution Principle VI's MSAL sign-in requirements are delivered
by the follow-up UI sign-in feature. This API enforcement is not complete and MUST NOT be
merged to `main` or deployed beyond local development until that feature is complete and
verified end to end.

## Format

- **[P]**: Tasks in different files with no dependency on incomplete work can run in parallel.
- **[Story]**: User-story label maps to the scenarios in `spec.md`.
- Task descriptions identify the files to create or update.

## Phase 1: Setup

**Purpose**: Add the cryptographic JWT dependency used by the API and local token tests.

- [X] T001 Add `PyJWT[crypto]` to `services/todo-api/pyproject.toml` and update `services/todo-api/uv.lock`.

---

## Phase 2: Foundational

**Purpose**: Establish the canonical contract, required configuration, real-validation test
harness, runtime environment wiring, and authenticated API boundary.

**Approved sequencing adjustment**: T011-T015 were completed in this phase, with user
approval, because the required Phase 2 OpenAPI drift and full-suite checks depend on the
generated authenticated schema and an authenticated default test client.

- [X] T002 [P] Extend `services/todo-api/tests/test_openapi_drift.py` to assert the generated `BearerAuth` scheme, per-todo-operation security and 401/403/503 `application/problem+json` responses, the 401 `WWW-Authenticate: Bearer` header, and unauthenticated health operations.
- [X] T003 [P] Update the canonical `contracts/openapi.yaml` first with the `BearerAuth` HTTP scheme, security on every todo operation, RFC 7807 401/403 responses, `application/problem+json` 503 responses for signing-key discovery/fetch/parse failures, and the 401 `WWW-Authenticate: Bearer` header; leave health operations public.
- [X] T004 Remove the non-authoritative duplicate contract `specs/004-todo-api-auth/contracts/openapi.yaml` after the root contract is updated, keeping `contracts/openapi.yaml` as the sole source of truth.
- [X] T005 [P] Add startup-configuration tests in `services/todo-api/tests/unit/test_config.py` that fail when each required value is missing, citing `data-model.md` Authentication Configuration.TODO_API_TENANT_ID, Authentication Configuration.TODO_API_AUDIENCE, and Authentication Configuration.TODO_API_REQUIRED_SCOPE.
- [X] T006 [P] Add test-only local RS256 signing-key and JWKS fixtures, an authenticated default test client, and a `token_factory` fixture that accepts custom claims in `services/todo-api/tests/conftest.py`; set test environment values before importing the app, and ensure tests override only the signing-key provider and never skip token validation, citing `data-model.md` Access Token.Signature and kid, Access Token.iss, Access Token.tid, Access Token.aud, Access Token.exp, Access Token.ver, Access Token.scp, and Access Token.oid.
- [X] T007 Implement required `TODO_API_TENANT_ID`, `TODO_API_AUDIENCE`, and `TODO_API_REQUIRED_SCOPE` settings with no defaults in `services/todo-api/src/config.py`, enforcing the `access_as_user` value and citing `data-model.md` Authentication Configuration.TODO_API_TENANT_ID, Authentication Configuration.TODO_API_AUDIENCE, and Authentication Configuration.TODO_API_REQUIRED_SCOPE.
- [X] T008 [P] Add non-secret `TODO_API_TENANT_ID`, `TODO_API_AUDIENCE`, and `TODO_API_REQUIRED_SCOPE` examples to `.env.example`, and verify `.env` remains gitignored in `.gitignore`, citing `data-model.md` Authentication Configuration.TODO_API_TENANT_ID, Authentication Configuration.TODO_API_AUDIENCE, and Authentication Configuration.TODO_API_REQUIRED_SCOPE.
- [X] T009 [P] Pass all three required settings to both `todo-api` and `todo-api-migrations` in `compose.yaml` using `${TODO_API_TENANT_ID:?TODO_API_TENANT_ID is required}`, `${TODO_API_AUDIENCE:?TODO_API_AUDIENCE is required}`, and `${TODO_API_REQUIRED_SCOPE:?TODO_API_REQUIRED_SCOPE is required}` substitutions, citing `data-model.md` Authentication Configuration.TODO_API_TENANT_ID, Authentication Configuration.TODO_API_AUDIENCE, and Authentication Configuration.TODO_API_REQUIRED_SCOPE.
- [X] T010 [P] Populate the `validate` job environment in `.github/workflows/ci.yaml` using GitHub `${{ vars.TODO_API_TENANT_ID || '11111111-1111-4111-8111-111111111111' }}`, `${{ vars.TODO_API_AUDIENCE || 'api://todo-api-test' }}`, and `${{ vars.TODO_API_REQUIRED_SCOPE || 'access_as_user' }}` substitutions so CI has non-production defaults, citing `data-model.md` Authentication Configuration.TODO_API_TENANT_ID, Authentication Configuration.TODO_API_AUDIENCE, and Authentication Configuration.TODO_API_REQUIRED_SCOPE.

**Checkpoint**: The root contract, fail-fast configuration, runtime environment wiring,
offline signed-token fixtures, and production token-validation path pass the full test suite
without a test-only bypass.

---

## Phase 3: User Story 1 - Access personal todos (Priority: P1) MVP

**Goal**: Accept properly authorized users and restrict every todo operation to the
authenticated user's own records.

**Independent Test**: Use two locally signed users to create, list, read, update, and delete
todos; verify that each can affect only records owned by that user's `oid`.

### Tests for User Story 1

- [X] T011 [P] [US1] Add valid signed-token API tests for create, list, read, update, and delete in `services/todo-api/tests/api/test_authenticated_todos.py`, asserting the validated `oid` becomes the owner per `data-model.md` Access Token.oid and Authenticated User.id, and using the canonical `Todo.id`, `Todo.owner_id`, `Todo.title`, `Todo.description`, `Todo.status`, `Todo.created_at`, and `Todo.updated_at` definitions.
- [X] T012 [P] [US1] Update `services/todo-api/tests/integration/test_todo_owner_scope.py`, `services/todo-api/tests/integration/test_todo_list_owner_scope.py`, and `services/todo-api/tests/integration/test_todo_mutation_owner_scope.py` to exercise two distinct token users and owner-filtered access, citing `data-model.md` Authenticated User.id, Todo.id, and Todo.owner_id.
- [X] T013 [P] [US1] Replace the fixed-owner assertion with the generated authenticated user's UUID in `services/todo-api/tests/api/test_todo_create_get.py`, citing `data-model.md` Authenticated User.id and Todo.owner_id.

### Implementation for User Story 1

- [X] T014 [US1] Create `services/todo-api/src/auth/` with a signing-key provider that fetches and caches the configured tenant's signing keys and a token validator that accepts the key provider as an input; validate RS256 signatures with 60-second leeway, issuer, tenant, audience, required expiry, version `2.0`, space-separated `scp`, and UUID `oid`, citing `data-model.md` Access Token.Signature and kid, Access Token.iss, Access Token.tid, Access Token.aud, Access Token.exp, Access Token.ver, Access Token.scp, and Access Token.oid. Tests may override only the key provider and must always execute token validation.
- [X] T015 [US1] Wire `HTTPBearer(auto_error=False, scheme_name="BearerAuth")` and the auth package into the synchronous `get_current_user` dependency in `services/todo-api/src/dependencies/current_user.py`; map the validator's verified `oid` to `CurrentUser.id` without duplicating token validation, and ensure single-todo reads and mutations in `services/todo-api/src/api/todos.py` remain constrained by both `Todo.id` and `Todo.owner_id`, citing `data-model.md` Authenticated User.id, Todo.id, and Todo.owner_id. Keep synchronous key lookup in FastAPI's threadpool or explicitly offload it.

**Checkpoint**: Valid, correctly scoped users can use all todo operations, and cross-owner
access returns the same not-found result without changing another user's data.

---

## Phase 4: User Story 2 - Reject unauthorized requests (Priority: P1)

**Goal**: Return the specified safe status for missing, invalid, under-authorized, or
temporarily unverifiable credentials without reading or changing todo data.

**Independent Test**: Exercise missing, malformed, tampered, expired, wrong-issuer,
wrong-audience, wrong-tenant, wrong-version, missing/invalid-`oid`, missing-expiry, app-only,
and insufficient-scope tokens; verify 401/403/503 problem responses, the 401 Bearer challenge,
no todo access, and open health paths.

### Tests for User Story 2

- [X] T016 [P] [US2] In `services/todo-api/tests/api/test_auth_rejections.py`, test every rejected-token case against create, list, read, update, and delete: missing/malformed/expired token, wrong issuer, wrong audience, wrong tenant, wrong version, tampered signature, missing `oid`, invalid `oid`, and missing expiry. Assert each invalid-token case returns 401 `application/problem+json` with `WWW-Authenticate: Bearer`; assert all rejected requests, including app-only and insufficient-scope 403 cases, cause no todo reads or writes. Also test 60-second leeway boundaries, RS256-only validation, exact space-separated scope matching, and valid app-only tokens without `scp` returning 403, citing `data-model.md` Access Token.Signature and kid, Access Token.iss, Access Token.aud, Access Token.exp, Access Token.ver, Access Token.scp, Access Token.tid, and Access Token.oid.
- [X] T017 [P] [US2] Add tests in `services/todo-api/tests/api/test_auth_key_failures.py` proving signing-key discovery, fetch, or parse failures return 503 `application/problem+json`, are logged without token contents, and do not reach todo data; override only the key provider and keep token validation enabled.
- [X] T018 [P] [US2] Extend `services/todo-api/tests/api/test_health.py` to call `/health/live` and `/health/ready` without an Authorization header and verify both remain unauthenticated.

### Implementation for User Story 2

- [X] T019 [US2] Map token-validator and signing-key-provider failures in `services/todo-api/src/auth/token_validator.py`, `services/todo-api/src/auth/signing_key_provider.py`, and `services/todo-api/src/app.py` to generic 401 with `WWW-Authenticate: Bearer` for invalid credentials, generic 403 for missing delegated scope, and logged 503 problem responses for key-service failures without logging tokens.

**Checkpoint**: Invalid credentials, valid tokens without delegated permission, and
key-service failures have distinct safe outcomes; rejected requests do not access todo data.

---

## Phase 5: User Story 3 - Operate and verify the authentication boundary (Priority: P2)

**Goal**: Remove legacy development-user records and verify the authenticated boundary through
the configured Compose/nginx path.

**Independent Test**: Start with incomplete auth settings and verify failure; run migration
tests with target-owner and unrelated-owner records; verify CI and Compose pass required
settings; call the Compose/nginx `/v1/todos` path without a token and expect 401.

### Tests for User Story 3

- [X] T020 [P] [US3] Extend `services/todo-api/tests/test_migrations.py` to prove the data migration deletes only rows owned by the former fixed development user, preserves other owners' rows, and leaves deleted data absent after downgrade, citing `data-model.md` Todo.owner_id and Migration and Lifecycle.

### Implementation for User Story 3

- [X] T021 [US3] Add `services/todo-api/src/migrations/versions/20261219_0002_remove_development_user_todos.py` to delete only rows owned by the former fixed development user and make `downgrade()` a no-op, citing `data-model.md` Todo.owner_id and Migration and Lifecycle.
- [X] T022 [P] [US3] Create `scripts/compose-nginx-smoke.ps1` to exercise the running Compose/nginx `/v1/todos` route without a token and assert 401, problem content type, and the Bearer challenge.
- [X] T023 [US3] Update `.github/workflows/ci.yaml` to start the Compose stack with `docker compose up --build -d`, wait for `todo-api` health, invoke `scripts/compose-nginx-smoke.ps1` with PowerShell, and stop the stack in cleanup without deleting the persistent database volume.

**Checkpoint**: Runtime configuration, destructive data cleanup, CI, and the nginx
unauthenticated-response smoke check are covered. The UI remains unchanged and returns 401
for todo requests until its separate sign-in feature is implemented and verified end to end;
the release gate remains in force meanwhile.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Keep validation guidance aligned and run the complete feature checks.

- [X] T024 Search `services/todo-api/` and `specs/004-todo-api-auth/` for leftover fixed-development-user identity references and UUID literals; replace runtime/test assumptions with token-derived identities, remove obsolete UUID literals from documentation, and leave the former owner's literal UUID only in `services/todo-api/src/migrations/versions/20261219_0002_remove_development_user_todos.py` while preserving the specification's migration requirement.
- [X] T025 Update `specs/004-todo-api-auth/quickstart.md` with app-only 403, 60-second leeway, key-service 503, 401 challenge, and Compose/nginx 401 validation scenarios.
- [ ] T026 From the repository root, run `uv run --project services/todo-api ruff check services/todo-api`, `uv run --project services/todo-api ruff format --check services/todo-api`, `uv run --project services/todo-api mypy services/todo-api/src`, `uv run --project services/todo-api pytest services/todo-api/tests`, the targeted migration and OpenAPI drift checks, and `scripts/compose-nginx-smoke.ps1` against a healthy Compose stack; confirm the commands and paths documented in `specs/004-todo-api-auth/quickstart.md`.
- [ ] T027 Record the release gate and follow-up UI sign-in feature's end-to-end verification evidence in `specs/004-todo-api-auth/quickstart.md`: implementing and verifying this feature on its feature branch and in local development (Docker Compose on Docker Desktop) is permitted before UI sign-in exists, but compliance with Principle VI (MSAL sign-in in todo-ui) is mandatory before merging to `main` or deploying anywhere beyond local development; keep this task blocked until the follow-up feature is complete and verified end to end.
- [X] T028 Record the approved generated-client exception by regenerating the API client from the canonical bearer-auth contract using the pinned `yarn generate:client` command in `services/todo-ui/`; keep generated output only under `services/todo-ui/src/generated/` and verify a second generation makes no further changes.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: T001; no dependencies.
- **Foundational (Phase 2)**: Depends on T001; T004 follows T003, T007 follows T005, and
  T008-T010 follow T007. The root contract, settings, runtime environment wiring, and test
  harness block user-story work.
- **User Story 1 (Phase 3)**: Depends on Phase 2; adds valid-token tests in T011-T013,
  implements the auth package in T014, then wires the validator through `get_current_user`
  in T015.
- **User Story 2 (Phase 4)**: Depends on User Story 1's validator; adds and verifies failure
  classifications and health behavior.
- **User Story 3 (Phase 5)**: Migration and smoke-test setup can proceed after Phase 2; the
  Compose/nginx CI run depends on configuration tasks and the authentication behavior from
  User Stories 1 and 2.
- **Polish (Phase 6)**: T024-T026 depend on all three user stories; T027 follows T024-T026
  and additionally depends on completion and end-to-end verification of the follow-up UI
  sign-in feature. T028 follows the root contract update and is independent of T027; it may
  be completed while the release gate remains blocked.

### User Story Dependencies

- **User Story 1 (P1)**: T011-T015 were completed during Phase 2 under the approved
  sequencing adjustment; the story checkpoint is verified before proceeding.
- **User Story 2 (P1)**: Starts after User Story 1's token-validation boundary exists.
- **User Story 3 (P2)**: Migration and smoke-script tasks need Phase 2; the Compose/nginx CI
  run needs the environment tasks and User Stories 1 and 2. UI sign-in remains out of scope
  for this feature, and the release gate remains active until its follow-up is verified.

### Parallel Opportunities

- In Phase 2, T002 and T003 can proceed in parallel; T005 and T006 can proceed in parallel;
  T008-T010 touch separate environment files and can proceed in parallel after T007.
- In User Story 1, T011-T013 touch separate test files and can proceed in parallel before
  T014; T015 wires the completed auth package.
- In User Story 2, T016-T018 touch separate test files and can proceed in parallel before
  T019.
- In User Story 3, T020 and T022 touch separate files and can proceed in parallel after
  Phase 2; T021 follows T020 and T023 depends on T009, T010, T021, T022, and User Stories 1
  and 2.

## Parallel Example: User Story 1

```text
Task T011: Add valid-token API operation tests in services/todo-api/tests/api/test_authenticated_todos.py
Task T012: Update two-user owner-scope tests in services/todo-api/tests/integration/
Task T013: Replace the fixed owner assertion in services/todo-api/tests/api/test_todo_create_get.py
```

## Implementation Strategy

### MVP First

The minimum API-only increment is Phase 1, Phase 2, User Story 1, and User Story 2. Do not
merge to `main` or deploy beyond local development after these phases: invalid-credential
and key-service failure behavior must be complete, and the follow-up UI sign-in feature must
pass end-to-end verification before the release gate can be cleared.

### Incremental Delivery

1. Establish the canonical contract, required settings, and local signed-token test harness.
2. Deliver User Story 1 and verify valid-token ownership boundaries.
3. Deliver User Story 2 and verify all rejection paths before deployment.
4. Deliver User Story 3 to configure local/CI environments, clean legacy data, and verify
   the nginx path.
5. Run the final quickstart and quality gates.

## Notes

- Every task uses the required checkbox, sequential ID, optional parallel marker, story label
  for story-phase tasks, and an explicit file path.
- Story tests are included because local signed-token tests are explicitly required.
- Do not add UI sign-in or a fixed-user test bypass in this API-only feature. Constitution
  Principle VI's MSAL requirements are delivered by the follow-up UI sign-in feature; until
  its end-to-end verification is complete, this API enforcement is not complete and must not
  be merged to `main` or deployed beyond local development.
