# Tasks: Todo Management

**Input**: Design documents from `/specs/001-todo-management/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Organization**: Tasks are grouped by user story to enable independent implementation and testing.

## Phase 1: Setup (Shared Infrastructure)

- [X] T001 Create the todo-api package structure in services/todo-api/ per specs/001-todo-management/plan.md
- [X] T002 Initialize the Python 3.12+ uv project and dependencies in services/todo-api/pyproject.toml
- [X] T003 [P] Configure ruff and strict mypy in services/todo-api/pyproject.toml
- [X] T004 Move the source-of-truth API contract from specs/001-todo-management/contracts/openapi.yaml to contracts/openapi.yaml, leaving contracts/openapi.yaml as the only copy
- [X] T005 [P] Add Docker Compose PostgreSQL configuration for local development in compose.yaml
- [X] T006 [P] Add the todo-api Dockerfile in services/todo-api/Dockerfile

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that blocks every user story.

- [X] T007 [P] Add environment variable documentation and secret-safe defaults in .env.example
- [X] T008 Create environment settings for database and service configuration in services/todo-api/src/config.py
- [X] T009 Create async SQLAlchemy engine and session lifecycle in services/todo-api/src/database.py
- [X] T010 Create the Alembic configuration and migration environment in services/todo-api/alembic.ini and services/todo-api/src/migrations/env.py
- [X] T011 Create the Todo SQLAlchemy entity in services/todo-api/src/models/todo.py, covering Todo.id, Todo.owner_id, Todo.title, Todo.description, Todo.status, Todo.created_at, and Todo.updated_at from specs/001-todo-management/data-model.md
- [X] T012 Create the initial Todo table migration with UUID keys, timestamps, status constraint, and `(owner_id, created_at)` index in services/todo-api/src/migrations/versions/
- [X] T013 Create the fixed development-user dependency in services/todo-api/src/dependencies/current_user.py
- [X] T014 Create shared Pydantic schemas and RFC 7807 problem responses in services/todo-api/src/schemas/
- [X] T015 Create the FastAPI application and `/health/live` and `/health/ready` endpoints in services/todo-api/src/app.py
- [X] T016 Add health endpoint tests for `/health/live` success and `/health/ready` success and database-unavailable responses in services/todo-api/tests/api/test_health.py
- [X] T017 Configure structured JSON logging in services/todo-api/src/logging_config.py
- [X] T018 Add shared test fixtures for real PostgreSQL testcontainers in services/todo-api/tests/conftest.py
- [X] T019 Add unit and integration test configuration with 70% coverage enforcement in services/todo-api/pyproject.toml
- [X] T020 Add OpenAPI drift and migration CI commands in .github/workflows/ci.yaml

**Checkpoint**: Foundation ready - all user stories can begin.

## Phase 3: User Story 1 - Create and View Todos (Priority: P1) - MVP

**Goal**: Create owned todos and retrieve one owned todo by identifier.

**Independent Test**: Create a valid todo and retrieve it by identifier without exposing another owner's todo.

### Tests for User Story 1

- [X] T021 [P] [US1] Add TodoCreate and TodoResponse schema unit tests in services/todo-api/tests/unit/test_todo_schemas.py
- [X] T022 [P] [US1] Add create and retrieve API tests in services/todo-api/tests/api/test_todo_create_get.py
- [X] T023 [P] [US1] Add owner-scope integration tests for create and get in services/todo-api/tests/integration/test_todo_owner_scope.py

### Implementation for User Story 1

- [X] T024 [US1] Implement owner-scoped Todo create and get repository operations in services/todo-api/src/repositories/todo_repository.py
- [X] T025 [US1] Implement TodoCreate validation for Todo.title, Todo.description, and Todo.status from data-model.md in services/todo-api/src/schemas/todo.py
- [X] T026 [US1] Implement `POST /v1/todos` in services/todo-api/src/api/todos.py
- [X] T027 [US1] Implement `GET /v1/todos/{todoId}` in services/todo-api/src/api/todos.py
- [X] T028 [US1] Add identical 404 problem responses for missing and other-owner todos in services/todo-api/src/api/todos.py

**Checkpoint**: User Story 1 is functional and independently testable.

## Phase 4: User Story 2 - Find and Organize Todos (Priority: P2)

**Goal**: List owned todos with combined pagination, filtering, search, and sorting.

**Independent Test**: Combine status, title search, sort, order, offset, and limit and verify only the matching owned page is returned.

### Tests for User Story 2

- [X] T029 [P] [US2] Add list query and validation unit tests in services/todo-api/tests/unit/test_todo_list.py
- [X] T030 [P] [US2] Add combined list API tests in services/todo-api/tests/api/test_todo_list.py
- [X] T031 [P] [US2] Add owner-scoped list integration tests in services/todo-api/tests/integration/test_todo_list_owner_scope.py

### Implementation for User Story 2

- [X] T032 [US2] Implement list query parameters for Todo.status, offset, limit, search, sort, and order in services/todo-api/src/schemas/todo.py
- [X] T033 [US2] Implement owner-scoped filtering, case-insensitive title search and sorting, sorting for created time/updated time/status, and pagination in services/todo-api/src/repositories/todo_repository.py
- [X] T034 [US2] Implement `GET /v1/todos` in services/todo-api/src/api/todos.py
- [X] T035 [US2] Add list defaults and validation for offset 0, limit 10, maximum limit 10, and negative-offset rejection in services/todo-api/src/api/todos.py

**Checkpoint**: User Stories 1 and 2 are independently functional.

## Phase 5: User Story 3 - Change or Delete Todos (Priority: P3)

**Goal**: Partially update or permanently delete owned todos.

**Independent Test**: Update only an allowed field and permanently delete a todo, with identical not-found behavior for inaccessible todos.

### Tests for User Story 3

- [X] T036 [P] [US3] Add partial-update schema unit tests in services/todo-api/tests/unit/test_todo_update.py
- [X] T037 [P] [US3] Add update and delete API tests in services/todo-api/tests/api/test_todo_update_delete.py
- [X] T038 [P] [US3] Add update/delete owner-scope integration tests in services/todo-api/tests/integration/test_todo_mutation_owner_scope.py

### Implementation for User Story 3

- [X] T039 [US3] Implement allowed-field partial updates and permanent delete operations in services/todo-api/src/repositories/todo_repository.py
- [X] T040 [US3] Implement TodoUpdate validation for Todo.title, Todo.description, and Todo.status from data-model.md, including empty-payload and client-field rejection, in services/todo-api/src/schemas/todo.py
- [X] T041 [US3] Implement `PATCH /v1/todos/{todoId}` in services/todo-api/src/api/todos.py
- [X] T042 [US3] Implement `DELETE /v1/todos/{todoId}` in services/todo-api/src/api/todos.py
- [X] T043 [US3] Add atomic update and delete transaction handling in services/todo-api/src/repositories/todo_repository.py

**Checkpoint**: All user stories are independently functional.

## Phase 6: Polish & Cross-Cutting Concerns

- [ ] T044 [P] Run and reconcile ruff formatting and lint checks for services/todo-api/
- [ ] T045 [P] Run strict mypy for services/todo-api/
- [ ] T046 [P] Run todo-api unit and integration tests with coverage for services/todo-api/tests/
- [ ] T047 [P] Write the OpenAPI drift check test in services/todo-api/tests/test_openapi_drift.py
- [ ] T048 Run the OpenAPI drift check between contracts/openapi.yaml and the todo-api app
- [ ] T049 [P] Write the migration-on-empty-database test in services/todo-api/tests/test_migrations.py
- [ ] T050 Run the migration test against an empty PostgreSQL database in services/todo-api/tests/
- [ ] T051 Update contracts/openapi.yaml and service documentation if validation reveals contract mismatches
- [ ] T052 Run the validation scenarios in specs/001-todo-management/quickstart.md

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup (Phase 1): No dependencies.
- Foundational (Phase 2): Depends on Setup and blocks every user story.
- User Stories (Phases 3-5): Depend on Foundational and may proceed in parallel after the foundation.
- Polish (Phase 6): Depends on all desired user stories being complete.

### User Story Dependencies

- User Story 1 (P1): No dependency on User Story 2 or 3.
- User Story 2 (P2): Uses the shared Todo entity and repository foundation but is independently testable.
- User Story 3 (P3): Uses the shared Todo entity and repository foundation but is independently testable.

### Within Each User Story

- Implement shared entity and schema work before repository and route work.
- Complete the story before relying on it in downstream work.

---

## Parallel Execution Examples

### User Story 1

```text
T021, T022, T023 can run in parallel.
T024 and T025 can run in parallel after the shared foundation.
T026 and T027 must be sequenced because they edit the same route file.
T028 follows route validation and 404 behavior.
```

### User Story 2

```text
T029, T030, T031 can run in parallel.
T032 and T033 can run in parallel.
T034 and T035 must be sequenced because they edit the same route file.
```

### User Story 3

```text
T036, T037, T038 can run in parallel.
T039 and T040 can run in parallel.
T041 and T042 must be sequenced because they edit the same route file.
T043 follows repository transaction behavior.
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Setup and Foundational phases.
2. Complete User Story 1.
3. Validate create and get independently.
4. Stop before User Story 2 or 3 for an MVP delivery.

### Incremental Delivery

1. Complete Setup and Foundational.
2. Add User Story 1 and validate independently.
3. Add User Story 2 and validate independently.
4. Add User Story 3 and validate independently.
5. Complete cross-cutting quality and migration checks.

## Notes

- Tasks marked [P] use separate files or have no dependency on another incomplete task.
- Every user story phase contains test, implementation, and independent validation work.
- Commit only after the relevant task or logical task group is complete.
