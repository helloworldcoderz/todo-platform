# Quickstart: Todo Web Application

## Prerequisites

- Docker Desktop running with Docker Compose support
- Node.js 22 and Corepack enabled
- Git checkout with the repository's committed OpenAPI contract

## Install and Validate the UI

From `services/todo-ui/`:

```powershell
corepack enable
corepack yarn install --immutable
corepack yarn generate:client
git diff --exit-code -- src/generated/
corepack yarn lint
corepack yarn format:check
corepack yarn test:coverage
corepack yarn build
```

CI runs the same Yarn install, ESLint, Prettier, coverage, generated-client
freshness, and production-build checks. The generated output in
`src/generated/` is committed and must remain unchanged after regeneration.

Expected outcomes: dependency installation respects the committed lockfile; client
generation matches the contract; lint and format checks pass; Vitest reports at least 70%
coverage; and Vite creates a production build.

## Run the Full Local Stack

From the repository root:

```powershell
docker compose up --build
```

Open `http://localhost:8080`. The UI is served by nginx, which forwards `/v1` requests to
todo-api. PostgreSQL, todo-api, and todo-ui run in the Compose environment. The app uses the
single development user and has no sign-in screen.

## Run the Vite Development Server

Start PostgreSQL and todo-api through Compose, then run from `services/todo-ui/`:

```powershell
corepack yarn dev
```

Open the Vite URL printed in the terminal. Requests under `/v1` must be forwarded through
the Vite proxy to todo-api; browser requests remain same-origin relative paths.

## Validation Scenarios

1. Create more than 10 todos with different titles, statuses, and update times. Confirm the
   default ordering, page size, total count, and previous/next behavior.
2. Combine title search, status filtering, sort field, and direction. Refresh the browser,
   use back/forward, and open a copied URL to verify view restoration.
3. Create and edit todos at the 50/100 character limits; verify blank values and API errors
   keep the dialog open with drafts intact.
4. Change status and delete todos. Confirm errors do not appear successful and deleting the
   only row on a later page moves back one page.
5. Test first-visit theme behavior with both operating-system preferences, toggle the theme,
   reload, and confirm only the theme preference is persisted.
6. Use keyboard navigation and verify labels, dialog controls, and contrast in both themes.

## GitHub Actions Checks

The workflow must run the API's existing validation unchanged and add the UI ESLint,
Prettier, Vitest coverage, generated-client freshness, and production-build checks.
