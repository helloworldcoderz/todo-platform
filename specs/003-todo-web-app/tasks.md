# Tasks: Todo Web Application

**Input**: Design documents from `specs/003-todo-web-app/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`,
`quickstart.md`

**Tests**: Vitest and React Testing Library tasks are included because the project
constitution requires UI tests and at least 70% coverage in CI. Tests are grouped with
their user stories; no end-to-end browser tests are included.

**Organization**: Tasks are grouped by user story so each feature increment can be
implemented and validated independently after shared infrastructure is ready.

**API error contract limitation**: `contracts/openapi.yaml` defines
`application/problem+json` with `type`, `title`, `status`, `detail`, and `instance`, but
does not define field names or a field-error collection. The UI can display the problem
message at form level; reliable field-specific API errors require a future contract/API
change. Do not infer field names from the free-form `detail` string.

## Phase 1: Setup

**Purpose**: Initialize the UI service and its required quality tooling.

- [X] T001 Create the React/Vite/Tailwind JavaScript ES-module service with Yarn 4 via Corepack, pinned `packageManager`, Node 22 in `.node-version`, `nodeLinker: node-modules` in `services/todo-ui/.yarnrc.yml`, and baseline scripts in `services/todo-ui/package.json`; add the app entry, Tailwind stylesheet with class-driven dark mode, and required ignores for UI `node_modules`, build output, coverage, and Yarn install state while preserving existing rules in `.gitignore`, `services/todo-ui/index.html`, `services/todo-ui/src/main.jsx`, `services/todo-ui/src/App.jsx`, `services/todo-ui/src/styles.css`, and `services/todo-ui/vite.config.js`; keep `yarn.lock` committed and do not ignore `src/generated/`
- [X] T002 [P] Configure ESLint and Prettier for the UI, excluding generated client code in `services/todo-ui/eslint.config.js`, `services/todo-ui/prettier.config.js`, and `services/todo-ui/.prettierignore`
- [X] T003 [P] Configure Vitest and React Testing Library with the 70% coverage threshold and `src/generated/` excluded in `services/todo-ui/vitest.config.js` and `services/todo-ui/tests/setup.js`

## Phase 2: Foundational

**Purpose**: Complete client generation, service routing, shared feedback, and container
integration before feature work begins.

- [X] T004 Implement `yarn generate:client` in `services/todo-ui/package.json` and `services/todo-ui/scripts/generate-client.mjs` as a cross-platform Node wrapper invoking an explicitly pinned official `openapitools/openapi-generator-cli` Docker image; generate the client from `contracts/openapi.yaml` into `services/todo-ui/src/generated/`, and use the OpenAPI 3.0.3 projection fallback from `specs/003-todo-web-app/research.md` if direct OpenAPI 3.1 generation fails, without changing the source contract
- [X] T005 Configure the Vite `/v1` development proxy and generated-client import for relative same-origin requests; set the proxy target from a config value or environment variable that defaults to the local API address; prove the client bundles in Vite and verify the browser bundle contains no API host in `services/todo-ui/vite.config.js` and `services/todo-ui/src/lib/apiClient.js`
- [X] T006 Extend `compose.yaml` and `.env.example` with PostgreSQL, todo-api, one-shot Alembic migration, and todo-ui services; publish todo-ui on host port `8080`; configure `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `TODO_API_DATABASE_URL`, wait for PostgreSQL `pg_isready`, run `uv run alembic upgrade head`, gate todo-api on migration success, health-check `/health/ready`, and gate todo-ui on todo-api health. Confirm `uv` is installed and Alembic remains a runtime dependency under `uv sync --no-dev`; copy `alembic.ini` into the API image and verify migration startup using `services/todo-api/Dockerfile` and `services/todo-api/pyproject.toml`
- [X] T007 [P] Add the multi-stage Node-build/nginx runtime and nginx static-file plus `/v1` reverse-proxy configuration in `services/todo-ui/Dockerfile` and `services/todo-ui/nginx/default.conf`
- [X] T008 After T007, run `docker compose up --build -d` and verify `curl -fsS http://localhost:8080/v1/todos` through nginx returns the todo API list response (`items` and `total`); record/fix routing or readiness failures in `compose.yaml` and `services/todo-ui/nginx/default.conf`
- [X] T009 Add a generated-client contract check comparing generated Todo and list model fields with `specs/003-todo-web-app/data-model.md`; assert UI-used `Todo.id`, `title`, `description`, `status`, `created_at`, `updated_at`, and list `items`, `offset`, `limit`, `total` (including `TodoList.total`) in `services/todo-ui/tests/generated-client-contract.test.js`
- [X] T010 [P] Implement a shared `application/problem+json` parser for `title`, `detail`, and `status` and return a field-error map only when the payload has explicit field identifiers; because the current contract lacks them, expose current API validation failures as form-level messages and document the limitation in `services/todo-ui/src/lib/problemDetails.js` and `services/todo-ui/tests/lib/problemDetails.test.js`
- [X] T011 [P] Create a reusable accessible success/confirmation message component with an appropriate live region for save and delete confirmations in `services/todo-ui/src/components/ConfirmationMessage.jsx`

