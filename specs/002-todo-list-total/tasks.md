---

description: "Implementation tasks for Todo List Total Count"
---

# Tasks: Todo List Total Count

**Input**: Design documents from `specs/002-todo-list-total/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Focused API, owner-scope integration, and OpenAPI drift coverage are included because the feature changes the list contract and must preserve owner-scoped behavior.

**Organization**: Tasks are grouped by user story so the story can be implemented and validated independently.

## Phase 1: Setup

**Purpose**: Project initialization and shared structure.

No setup tasks are needed; the todo-api service, dependencies, and test tooling already exist.

---

## Phase 2: Foundational

**Purpose**: Shared prerequisites that block user-story implementation.

- [X] T001 Update the existing `TodoList` response in `contracts/openapi.yaml` to require a non-negative integer `total`, leaving all other operations and parameters unchanged.

---

## Phase 3: User Story 1 - Navigate a Todo List (Priority: P1) - MVP

**Goal**: Return the requested owned-todo page and the total number of owned todos matching the active status and title filters in the same response.

**Independent Test**: Request pages for matching owned todos with status and title filters, including no-match and beyond-end offsets, and verify exact totals, page contents, and exclusion of other owners. Confirm the OpenAPI drift check passes.

### Tests for User Story 1

- [X] T002 [P] [US1] Extend API tests to cover filtered totals, requested page contents, zero matches, beyond-end offsets, and preservation of existing list behavior in `services/todo-api/tests/api/test_todo_list.py`.
- [X] T003 [P] [US1] Extend owner-scope integration coverage to verify another owner's matching todo is excluded from both the page and total in `services/todo-api/tests/integration/test_todo_list_owner_scope.py`.

### Implementation for User Story 1

- [X] T004 [P] [US1] Add the required non-negative `total` field to `TodoListResponse` in `services/todo-api/src/schemas/todo.py`, following `data-model.md` → `Todo List Response.total`.
- [X] T005 [P] [US1] Update `list_todos` in `services/todo-api/src/repositories/todo_repository.py` to return the matching total and requested page, sharing owner/status/search conditions and applying sort/offset/limit only to page items; follow `data-model.md` → `Todo List Response.items`, `Todo List Response.offset`, `Todo List Response.limit`, and `Todo List Response.total`.
- [X] T006 [US1] Update the list endpoint in `services/todo-api/src/api/todos.py` to return the page, existing pagination metadata, and total together, following `data-model.md` → `Todo List Response.items`, `Todo List Response.offset`, `Todo List Response.limit`, and `Todo List Response.total`.

**Checkpoint**: The list contract and application agree, totals reflect all matching owned todos before pagination, and the story's API and owner-scope tests pass independently.

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Validate the complete change and preserve project quality gates.

- [X] T007 Run the focused API, owner-scope integration, and OpenAPI drift checks, the complete pytest suite and coverage gate, plus ruff and strict mypy for `services/todo-api`; follow `specs/002-todo-list-total/quickstart.md` and ensure Docker is running for Testcontainers.

**Validation status**: The full suite passed (61 tests, 86.30% coverage); Ruff, strict mypy, and OpenAPI drift checks passed. This Windows environment required a process-local retry for Docker's ephemeral port mapping; no project workaround was committed.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No tasks; the existing service and tooling are ready.
- **Foundational (Phase 2)**: T001 updates the canonical OpenAPI contract first and blocks all application changes.
- **User Story 1 (Phase 3)**: Depends on T001; its schema and repository work can then proceed in parallel.
- **Polish (Phase 4)**: Depends on all User Story 1 tasks.

### User Story Dependencies

- **User Story 1 (P1)**: No dependency on another user story. It starts after T001 establishes the canonical contract.

### Task Dependency Graph

```text
T001
├── T002 ─┐
└── T003 ─┴──┬── T004 ─┐
             └── T005 ─┴── T006 ── T007
```

T002 and T003 can proceed in parallel after T001 because they change separate test files. T004 and T005 can proceed in parallel after both test tasks; they change separate schema and repository files. T006 depends on both. T007 runs after the complete story.

### Parallel Opportunities

- After T001 updates the contract, T002 (API tests) and T003 (owner-scope integration tests) can be worked on in parallel.
- After tests are in place, T004 (response schema) and T005 (repository count/page behavior) can proceed in parallel. T006 (endpoint response construction) follows both.
- There are no independent user stories to parallelize.

---

## Parallel Example: User Story 1

After T001 is complete, these test tasks touch separate files and can be assigned concurrently:

```text
Task: T002 Add filtered-total and pagination API tests in services/todo-api/tests/api/test_todo_list.py
Task: T003 Extend owner-scope integration coverage in services/todo-api/tests/integration/test_todo_list_owner_scope.py
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Update `contracts/openapi.yaml` first (T001).
2. In parallel, add API and owner-scope tests (T002-T003) and confirm they expose the missing total behavior.
3. Implement the response schema and repository count in parallel (T004-T005).
4. Construct the complete response in the list endpoint (T006).
5. Validate the story with API, integration, drift, lint, and type checks (T007).

### Incremental Delivery

This feature contains one user story. Deliver the contract, implementation, and test coverage as one independently verifiable increment; do not broaden the change to other API operations, authentication, or UI work.

## Format Validation

All tasks use the required unchecked checkbox, sequential task ID, applicable parallel marker, required user-story label for story-phase tasks, and an explicit repository file path.
