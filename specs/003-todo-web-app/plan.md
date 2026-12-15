# Implementation Plan: Todo Web Application

**Branch**: `003-todo-web-app` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

## Summary

Build a desktop React single-page application in `services/todo-ui/` that consumes the
existing todo API through a generated JavaScript client. Keep list state in the URL, todo
business data in the API, and the theme preference as the only persisted browser setting.
Serve the production build through nginx and add the UI to the existing Docker Compose
environment without changing API behavior or its OpenAPI contract.

## Technical Context

**Language/Version**: JavaScript ES modules; Node.js 22 for UI tooling and builds

**Primary Dependencies**: React, Vite, Tailwind CSS, Yarn 4 via Corepack, a pinned OpenAPI
Generator JavaScript client from its official Docker image, Vitest, React Testing Library,
ESLint, Prettier

**Storage**: Todo data remains in todo-api/PostgreSQL. The browser persists only the
explicit light/dark theme preference; list state is encoded in the URL.

**Testing**: Vitest and React Testing Library with at least 70% coverage excluding
`src/generated/`; ESLint and Prettier checks excluding `src/generated/`;
generated-client freshness check; production build; Docker Compose smoke validation

**Target Platform**: Desktop browsers; local Docker Desktop development and containerized
nginx delivery

**Project Type**: React single-page web application consuming an existing HTTP API

**Performance Goals**: Render at most 10 todos per request/page and apply title search
after a 300 ms pause. No additional response-time target is specified.

**Constraints**: Same-origin `/v1` requests through Vite in development and nginx in the
container; no hard-coded browser API base URL; generated client output is never hand-edited;
no authentication, public deployment, mobile layout, E2E suite, or API/data-model changes.

**Scale/Scope**: One desktop page, one development user, todo list/create/edit/status/delete
flows, light/dark themes, and URL-restorable list state.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Independent, Data-Owned Microservices**: Pass. The UI is an independent service
  and gets all business data from todo-api; it does not access PostgreSQL.
- **II. Contract-First API Development**: Pass. No API change is planned. The committed
  OpenAPI contract remains the source for the generated UI client.
- **III. Quality-Gated Delivery**: Pass. Existing API quality checks remain intact; the
  UI adds its required lint, format, test/coverage, generated-client, and build checks.
- **IV. Transactional and Owner-Scoped Data**: Pass. No data or persistence changes are
  planned; existing owner scoping remains authoritative in todo-api.
- **V. Identity Boundary and Operational Transparency**: Pass. The UI uses the existing
  development identity without adding authentication and remains unavailable for public
  deployment before auth-service exists.
- **VI. Contract-Consumer UI**: Pass. The selected stack, same-origin proxying, theme-only
  browser persistence, API-aligned input limits, accessible controls, Docker/nginx delivery,
  and local Compose integration satisfy the principle.

No constitution violations or exceptions are required.

## Implementation Sequence and Integration Decisions

The first implementation task MUST generate a client from the current
OpenAPI 3.1 contract and prove the generated output bundles in Vite before UI feature
work begins. Developers and CI MUST use the same `yarn generate:client` command, backed
by one script that invokes an explicitly version-tagged (never `latest`) official
`openapitools/openapi-generator-cli` Docker image. CI then verifies that regeneration
leaves no changes in the committed generated output. `src/generated/` MUST be excluded
from ESLint, Prettier, and coverage.

The client-generation smoke test MUST confirm that the generated list response exposes
`TodoList.total`, matching `contracts/openapi.yaml`. If the pinned generator cannot
process the OpenAPI 3.1 contract, use a deterministic OpenAPI 3.0.3 compatibility
projection generated from the committed contract and verify its operations and schemas
against the source. Do not weaken or edit the committed contract to satisfy the generator;
if a lossless projection is not possible, select a pinned Dockerized JavaScript generator
that supports the contract before continuing.

List state MUST be read and written using `URLSearchParams` and the browser History API;
do not add a routing library. React hooks MUST use the generated client for list requests
and mutations.

Compose MUST run PostgreSQL, todo-api, and todo-ui. Configure PostgreSQL with
`POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` from environment configuration;
pass todo-api `TODO_API_DATABASE_URL` using those values and the PostgreSQL Compose
hostname. Local-only values belong in an ignored `.env` file with a safe `.env.example`
template. Run `uv run alembic upgrade head` as a one-shot migration service after
PostgreSQL's `pg_isready` health check succeeds; start todo-api only after that service
completes successfully. The todo-api container health check MUST poll
`http://127.0.0.1:8000/health/ready`, which verifies database availability. The UI service
MUST wait for todo-api's Compose health status before starting.

## Project Structure

### Documentation (this feature)

```text
specs/003-todo-web-app/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── todo-ui-api.md
└── tasks.md
```

### Source Code (repository root)

```text
services/
├── todo-api/                       # Existing API; Dockerfile gains migration config
└── todo-ui/
    ├── src/
    │   ├── app/
    │   ├── components/
    │   ├── features/todos/
    │   ├── generated/               # Generated from contracts/openapi.yaml
    │   ├── lib/
    │   └── styles/
    ├── tests/
    ├── scripts/
    │   └── generate-client.mjs
    ├── nginx/
    ├── Dockerfile
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── yarn.lock

contracts/
└── openapi.yaml                     # Existing API contract; unchanged

compose.yaml                         # Extend with todo-api and todo-ui
.github/workflows/ci.yaml            # Extend with UI quality and build checks
```

**Structure Decision**: Add `services/todo-ui/` beside `services/todo-api/`, keeping UI
dependencies, tests, Docker packaging, and nginx configuration within the service. Preserve
todo-api behavior and its contract; make only the Dockerfile change needed to run Alembic
from the Compose migration service. Keep the contract at the repository root and extend the
root Compose and CI definitions to include the UI service.

## Complexity Tracking

No constitution violations require justification.
