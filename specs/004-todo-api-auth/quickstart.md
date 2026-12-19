# Quickstart: Authenticated Todo API Access

This guide validates the API authentication behavior locally without Microsoft Azure. The
test suite must exercise the production token-validation path with locally generated signed
tokens and a test-only JWKS response.

## Prerequisites

- Python 3.12 or newer and `uv`
- Docker running for PostgreSQL testcontainers
- The feature implementation and its locked dependencies

## Configure the test process

From PowerShell at the repository root, set non-secret test values. The test fixture supplies
the corresponding local signing key; these values do not identify a real tenant or API.

```powershell
$env:TODO_API_TENANT_ID = "11111111-1111-4111-8111-111111111111"
$env:TODO_API_AUDIENCE = "api://todo-api-test"
$env:TODO_API_REQUIRED_SCOPE = "access_as_user"
```

## Run validation

```powershell
Set-Location services\todo-api
uv sync --locked
uv run pytest
```

The test run must cover:

1. A locally signed, correctly scoped version 2.0 token can create, list, read, update, and
   delete only the matching user's todos.
2. Missing, malformed, tampered, expired, wrong-issuer, wrong-audience, wrong-tenant,
   wrong-version, missing/invalid-`oid`, missing-expiry, and non-RS256 tokens receive 401
   `application/problem+json` with `WWW-Authenticate: Bearer`.
3. App-only tokens without `scp`, and delegated tokens without the exact `access_as_user`
   scope, receive 403 `application/problem+json`.
4. Rejected requests across create, list, read, update, and delete do not read or change todo
   data; a foreign-owned todo is indistinguishable from a nonexistent todo.
5. Tokens expiring within 60 seconds of the current time are accepted; tokens beyond the
   configured leeway are rejected.
6. `/health/live` and `/health/ready` respond without a bearer token.
7. Missing or empty authentication configuration prevents startup.
8. Signing-key discovery, fetch, or parse failures return a logged 503
   `application/problem+json` response without logging token contents or accessing todo data.
9. The migration deletes only todos owned by the former fixed development user; its downgrade
   does not restore deleted rows, and migration tests pass against an empty PostgreSQL database.
10. The OpenAPI drift check confirms the committed contract and generated schema document
    bearer security and 401/403/503 responses on all todo operations, including the 401
    `WWW-Authenticate` header, with no security requirement on health operations.

## Verify the Compose/nginx boundary

Set the three required values in `.env` (copy `.env.example` and use the local test values),
then start the stack from the repository root:

```powershell
docker compose up --build -d
.\scripts\compose-nginx-smoke.ps1
docker compose down
```

The smoke check sends no Authorization header and must receive HTTP 401 with
`application/problem+json` and `WWW-Authenticate: Bearer` through nginx. `docker compose down`
stops the local services without removing the persistent database volume.

No test scenario requires live Entra metadata, Azure credentials, token issuance, or a UI
sign-in flow.