**Checkpoint**: Client generation and Vite bundling pass; model shape is checked; the
Compose smoke test reaches todo-api through nginx; shared feedback and service dependencies
are ready. No todo feature work starts before these checks pass.

## Phase 3: User Story 1 - Browse and Navigate Todos (Priority: P1)

**Goal**: Present a searchable, filterable, sortable, paginated todo list whose current
view is restored from the address.

**Independent Test**: Provide more than 10 todos with varied titles, statuses, and update
times. Verify the default order, combined query state, exact page and `total`, previous/
next states, URL restoration, distinct empty states, loading, retry, and stale-search
handling.

### Implementation

- [X] T012 [P] [US1] Implement `URLSearchParams` parsing/writing, History API `pushState`/`popstate`, default normalization, page reset, and the 300 ms search debounce in `services/todo-ui/src/features/todos/useListViewState.js`; resolve `List View State.page`, `search`, `status`, `sort`, `order`, and `page size` from `specs/003-todo-web-app/data-model.md`
- [X] T013 [P] [US1] Implement a React list hook using the generated client for list requests, translating page state to API query parameters and exposing loading/error/retry state while ignoring stale responses in `services/todo-ui/src/features/todos/useTodoList.js`; resolve `Todo List Response.items`, `offset`, `limit`, `total` and `List View State.status`, `search`, `sort`, `order` from `specs/003-todo-web-app/data-model.md`
- [X] T014 [P] [US1] Implement accessible todo rows with title, description, status, local-time updated value, and callback-based status/edit/delete controls in `services/todo-ui/src/features/todos/TodoRow.jsx`; resolve `Todo.id`, `title`, `description`, `status`, `created_at`, and `updated_at` from `specs/003-todo-web-app/data-model.md`
- [X] T015 [US1] Compose the app header and todo-list page with search, status filter, sort field/direction, page controls, matching total, loading/retry states, separate empty states, and a clear-filters action in `services/todo-ui/src/App.jsx`, `services/todo-ui/src/components/AppHeader.jsx`, and `services/todo-ui/src/features/todos/TodoListPage.jsx`; resolve `Todo List Response.items`, `limit`, `total` and `List View State.page`, `status`, `sort`, `order` from `specs/003-todo-web-app/data-model.md`

### Tests

- [X] T016 [US1] Add React Testing Library tests for initial URL/copy-link restoration and history/popstate, debounce and page reset, list query mapping, exact totals and pagination controls, loading/retry, empty-state distinction, keyboard-usable list controls, and stale responses in `services/todo-ui/tests/features/todos/useListViewState.test.jsx` and `services/todo-ui/tests/features/todos/TodoListPage.test.jsx`

## Phase 4: User Story 2 - Create and Edit Todos (Priority: P1)

**Goal**: Create and edit todos in one accessible dialog with client-side guidance,
preserved drafts on errors, and confirmation after successful saves.

**Independent Test**: Create a valid todo, edit it, and verify counters, blank-value
validation, API error retention, successful dialog close, list refresh, and confirmation.

### Implementation

