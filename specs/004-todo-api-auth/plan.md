# Implementation Plan: Authenticated Todo API Access

**Branch**: Not created (current checkout: `master`)
**Date**: 2026-12-19 | **Status**: Draft | **Spec**: [spec.md](./spec.md)

## Summary

Protect every todo operation with Microsoft Entra ID version 2.0 access-token validation
through the existing `get_current_user` dependency. Validate the configured tenant, issuer,
audience, expiry, token version, and delegated `access_as_user` permission; use the validated
`oid` as the owner identity. Keep both health endpoints public; return safe RFC 7807 responses
with 401 for missing or invalid credentials, 403 for missing delegated permission, and 503
for signing-key retrieval or parsing failures. Add the Bearer challenge to 401 responses and
log key-service failures without logging tokens. Delete only records owned by the former
fixed development user's UUID in a one-time migration whose downgrade does nothing. Use
locally signed test tokens and a local test signing-key source so verification does not call
live Azure.

This feature is API-only. Constitution Principle VI's MSAL sign-in requirements are delivered
by the follow-up UI sign-in feature. This API enforcement is not complete and MUST NOT be
merged to `main` or deployed beyond local development until that feature is complete and
verified end to end.

## Technical Context

- **Language/Version**: Python 3.12 or newer
- **Primary Dependencies**: FastAPI, Pydantic v2, pydantic-settings, SQLAlchemy 2.0 async,
  and PyJWT with cryptography support (`PyJWT[crypto]`).
- **Storage**: PostgreSQL; the existing UUID `owner_id` column remains the ownership key.
- **Testing**: pytest, pytest-asyncio, HTTPX/TestClient, testcontainers PostgreSQL, locally
  generated RSA-signed tokens, a test JWKS source, and an app-only token case with no `scp`.
- **Target Platform**: Dockerized Linux API service; local development on Docker Desktop.
- **Project Type**: Python web service.
- **Performance Goals**: No new latency target is specified; reuse cached signing keys and
  metadata so validation does not fetch keys for every request.
- **Constraints**: All todo endpoints use the single `get_current_user` boundary with
  `HTTPBearer(auto_error=False, scheme_name="BearerAuth")` so missing credentials map to
  401; validate RS256 only with 60-second leeway, split `scp` on spaces, parse `oid` as a
  UUID, and match `tid` to the configured tenant; no auth bypass or fixed test identity;
  require the three configured values at startup; health checks stay unauthenticated; tests
  must not contact live Azure. Signing-key lookup must run in a synchronous dependency or
  be offloaded with `run_in_threadpool`. Key retrieval or parse failures return logged 503
  problem responses; invalid tokens return 401 with `WWW-Authenticate: Bearer`.
- **Scale/Scope**: Single configured organization tenant and the existing todo API; the only
  UI change is regenerated client output under `services/todo-ui/src/generated/`. No
  hand-written UI changes or new persistent identity tables are included.

**Integration Note**: The only UI change in this feature is regenerated client output under
`services/todo-ui/src/generated/`; no hand-written UI sign-in behavior is added. The existing
UI does not attach access tokens and will receive 401 responses from todo operations until
the separate UI sign-in specification is implemented.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle or rule | Check |
|---|---|
| I. Independent, Data-Owned Microservices | PASS — keeps identity with Microsoft Entra ID; no auth service or shared data store is introduced. |
| II. Contract-First API Development | PASS — update the root OpenAPI contract and generated schema behavior for bearer auth and 401/403/503 before implementation. |
| III. Quality-Gated Delivery | PASS — add signed-token API tests, migration validation, Compose/nginx smoke coverage, and OpenAPI drift coverage within the existing gates. |
| IV. Transactional and Owner-Scoped Data | PASS — retain UUID ownership and ensure all todo queries remain scoped to the validated `oid`; use an Alembic data migration that deletes only the former fixed owner's rows. |
| V. Identity Boundary and Operational Transparency | PASS — validate tokens only through `get_current_user`; enforce v2, RS256, tenant, audience, expiry, scope, safe 401/403/503 errors, token non-logging, required startup config, and open health paths. |
| VI. Contract-Consumer UI | Deferred to the UI sign-in feature (release gate) — implementing and verifying this API feature on its feature branch and in local development (Docker Compose on Docker Desktop) is permitted before UI sign-in exists; compliance with Principle VI (MSAL sign-in in todo-ui) is mandatory before merging to `main` or deploying anywhere beyond local development. |
| Technology and Quality constraints | PASS — retain the existing Python, FastAPI, Pydantic, PostgreSQL, pytest, and Docker stack. |

