# Feature Specification: Authenticated Todo API Access

**Feature Branch**: Not created (current checkout: `master`)

**Created**: 2026-12-19

**Status**: Draft

**Input**: Require Microsoft Entra ID authentication and per-user authorization for todo API access.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Access personal todos (Priority: P1)

An organization member with a valid access token for the todo API can use todo operations and
can access only todos they own.

**Why this priority**: Authenticated access and ownership isolation are the core value of this
feature and protect users' todo data from other users.

**Independent Test**: Use two distinct users with valid tokens; verify each can use todo
operations for their own records but cannot read or change the other's records.

**Acceptance Scenarios**:

1. **Given** a valid version 2.0 access token from the configured tenant with the required
   delegated permission, **When** its user performs a todo operation, **Then** the operation
   is authorized and all returned or changed todos belong to that user's `oid`.
2. **Given** a todo owned by another user, **When** the current user requests, updates, or
   deletes it, **Then** the API returns the same not-found result as for a nonexistent todo
   and does not change the other user's data.

---

### User Story 2 - Reject unauthorized requests (Priority: P1)

A person or client without valid authorization cannot read or change todo data, while health
checks remain available without a token.

**Why this priority**: The API must enforce its identity boundary consistently and avoid
exposing whether protected data exists to unauthorized callers.

**Independent Test**: Send requests to every todo operation with absent, invalid, expired,
tampered, wrong-issuer, wrong-audience, wrong-tenant, invalid-claim, and
insufficient-permission tokens; simulate signing-key discovery, fetch, and parse failures;
verify response status and format, and confirm no todo data is read or changed. Call both
health endpoints without a token.

**Acceptance Scenarios**:

1. **Given** a request to a todo operation with no token or a malformed, expired, tampered,
   wrong-issuer, wrong-audience, wrong-tenant, non-version-2.0 token, missing or invalid
   `oid`, or missing expiry, **When** the request is processed, **Then** the API returns 401
   with a safe problem response and the `WWW-Authenticate: Bearer` header, and does not read
   or change todo data.
2. **Given** a valid token from the configured tenant for the API, **When** it lacks the
   required `access_as_user` permission, **Then** the API returns 403 with a safe problem
   response and does not read or change todo data.
3. **Given** a request to `/health/live` or `/health/ready` without a token, **When** the
   health check is called, **Then** it remains accessible without authentication.
4. **Given** signing-key discovery, fetch, or parsing fails while validating a todo request,
   **When** the API cannot obtain usable signing keys, **Then** it returns a logged
   `application/problem+json` 503 response, does not log token contents, and does not read or
   change todo data; invalid tokens continue to return 401.

---

### User Story 3 - Operate and verify the authentication boundary (Priority: P2)

An operator can configure the API for the organization's tenant, and the team can verify its
authentication behavior without connecting to a live Microsoft Azure environment.

**Why this priority**: Reliable configuration, a clear API contract, and repeatable tests make
the security behavior deployable and verifiable.

**Independent Test**: Start the API with complete and incomplete authentication
configuration, inspect the contract for every todo operation, and run tests using locally
generated signed tokens.

**Acceptance Scenarios**:

1. **Given** any required tenant, API audience, or permission configuration is missing,
   **When** the API starts, **Then** startup fails with a configuration error.
2. **Given** the API contract, **When** a consumer inspects each todo operation, **Then** a
   bearer authentication scheme, 401 and 403 responses, the 401 Bearer challenge, and the
   signing-key-failure 503 response are documented.
3. **Given** todos owned by the former fixed development user, **When** the change is applied,
   **Then** those todos are deleted and no fixed development identity remains usable.
4. **Given** the authentication test suite runs in CI, **When** it verifies token handling,
   **Then** it uses locally generated signed tokens and does not require live Azure access.
5. **Given** this API-only feature is implemented but the follow-up UI sign-in feature is not
   complete and verified end to end, **When** a merge to `main` or deployment beyond local
   development is proposed, **Then** the release is blocked.

### Edge Cases

- Tokens with an invalid signature, an unsupported token version, missing or invalid `oid`,
  missing expiry, or invalid issuer, tenant, audience, or expiry are rejected with 401.
- A valid token with no delegated scope or without `access_as_user` receives 403, not 401.
- Requests using a todo identifier owned by another user receive the same not-found response
  as requests for an unknown identifier.
- Rejected requests do not trigger todo lookups or mutations, including when a requested todo
  identifier exists.
- Health endpoints remain unauthenticated even though all todo operations require a token.
- Signing-key discovery, fetch, or parse failures return 503 and are logged without token
  contents; they are not classified as invalid-token 401 responses.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every todo operation MUST require a Microsoft Entra ID access token issued by
  the configured organization's tenant for this API. `/health/live` and `/health/ready` MUST
  remain unauthenticated.
- **FR-002**: The API MUST validate each token's signature, issuer, tenant, audience, and
  expiry; the `tid` claim MUST match the configured tenant. The `oid` claim MUST be present
  and parse as a UUID. Tokens MUST be version 2.0 access tokens, with a `ver` claim equal to
  `2.0`; tokens of any other version MUST be rejected.
