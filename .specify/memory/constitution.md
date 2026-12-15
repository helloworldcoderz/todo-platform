<!--
Sync Impact Report:
- Version change: 1.0.1 → 1.1.0
- Modified principles:
  - I. Independent, Data-Owned Microservices: scope expanded to todo-api and todo-ui;
    UI data access is restricted to the API.
- Added principles: VI. Contract-Consumer UI.
- Added sections: UI toolchain under Technology and Architecture Constraints; UI testing and
  packaging under Quality and Delivery.
- Removed sections: none.
- Follow-up TODOs: none.
-->
# Todo Platform Constitution

## Core Principles

### I. Independent, Data-Owned Microservices
The Todo Platform MUST use independently deployable services. Each data-owning service MUST
own its data store. Services MUST communicate only through HTTP APIs and MUST NOT share
databases, schemas, or persistence access. The in-scope services are `services/todo-api/`
and `services/todo-ui/`; auth-service remains a separate future service. todo-api MUST own
its PostgreSQL database. todo-ui MUST obtain business data only through todo-api's HTTP API
and MUST NOT access its database or persistence directly.

### II. Contract-First API Development
`contracts/openapi.yaml` is the source of truth for all API changes. API changes MUST begin
with an OpenAPI contract update, followed by hand-written Pydantic models and routes that
match it. Generated application output MUST match the committed OpenAPI file in CI. Public
URLs MUST use the `/v1` prefix, plural nouns, and standard HTTP status codes. Offset/limit
pagination is required for list endpoints, with default and maximum limits defined in the spec.
Errors MUST use RFC 7807 `application/problem+json` responses.

### III. Quality-Gated Delivery
Tests MUST cover both behavior and integration. The CI suite MUST enforce at least 70%
test coverage, migrations against an empty PostgreSQL database, and an OpenAPI drift check.
Code MUST pass ruff, strict mypy, pytest, coverage, OpenAPI, and migration validation before
merge.

### IV. Transactional and Owner-Scoped Data
PostgreSQL is the sole persistence layer. SQLAlchemy 2.0 async with asyncpg MUST be used,
and every schema change MUST be delivered through Alembic migrations. Every table MUST use
UUID primary keys plus `created_at` and `updated_at`. Every todo MUST store `owner_id`, and
every todo query MUST be scoped by it. The `(owner_id, created_at)` index is required.
Multi-step writes MUST execute within one transaction. No service other than todo-api MAY
connect directly to the todo-api database.

### V. Identity Boundary and Operational Transparency
All user identity MUST enter todo-api through the single `get_current_user` dependency and
MUST NOT come from route-local or model-local sources. Until auth-service exists,
`get_current_user` MUST return the fixed development user. Authentication MUST later validate
JWTs issued by auth-service, and public deployment MUST NOT occur before authentication
exists. todo-api MUST emit structured JSON logs and expose `/health/live` and `/health/ready`;
the ready endpoint MUST verify database availability.

### VI. Contract-Consumer UI
todo-ui MUST be a desktop single-page application built with React, JavaScript ES modules,
Vite, Yarn 4 enabled through Corepack, and Tailwind CSS. Its API client MUST be generated from
`contracts/openapi.yaml`; generated code MUST NOT be edited by hand, and CI MUST fail when the
generated client is out of date.

The UI MUST call todo-api through a same-origin `/v1` path, using a Vite proxy during
development and an nginx reverse proxy in the UI container. The API base address MUST NOT be
hard-coded. todo-api's CORS configuration MUST NOT be changed to accommodate todo-ui.
todo-api is the only source of business data; persistent browser storage MUST be limited to UI
preferences, such as the theme. The UI MUST enforce the same input limits as the API for
immediate feedback, while the API remains authoritative.

The UI MUST provide light and dark themes. On first visit it MUST follow the operating-system
theme; users MUST be able to switch themes, and their choice MUST be remembered. Mobile
layouts are not required. The UI MUST use semantic HTML, keyboard-usable controls, labeled
form fields, and readable contrast in both themes. Authentication remains out of scope until
auth-service exists, and todo-ui MUST NOT be deployed publicly before then.

## Technology and Architecture Constraints

The todo-api service MUST target Python 3.12 or newer and use FastAPI and Pydantic v2.
Each future Python service MUST have its own `pyproject.toml` under
`services/<service>/` in the monorepo. todo-api dependency management MUST use uv, linting and
formatting MUST use ruff, and type checking MUST use mypy in strict mode.

todo-ui MUST use React, JavaScript ES modules, Vite, Yarn 4 enabled through Corepack, and
Tailwind CSS. UI linting and formatting MUST use ESLint and Prettier. Local PostgreSQL MUST run
through Docker Compose. All configuration, including secrets such as database credentials,
MUST come from environment configuration. Secrets MUST NOT be committed to the repository.

## API and Data Contracts

todo-api MUST own a PostgreSQL database that no other service connects to directly.
Microservices MUST not communicate through shared datastores. API contracts MUST remain
versioned in `contracts/openapi.yaml`, and hand-written route and model implementation MUST
match that contract. Pagination, status codes, and problem responses MUST follow the committed
contract exactly.

## Quality and Delivery

todo-api testing MUST use pytest unit tests and API tests against real PostgreSQL through
testcontainers. Alembic migrations MUST be testable against an empty database. CI MUST run in
GitHub Actions and include ruff, strict mypy, pytest with coverage, OpenAPI drift detection,
and migration tests. todo-api production packaging MUST include a Dockerfile.

todo-ui unit and component tests MUST use Vitest and React Testing Library, with at least 70%
coverage enforced in CI. GitHub Actions MUST run ESLint and Prettier checks, UI tests with
coverage, the generated-client freshness check, and a production build. End-to-end browser
tests are not required.

todo-ui MUST ship as a multi-stage Docker image with a Node build stage and nginx serving the
static files. Docker Compose MUST run PostgreSQL, todo-api, and todo-ui together for local use
on Docker Desktop. Kubernetes, Helm, and AKS deployment are out of scope until a later
specification.

## Governance

This constitution supersedes local coding practices and conflicting repository guidance.
All pull requests and reviews MUST verify compliance with these principles. Amendments require
a documentation change, recorded rationale, and an updated constitution version. The
ratification date remains fixed unless the constitution is formally replaced.

Version changes MUST follow semantic versioning: MAJOR for incompatible governance or
principle removals or redefinitions, MINOR for a new or materially expanded principle or
section, and PATCH for clarifications or non-semantic refinements. A compliance review MUST
precede merge and MUST identify intentional exceptions explicitly.

**Version**: 1.1.0 | **Ratified**: 2026-12-13 | **Last Amended**: 2026-12-15