- [X] T017 [P] [US2] Implement the reusable accessible create/edit dialog, defaults, field errors, and character counters in `services/todo-ui/src/features/todos/TodoDialog.jsx`; apply the canonical rules in `specs/003-todo-web-app/data-model.md` for `Todo Draft.title`, `Todo Draft.description`, and `Todo Draft.status`
- [X] T018 [P] [US2] Implement a React save hook that calls generated create/update operations, exposes pending/problem state, preserves form values on failure, refreshes the list on success, and handles edit 404 responses as unavailable todos in `services/todo-ui/src/features/todos/useSaveTodo.js`; resolve `Todo Draft.title`, `Todo Draft.description`, and `Todo Draft.status` from `specs/003-todo-web-app/data-model.md`
- [X] T019 [US2] Connect New todo and row Edit controls to the shared dialog and save hook; close and show `ConfirmationMessage` only after success; keep the dialog and draft open with a form-level problem message on create/edit API errors except edit 404, which closes the dialog, shows a clear "no longer exists" message, and refreshes the list in `services/todo-ui/src/features/todos/TodoListPage.jsx`, `services/todo-ui/src/App.jsx`, and `services/todo-ui/src/features/todos/TodoRow.jsx`

### Tests

- [X] T020 [US2] Add tests for create/edit validation, counters, API error retention, edit 404 dialog closure, "no longer exists" message, list refresh, successful save, dialog close, confirmation, labeled fields, and keyboard dialog controls in `services/todo-ui/tests/features/todos/TodoDialog.test.jsx` and `services/todo-ui/tests/features/todos/useSaveTodo.test.js`

## Phase 5: User Story 3 - Change Status and Delete Todos (Priority: P2)

**Goal**: Change status from a row and permanently delete a todo only after confirmation,
with accurate error handling and page correction.

**Independent Test**: Change a status, cancel one deletion, confirm another, and verify
errors do not appear successful and deleting the only row on a later page moves back one
page.

### Implementation

- [X] T021 [P] [US3] Implement the quick-status mutation hook using the generated client; show the new status only on success and report unavailable todos for 404 responses in `services/todo-ui/src/features/todos/useChangeTodoStatus.js`; resolve `Todo.id` and `Todo.status` from `specs/003-todo-web-app/data-model.md`
- [X] T022 [P] [US3] Implement permanent-delete confirmation and a delete hook using the generated client, including cancel, retryable failures, and unavailable-todo handling in `services/todo-ui/src/features/todos/DeleteConfirmation.jsx` and `services/todo-ui/src/features/todos/useDeleteTodo.js`; resolve `Todo.id` from `specs/003-todo-web-app/data-model.md`
- [X] T023 [US3] Wire status and delete actions into the list; refresh after successful or 404 operations and decrement the page before refresh when deleting its sole row on a later page; show success using `ConfirmationMessage` in `services/todo-ui/src/features/todos/TodoListPage.jsx` and `services/todo-ui/src/features/todos/TodoRow.jsx`; resolve `Todo List Response.items`, `total`, and `List View State.page` from `specs/003-todo-web-app/data-model.md`

### Tests

- [X] T024 [US3] Add tests for successful and failed status changes, status retention on failure, delete confirmation/cancel, delete failure and 404 refresh, success feedback, and previous-page behavior in `services/todo-ui/tests/features/todos/useChangeTodoStatus.test.js`, `services/todo-ui/tests/features/todos/useDeleteTodo.test.js`, and `services/todo-ui/tests/features/todos/TodoRowActions.test.jsx`

## Phase 6: User Story 4 - Choose an Appearance (Priority: P2)

**Goal**: Follow the operating-system theme by default and let the user toggle and
remember a readable light or dark appearance.

**Independent Test**: Verify first-visit behavior under both operating-system preferences,
toggle the theme, reload, and confirm the explicit choice persists while controls remain
keyboard-usable and readable.

### Implementation

- [X] T025 [P] [US4] Implement a theme hook that follows `prefers-color-scheme` while `todo-ui-theme` is absent, and stores explicit `light` or `dark` values under the `todo-ui-theme` browser-storage key in `services/todo-ui/src/features/theme/useTheme.js`; resolve `Theme Preference.explicit theme` from `specs/003-todo-web-app/data-model.md`
- [X] T026 [P] [US4] Implement the accessible theme toggle and light/dark contrast tokens, configure Tailwind dark variants to follow a `dark` class on the document root, and toggle that root class from the app header in `services/todo-ui/src/components/ThemeToggle.jsx`, `services/todo-ui/src/styles/theme.css`, and `services/todo-ui/src/components/AppHeader.jsx`; keep persisted data limited to `Theme Preference.explicit theme` in `specs/003-todo-web-app/data-model.md`

### Tests