- **FR-003**: The API MUST require the configured delegated permission, which MUST be
  `access_as_user`. A valid token that lacks this permission MUST be rejected.
- **FR-004**: A missing, malformed, expired, tampered, wrong-issuer, wrong-audience,
  wrong-tenant, unsupported-version, missing-`oid`, invalid-`oid`, or missing-expiry token
  MUST receive HTTP 401 with `WWW-Authenticate: Bearer`. A valid token that lacks the
  required permission MUST receive HTTP 403.
- **FR-005**: Both 401 and 403 responses MUST use `application/problem+json` and MUST NOT
  reveal internal details. Authentication tokens MUST NOT be logged.
- **FR-006**: The API MUST complete authentication and permission checks before reading or
  changing todo data. A rejected request MUST NOT read or change todo data.
- **FR-007**: The API MUST identify the todo owner using the authenticated user's unique
  object identifier (`oid` claim). Every todo read or change MUST be limited to records
  owned by that identity.
- **FR-008**: A todo that does not exist and a todo owned by another user MUST produce the
  same not-found result.
- **FR-009**: The fixed development user and every authentication bypass or debug switch
  MUST be removed. Authentication MUST NOT be disabled in any environment.
- **FR-010**: As part of this change, all todos belonging to the former fixed development
  user MUST be deleted.
- **FR-011**: Tenant, API audience, and required permission MUST be supplied through
  environment configuration. The API MUST fail to start if any is missing.
- **FR-012**: The API contract MUST define bearer authentication and document 401 and 403
  responses on every todo operation, plus 503 responses for signing-key discovery, fetch, or
  parse failures; each 401 response MUST document the `WWW-Authenticate: Bearer` header.
- **FR-013**: Authentication tests MUST use locally generated signed tokens and MUST NOT
  require a live Azure environment.
- **FR-014**: Signing-key discovery, fetch, or parse failures MUST return HTTP 503 with an
  `application/problem+json` response, MUST be logged without token contents, and MUST NOT
  read or change todo data. These failures MUST NOT be reported as invalid-token 401
  responses.
- **FR-015**: This API-only authentication enforcement MUST NOT be merged to `main` or
  deployed beyond local development until the follow-up UI sign-in feature satisfies
  Constitution Principle VI and is verified end to end.

### Key Entities

- **Access token**: A signed credential issued for the API, carrying the tenant, issuer,
  audience, expiry, version, delegated permission, and user object identifier used to
  authorize a request.
- **Authenticated user**: The organization member identified by the validated token's
  unique `oid` claim.
- **Todo**: A user's record, owned by exactly one authenticated user and visible or mutable
  only by that owner.
- **Authentication configuration**: The required tenant, API audience, and delegated
  permission values supplied to the API through its environment.
- **Problem response**: A safe error response identifying an unauthorized or forbidden
  request or key-service failure without disclosing internal details.

## Out of Scope

- UI sign-in, user roles or groups, token issuing or refreshing, user profile, and sign-out
  features.
- Deployment.

## Release Gate

UI sign-in remains out of scope for this API feature and is delivered by the follow-up UI
sign-in feature. Implementing and verifying this feature on its feature branch and in local
development (Docker Compose on Docker Desktop) is permitted before the UI sign-in feature
exists. Compliance with Constitution Principle VI (MSAL sign-in in todo-ui) is mandatory
before this feature is merged to `main` or deployed anywhere beyond local development.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of todo operations reject requests without a valid version 2.0 token from
  the configured tenant and for the configured API audience.
- **SC-002**: 100% of invalid or missing-token cases return 401, and 100% of valid-token
  cases missing `access_as_user` return 403; both use the problem response format, and 401
  responses include `WWW-Authenticate: Bearer`.
- **SC-003**: Tests with two users confirm that 100% of todo reads and changes are restricted
  to the owning user's records, and another user's todo is indistinguishable from a
  nonexistent todo.
- **SC-004**: Both health endpoints are accessible without a token, and rejected todo
  requests result in zero todo data reads or changes.
- **SC-005**: Startup fails when any required authentication configuration value is absent,
  and the full authentication test suite runs without live Azure access.
- **SC-006**: No todos owned by the former fixed development user remain after the change
  is applied.
- **SC-007**: Signing-key discovery, fetch, or parse failures return a logged 503 problem
  response without token contents in logs or any todo data reads or changes.

## Assumptions

- The organization's Microsoft Entra ID API registration issues version 2.0 access tokens
  with the delegated `access_as_user` scope and a usable `oid` claim.
- A token that is otherwise signed but lacks a usable `oid` claim cannot identify a todo
  owner and is treated as an invalid token.
- Exact environment variable names are determined during planning; the configured values
  must include the tenant, API audience, and required permission.
- Locally generated test tokens use a test-only signing key and do not require live Azure
  credentials.
- Existing records for the fixed development user are not retained or migrated to another
  owner; they are deleted as requested.
