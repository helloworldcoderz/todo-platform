# Research: Todo Web Application

## OpenAPI JavaScript Client Generation

**Decision**: Use an explicitly version-tagged (never `latest`) official
`openapitools/openapi-generator-cli` Docker image to generate the JavaScript client from
`contracts/openapi.yaml`. A single script in `services/todo-ui/scripts/` backs
`yarn generate:client` and is used by both developers and CI. Commit generated output
under `services/todo-ui/src/generated/`; use promise-based operations and never edit
generated files by hand. CI runs the same command and fails if regeneration changes the
committed output. Exclude `src/generated/` from ESLint, Prettier, and coverage.

**Rationale**: The repository already has a committed OpenAPI 3.1 contract, and the generator
documents a stable JavaScript client target and promise-based operations. Running the
generator in its official container pins the generation toolchain without requiring Java
on developer or CI hosts. One shared script keeps local generation and CI drift checking
consistent.

**Alternatives considered**:

- Hand-written fetch wrappers: rejected because the constitution requires a generated client
  and a CI check for drift.
- TypeScript-only client generators: rejected because the UI is required to use JavaScript
  ES modules.
- Runtime-only API construction: rejected because it does not provide committed generated
  code for the required freshness check.

**Early implementation task**: Run the pinned generator against the current OpenAPI 3.1
contract and verify the output bundles in Vite before building UI features. Confirm that
the list response has the `total` field declared by `TodoList` in
`contracts/openapi.yaml`, that generated requests use relative `/v1` paths, and that no API
host is embedded. Keep any module-format or Vite interoperability settings in the
generation/build pipeline, not in generated files.

**Fallback**: If the pinned generator cannot process the OpenAPI 3.1 contract, generate a
deterministic OpenAPI 3.0.3 compatibility projection from the committed contract and verify
its paths, operations, parameters, and schemas against the source before generation. Never
edit or downgrade the committed contract. If the projection cannot preserve the contract,
select a pinned Dockerized JavaScript generator that supports it and repeat the Vite
bundling check.

## UI Runtime and Service Integration

**Decision**: Keep browser requests relative to `/v1`. Configure Vite's development proxy to
forward that path to the local todo-api, and configure nginx to forward `/v1` to the
`todo-api` Compose service. Keep the API base address out of application code.

**Rationale**: This preserves same-origin browser requests in both environments, avoids API
CORS changes, and allows the container network to resolve the API by its Compose service name.

**Alternatives considered**:

- A browser-configured absolute API URL: rejected because the constitution forbids a hard-coded
  API base address and requires same-origin requests.
- Direct browser access to the API container port in the production Compose setup: rejected
  because it bypasses the required nginx reverse proxy.

## State and Validation

**Decision**: Represent page, search, status, sort field, and sort direction in
`URLSearchParams`; synchronize user changes and browser back/forward navigation with the
browser History API (`pushState`/`popstate`), without a router library. Keep only the
explicit theme choice in persistent browser storage. Fetch list and mutation data with the
generated client from React hooks. Use `TodoList.total` to calculate page count and disable
navigation.

**Rationale**: URL state supports refresh, browser history, and shareable views without
persisting business data. The API contract already supplies total matching count, a maximum
page size of 10, and the filtering and sorting parameters. The `TodoList` schema in
`contracts/openapi.yaml` names the count field `total`.

**Alternatives considered**:

- Persisting list results or filters in local storage: rejected because business data must
  remain API-owned and list state belongs in the address.
- Fetching all todos and filtering in the browser: rejected because it would bypass the
  API's filtering, search, sort, pagination, and total-count behavior.

## Quality and Delivery

**Decision**: Use Vitest and React Testing Library for unit/component tests; enforce 70%
coverage excluding generated client files, alongside ESLint and Prettier checks that also
exclude `src/generated/`, generated-client freshness, and a production build in GitHub
Actions. Build a multi-stage UI image with a Node build stage and nginx runtime.

Compose runs PostgreSQL, todo-api, and todo-ui. Configure PostgreSQL with
`POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` from environment configuration;
pass todo-api `TODO_API_DATABASE_URL` constructed with those values and the PostgreSQL
Compose hostname. Keep local-only values in an ignored `.env` file and provide a safe
`.env.example`. A one-shot migration service waits for PostgreSQL's `pg_isready` health
check and runs `uv run alembic upgrade head`; todo-api waits for successful migration
completion. Its container health check polls `/health/ready`, which checks database
availability. The todo-api image must include `alembic.ini` as well as `src/` so the
migration command works. The todo-ui service waits for todo-api's health status before
starting.

**Rationale**: These checks and packaging choices are required by the project constitution and
fit the repository's existing GitHub Actions and Compose delivery model.

**Alternatives considered**:

- End-to-end browser tests: out of scope for this feature.
- Kubernetes or Helm: out of scope until a later specification.

## Sources

- OpenAPI Generator, JavaScript generator documentation:
  <https://openapi-generator.tech/docs/generators/javascript>
- OpenAPI Generator, Docker usage:
  <https://openapi-generator.tech/docs/installation#docker>
- Existing API contract: `contracts/openapi.yaml`.
- Project governance: `.specify/memory/constitution.md` version 1.1.0.