- [X] T027 [US4] Add tests for operating-system defaults with absent `todo-ui-theme`, remembered explicit `light` and `dark` values stored under `todo-ui-theme`, keyboard toggle behavior, accessible toggle naming, and readable light/dark text-background token pairs in `services/todo-ui/tests/features/theme/useTheme.test.js` and `services/todo-ui/tests/features/theme/ThemeToggle.test.jsx`

## Phase 7: Polish and Cross-Cutting Delivery

**Purpose**: Enforce UI quality gates in CI, align documentation, and validate the local
container stack.

- [X] T028 Extend `.github/workflows/ci.yaml` with the UI Node/Corepack/Yarn install, ESLint, Prettier, Vitest coverage, `yarn generate:client` plus generated-output drift check, and production build while preserving existing API checks
- [X] T029 Update `specs/003-todo-web-app/quickstart.md` to use `yarn generate:client`, document the generated-output freshness check, and describe Compose migration and health dependencies
- [X] T030 Run UI lint, format, coverage, client generation/drift, and build checks; run `docker compose config` and the Compose/nginx smoke test, correcting failures in `compose.yaml`, `services/todo-api/Dockerfile`, `services/todo-ui/Dockerfile`, and `services/todo-ui/nginx/default.conf`
- [X] T031 Visual styling pass for todo-ui using Tailwind utility classes

## Dependencies and Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: T001 first; T002 and T003 can run in parallel after T001.
- **Foundational (Phase 2)**: Depends on Setup. T004 creates the generator script; T005
  proves bundling and same-origin use. T006 and T007 configure Compose and packaging; T008
  requires both and verifies the nginx-to-API route. T009 checks generated fields. These
  checks must pass before UI feature work. T010 and T011 provide shared feedback behavior
  before stories use them.
- **User Stories (Phases 3-6)**: Depend on the Foundation checkpoint. User Story 1
  establishes the list and action-control interfaces. User Story 2 and User Story 3 depend
  on those list interfaces; User Story 3's final page integration follows User Story 2's
  shared page integration. User Story 4 depends on the shared header and can proceed in
  parallel with the dialog and row-action work after User Story 1.
- **Polish (Phase 7)**: T028 and T029 can proceed in parallel after feature implementation;
  T030 depends on both and all desired stories. T031 follows the user story implementation
  and styles the existing UI without changing its behavior.

### User Story Dependencies

- **US1 (P1)**: Starts after Foundation; no dependency on another user story.
- **US2 (P1)**: Uses the list's New/Edit entry points from US1.
- **US3 (P2)**: Uses the row and pagination interfaces from US1; final page wiring follows
  US2 to avoid concurrent edits to `TodoListPage.jsx`.
- **US4 (P2)**: Uses the app header from US1; theme behavior is otherwise independent of
  todo mutations.

### Parallel Opportunities

- Setup: T002 with T003.
- Foundation: T006, T007, T009, T010, and T011 can proceed in parallel after T001/T004;
  T008 waits for Compose and nginx setup.
- US1: T012, T013, and T014.
- US2: T017 and T018.
- US3: T021 and T022.
- US4: T025 and T026.
- Polish: T028 and T029.

## Parallel Execution Examples

### User Story 1

```text
T012: Implement URL-backed list view state
T013: Implement the generated-client list hook
T014: Implement accessible todo row
```

### User Story 2

```text
T017: Implement the create/edit dialog
T018: Implement the save hook
```

### User Story 3

```text
T021: Implement quick status mutation
T022: Implement delete confirmation and mutation
```

### User Story 4

```text
T025: Implement theme preference hook
T026: Implement toggle and theme tokens
```

## Implementation Strategy

### MVP First

1. Complete Setup and Foundation, especially generation and Vite bundling checks.
2. Complete User Story 1 and validate list pagination, search, filters, sorting, URL
   restoration, loading, errors, and empty states independently.
3. Stop for an MVP review before adding create/edit, status/delete, and theme stories.

### Incremental Delivery

1. Deliver US1 as the first independently testable app increment.
2. Add US2 create/edit and verify dialog validation and save feedback.
3. Add US3 status/delete and verify failure behavior and page correction.
4. Add US4 themes and verify operating-system defaults and persistence.
5. Complete CI, quickstart, and Compose validation.

## Format Validation

All task entries use `- [ ] T###`, use `[P]` only for independent work, include `[US#]`
for user-story tasks, and name the affected file paths.
