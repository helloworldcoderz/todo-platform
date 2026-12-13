# Implementation Plan: Todo Management

**Branch**: `001-todo-management` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

## Summary

Implement owner-scoped todo CRUD and combined list operations for todo-api. The design uses
FastAPI and Pydantic v2, async PostgreSQL persistence through SQLAlchemy and asyncpg, and
Alembic migrations. API behavior is defined in a hand-written OpenAPI contract, with identity
provided by a fixed development-user dependency until authentication exists.

## Technical Context

**Language/Version**: Python 3.12+

**Primary Dependencies**: FastAPI, Pydantic v2, SQLAlchemy 2.0 async, asyncpg, Alembic

**Storage**: PostgreSQL owned exclusively by todo-api

**Testing**: pytest unit and API tests with real PostgreSQL testcontainers

**Target Platform**: Linux containerized web service

**Project Type**: Backend microservice

**Performance Goals**: Responsive owner-scoped CRUD and list operations; no volume target is
specified in the feature request.

**Constraints**: Maximum list limit 10; title 50 characters; description 100 characters;
all configuration comes from environment; secrets are never committed.

**Scale/Scope**: One todo-api service; fixed development owner; no authentication or GUI

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

All gates pass:

- todo-api remains the only service in scope and owns an independent PostgreSQL database.
- OpenAPI is the source of truth; implementation must match the committed contract.
- Todo reads and writes are owner-scoped through `get_current_user`.
- UUID and timestamp conventions, plus Alembic migrations, are planned.
- Tests cover behavior and integration and CI enforces 70% coverage.
- Database credentials and configuration come from environment configuration.
- Helm/AKS deployment remains out of scope.

## Project Structure

### Documentation (this feature)

```text
specs/001-todo-management/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── openapi.yaml
└── tasks.md
```

### Source Code (repository root)

```text
contracts/
└── openapi.yaml

services/
└── todo-api/
    ├── pyproject.toml
    ├── src/
    │   ├── api/
    │   ├── models/
    │   ├── schemas/
    │   ├── repositories/
    │   └── migrations/
    └── tests/
        ├── unit/
        ├── api/
        └── integration/
```

**Structure Decision**: Use one independently deployable todo-api service under
`services/todo-api/`, with the source-of-truth API contract in `contracts/openapi.yaml`.
This feature does not add auth-service or gui source.

## Complexity Tracking

No constitution violations require justification.
