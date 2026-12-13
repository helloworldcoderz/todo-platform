# Phase 0 Research

## Decision: API data shapes and HTTP behavior

**Decision**: Use resource endpoints for todo collection and individual todo operations,
Pydantic request/response schemas, offset/limit query parameters, and RFC 7807 problem
responses for validation and not-found outcomes.

**Rationale**: These choices directly satisfy the contract-first, status-code, pagination,
and error-format requirements in the project constitution.

**Alternatives considered**: Generated schemas were rejected because the constitution requires
hand-written models and routes; a separate completion endpoint was rejected because the feature
uses status changes.

## Decision: Owner-scoped persistence

**Decision**: Every todo query and mutation must include the fixed development owner's identifier.
The get_current_user dependency is the only source of identity.

**Rationale**: This prevents cross-owner access and preserves the same not-found result for
nonexistent and inaccessible todos.

**Alternatives considered**: Route-level owner arguments and shared owner state were rejected
because identity must enter through one dependency.

## Decision: Query filtering and sorting

**Decision**: Combine status, title substring search, sort field/direction, offset, and limit
in one list query. Use case-insensitive title matching and created-time descending as defaults.

**Rationale**: This is the complete, testable behavior requested by the feature specification.

**Alternatives considered**: Separate list endpoints or separate search endpoints were rejected
because they do not support combined options.

## Decision: Update and delete semantics

**Decision**: Use partial updates containing only title, description, or status. Reject empty
updates and any client-controlled fields. Deletes permanently remove the todo row.

**Rationale**: Partial updates minimize payload requirements while explicit validation prevents
identity and timestamp changes.

**Alternatives considered**: Full replacement updates and a separate completion endpoint were
rejected by the feature scope.

## Decision: Testing and migration validation

**Decision**: Cover Pydantic validation and owner behavior with unit tests, and exercise HTTP
endpoints with testcontainers-backed PostgreSQL integration/API tests. Test migrations from an
empty database in CI.

**Rationale**: This verifies behavior against the real persistence engine and satisfies
constitutional quality gates.

**Alternatives considered**: Mock-only database tests were rejected because the project requires
real PostgreSQL API tests.
