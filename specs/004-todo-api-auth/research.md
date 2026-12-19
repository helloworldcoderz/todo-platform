# Research: Authenticated Todo API Access

## Decision 1: Validate tokens with PyJWT and tenant-specific signing keys

**Decision**: Add PyJWT with cryptographic support and use the configured tenant's v2.0
OpenID Connect metadata to locate its published signing keys. Allow RS256 only; never trust
an algorithm selected by the unverified JWT header. Cache the signing-key set and refresh it
when keys rotate. Perform synchronous signing-key lookup in a synchronous FastAPI dependency
(which FastAPI runs in its threadpool), or explicitly offload it with `run_in_threadpool`;
never block the event loop.

If metadata/JWKS cannot be fetched or parsed, return a logged 503 problem response. A
successfully parsed key set that cannot validate a token, or any other invalid token, returns
401 with `WWW-Authenticate: Bearer`. Do not log the token or expose internal verification
details.

**Rationale**: Microsoft documents that resource APIs validate access tokens, that the v2.0
metadata endpoint supplies issuer and `jwks_uri`, and that signing keys rotate. PyJWT
provides signature and registered-claim validation and documents JWKS-based key retrieval.
Separating key-service failures (503) from invalid credentials (401) avoids misreporting
infrastructure outages as user authentication failures. Offloading synchronous key lookup
prevents network I/O from blocking the event loop.

**Alternatives considered**:

- Hand-written JWT parsing or signature validation was rejected because it would duplicate
  security-sensitive cryptographic behavior.
- A general-purpose multi-tenant identity layer was rejected because this API accepts one
  configured tenant and needs one delegated permission.
- Client-side Microsoft Authentication Library packages are not suitable for validating a
  resource API's access tokens.

## Decision 2: Keep all identity decisions in `get_current_user`

**Decision**: Keep `get_current_user` as the only API identity boundary and use
`HTTPBearer(auto_error=False, scheme_name="BearerAuth")` so missing credentials can be
converted to the required 401 response and the generated OpenAPI scheme is named
`BearerAuth`. Validate signature with RS256 only and a 60-second leeway; validate issuer,
audience, expiry, `ver == "2.0"`, and `tid == TODO_API_TENANT_ID`. Parse `scp` as a
space-separated list and require an exact `access_as_user` entry. Parse `oid` as a UUID
before returning a `CurrentUser`.

An application-only token with no `scp` is a validly signed token without the required
delegated permission and returns 403.

**Rationale**: This preserves the existing route and repository ownership model while
ensuring untrusted claims never become an owner ID. Missing or invalid credentials produce
generic 401 problem responses; valid credentials without the required delegated permission
produce generic 403 problem responses. The handler must not log bearer tokens or expose
verification exceptions.

**Alternatives considered**:

- Route-local validation was rejected because it would duplicate behavior and risk leaving
  an operation unprotected.
- A new authentication service or user table was rejected because Microsoft Entra ID is the
  identity provider and the owner is already represented by `owner_id`.

## Decision 3: Require explicit runtime configuration and keep tests offline

**Decision**: Require `TODO_API_TENANT_ID`, `TODO_API_AUDIENCE`, and
`TODO_API_REQUIRED_SCOPE` through the existing `TODO_API_` settings prefix. The required
scope value is `access_as_user`. Construct the tenant-specific v2.0 authority from the
tenant ID. Missing or empty values prevent the API from starting. Tests set these values
explicitly and use locally generated RSA keys with a test JWKS response; they still execute
the production signature and claim-validation path.

Add the three settings to the root `.env.example`, provide them to the API and migration
services in root `compose.yaml`, and set synthetic values in the `validate` job environment
in `.github/workflows/ci.yaml`. The Compose/nginx smoke test must expect 401 when it calls
`/v1/todos` without a bearer token. The existing UI does not send tokens and will receive 401
until the separate UI sign-in specification is implemented.

**Rationale**: Required settings prevent accidental unauthenticated operation. Local keys
make token cases deterministic and remove CI dependence on Azure availability or credentials.
The test key source replaces only the external key-fetch boundary, not the validator.

**Alternatives considered**:

- Defaulting the tenant, audience, or scope was rejected because a default can silently
  authenticate against the wrong resource.
- Replacing `get_current_user` with a fixed test user was rejected because it would bypass
  the authentication behavior under test.

## Decision 4: Remove legacy development-user data with a one-way Alembic migration

**Decision**: Add a migration that deletes only todos whose owner is the former fixed
development user's ID. Its downgrade is a no-op; it does not recreate, reassign, or otherwise
alter rows.

**Rationale**: The specification explicitly requires deleting all todos owned by the
development identity. The current schema already scopes records by `owner_id`; no schema
change or user table is needed.

**Alternatives considered**:

- Reassigning old todos to a real user was rejected because no owner mapping is specified
  and it would expose data to an unrelated account.
- Retaining or archiving the todos was rejected because the specification requires deletion.

## Sources

- [Microsoft identity platform access tokens](https://learn.microsoft.com/en-us/entra/identity-platform/access-tokens)
- [Microsoft identity platform OpenID Connect metadata](https://learn.microsoft.com/en-us/entra/identity-platform/v2-protocols-oidc)
- [PyJWT usage: retrieve signing keys from a JWKS endpoint](https://pyjwt.readthedocs.io/en/stable/usage.html#retrieve-rsa-signing-keys-from-a-jwks-endpoint)
- [PyJWT API: decode and validate JWT claims](https://pyjwt.readthedocs.io/en/stable/api.html#jwt.decode)

## Contract Source of Truth

The root `contracts/openapi.yaml` remains the only maintained API contract. Apply the
feature's bearer security scheme and 401/403/503 problem responses directly there before
implementation; retire the existing feature-local contract snapshot rather than maintaining
a second copy.
