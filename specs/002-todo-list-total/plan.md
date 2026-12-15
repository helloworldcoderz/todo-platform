# Implementation Plan: Todo List Total Count

**Branch**: `002-todo-list-total` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

## Summary

Extend the existing owned-todo list response with a required `total` count of all owned todos matching the active status and title filters, independent of offset and limit. Update the canonical OpenAPI contract first, then align the Pydantic response model, list route, and repository query with it. Preserve all existing list behavior and verify the generated OpenAPI remains in sync.

## Technical Context

**Language/Version**: Python 3.12+

**Primary Dependencies**: FastAPI, Pydantic v2, SQLAlchemy 2.0 async, asyncpg

**Storage**: PostgreSQL; no schema or migration changes are required.

**Testing**: pytest API and integration tests against PostgreSQL via Testcontainers; existing OpenAPI drift test; ruff and strict mypy remain required quality gates.

**Target Platform**: Todo API service

**Project Type**: HTTP web service

**Performance Goals**: No new numeric latency target is defined. The list continues to return one page, with a matching-result count added to the same response.

**Constraints**: `contracts/openapi.yaml` is the source of truth and must be changed before implementation models or routes. Every count and page query must remain scoped to the current user's todos. Preserve existing filters, search, sort, offset/limit defaults and limits, and validation responses.

**Scale/Scope**: One list operation and its response contract; no database schema, other API operation, authentication, or UI changes.

## Constitution Check

**Pre-design gate**: PASS

- **Independent, Data-Owned Microservices**: The change is limited to `services/todo-api/`; no other service or database boundary changes.
- **Contract-First API Development**: The implementation sequence starts with `contracts/openapi.yaml`, followed by the hand-written schema, route, and repository changes. The existing OpenAPI drift check remains required.
- **Quality-Gated Delivery**: Add focused API and owner-scope coverage; run the existing drift check and relevant service quality checks.
- **Transactional and Owner-Scoped Data**: No schema change is needed. Both matching count and page results remain owner-scoped.
- **Identity Boundary and Operational Transparency**: The existing current-user dependency remains unchanged; no authentication or logging changes are introduced.

**Post-design gate**: PASS

- The design introduces no new service, persistence entity, schema migration, identity source, public route, or exception to the constitution.
- The contract describes the added response field; application output must match it through the existing drift check.
- Owner-scoped matching is applied before both counting and page selection.

## Phase 0: Research

See [research.md](./research.md). Repository inspection resolved the technical choices; no unresolved clarification remains.

## Phase 1: Design & Contracts

- [data-model.md](./data-model.md) defines the response value and its matching-count semantics. No database entity or migration is added.
- [contracts/todo-list-response.md](./contracts/todo-list-response.md) records the focused response contract and references the canonical OpenAPI document.
- [quickstart.md](./quickstart.md) gives the targeted validation procedure, including behavior, owner scoping, and OpenAPI drift.

### Project Structure

```text
contracts/
└── openapi.yaml                         # Canonical contract; update first

services/todo-api/
├── src/
│   ├── api/todos.py                     # Construct the response
│   ├── repositories/todo_repository.py   # Match, count, sort, and page owned todos
│   └── schemas/todo.py                  # Response model
└── tests/
    ├── api/test_todo_list.py
    ├── integration/test_todo_list_owner_scope.py
    └── test_openapi_drift.py

specs/002-todo-list-total/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/todo-list-response.md
```

**Structure Decision**: Follow the existing single-service layout. Keep the canonical contract at the repository root and make changes only in the todo-api list path and its existing tests. The feature-local contract note documents the planned response without creating a second canonical API definition.

## Implementation Sequence

1. Update `contracts/openapi.yaml` to require and describe the non-negative `total` field on the existing todo-list response. Do not change other operations or query parameters.
2. Add or update API and owner-scope integration tests for filtered totals across pages, no matches, offsets beyond the last result, owner exclusion from both count and page, and unchanged list behavior.
3. Update the hand-written todo-list response schema to match the committed contract.
4. Ensure repository matching conditions are shared by the total calculation and paginated selection; apply current-user ownership, status, and title search before counting, then preserve existing sorting and offset/limit behavior for page items.
5. Update the list route to return the page, existing pagination metadata, and the matching total.
6. Run targeted API/integration tests and the complete pytest coverage gate, including the existing OpenAPI drift check, then run service quality checks required by CI.

## Complexity Tracking

No constitution violations or additional complexity require justification.