**Gate result**: CONDITIONAL. Principles I-V and the technology constraints pass for this API
slice. Principle VI is deferred under the explicit release gate; this plan does not claim
full constitutional compliance until the follow-up UI sign-in feature is complete and
verified end to end.

## Project Structure

### Documentation (this feature)

```text
specs/004-todo-api-auth/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── tasks.md                 # Created by /speckit-tasks
```

### Source Code (repository root)

```text
services/todo-api/
├── src/
│   ├── app.py
│   ├── config.py
│   ├── api/todos.py
│   ├── auth/
│   │   ├── signing_key_provider.py
│   │   └── token_validator.py
│   ├── dependencies/current_user.py
│   └── migrations/versions/
│       └── 20261219_0002_remove_development_user_todos.py
├── pyproject.toml
├── uv.lock
└── tests/
    ├── conftest.py
    ├── api/
    ├── integration/
    └── test_migrations.py

contracts/
└── openapi.yaml

.env.example
compose.yaml
.github/workflows/ci.yaml
```

**Structure Decision**: Extend the existing `services/todo-api` Python service, its API
contract at the root `contracts/openapi.yaml`, and the existing pytest suites. The root
contract is the sole source of truth. The previously generated feature-local OpenAPI copy is
only a planning snapshot and must be retired when the root contract is updated; do not
maintain two contract files.

## Phase 0: Outline & Research

Research decisions and sources are recorded in [research.md](./research.md). The design uses
tenant-specific Microsoft Entra v2 OpenID Connect metadata and a JWT library that verifies
the signature and registered claims. Signing-key lookup runs synchronously through FastAPI's
threadpool or is explicitly offloaded, never on the event loop. Key-service failures are
distinguished from invalid credentials: the former return logged 503 problem responses and
the latter return 401 with a Bearer challenge.

## Phase 1: Design & Contracts

- [data-model.md](./data-model.md) records the existing owner identity and configuration
  contract, plus the destructive legacy-data cleanup.
- [quickstart.md](./quickstart.md) describes local signed-token validation scenarios and
  migration checks.
- Before implementation, apply the bearer scheme and 401/403/503 problem responses to every
  todo operation in the root `contracts/openapi.yaml`; keep health operations public. Extend
  the OpenAPI drift test to verify the generated `BearerAuth` definition and operation-level
  security/responses. Do not retain a second feature-local contract source.
- Add `TODO_API_TENANT_ID`, `TODO_API_AUDIENCE`, and `TODO_API_REQUIRED_SCOPE` to the root
  `.env.example`, pass them to both API and migration services in `compose.yaml`, and provide
  non-production test values in the `validate` job environment in
  `.github/workflows/ci.yaml`.
- Add or update the Compose/nginx smoke test so a request to `/v1/todos` without a bearer
  token is expected to return 401 through the reverse proxy.
- Keep the UI unchanged in this feature; its todo requests will return 401 until the separate
  UI sign-in feature is implemented and verified end to end. Do not merge this API
  enforcement to `main` or deploy it beyond local development before that release gate passes.
- Add locally signed-token tests for RS256 validation, 60-second clock leeway, space-separated
  `scp` parsing, UUID `oid`, configured `tid`, app-only tokens without `scp` returning 403,
  key lookup/parse failures returning logged 503, and 401 responses carrying
  `WWW-Authenticate: Bearer`.
- Add an Alembic data migration that deletes rows only for the former fixed development
  user's UUID; its downgrade is a no-op.

**Post-design Constitution Check**: CONDITIONAL. The contract, data handling, and test
strategy satisfy applicable API principles. Principle VI remains deferred to the UI sign-in
feature, and the release gate prohibits merging to `main` or deployment beyond local
development until end-to-end verification is complete.
