# Contract: todo-ui Runtime Configuration

This contract covers the environment variables the todo-ui container accepts and the
browser-side file generated from them. It defines no HTTP API; `contracts/openapi.yaml`
does not change.

## Environment variables

| Variable | Required | Format | Example (placeholder only) |
|---|---|---|---|
| `TODO_UI_TENANT_ID` | Yes | GUID of the organization's Entra tenant (the same tenant as `TODO_API_TENANT_ID`) | `00000000-0000-0000-0000-000000000000` |
| `TODO_UI_CLIENT_ID` | Yes | Application (client) ID of the `todo-ui` SPA registration | `00000000-0000-0000-0000-000000000000` |
| `TODO_UI_API_SCOPE` | Yes | Full delegated scope of the `todo-api` registration | `api://00000000-0000-0000-0000-000000000000/access_as_user` |

- There is no client secret, and none is accepted.
- Committed files contain placeholders only:
  - `.env.example` lists all three with the all-zero GUID. The UI rejects the all-zero GUID,
    so copying the example unchanged shows the configuration error screen instead of a
    confusing Microsoft error.
  - `.env` (gitignored) holds real values for local use.
- `compose.yaml` passes the variables through to the `todo-ui` service and fails fast when
  one is unset:

  ```yaml
  TODO_UI_TENANT_ID: ${TODO_UI_TENANT_ID:?TODO_UI_TENANT_ID is required}
  TODO_UI_CLIENT_ID: ${TODO_UI_CLIENT_ID:?TODO_UI_CLIENT_ID is required}
  TODO_UI_API_SCOPE: ${TODO_UI_API_SCOPE:?TODO_UI_API_SCOPE is required}
  ```

## Generated file: `GET /config.js`

The file is produced when the container starts by `/docker-entrypoint.d/40-todo-ui-config.sh`
(nginx image), and in development by the Vite dev plugin. The body has exactly this shape:

```js
window.__TODO_UI_CONFIG__ = {"tenantId":"<value or empty>","clientId":"<value or empty>","apiScope":"<value or empty>"};
```

- **Headers**: `Content-Type: application/javascript` and `Cache-Control: no-store`.
- **Load order**: `index.html` includes `<script src="/config.js"></script>` before
  `<script type="module" src="/src/main.jsx">`.
- **Safety**:
  - The writer copies a value only if it matches `^[A-Za-z0-9._:/-]+$`; otherwise it writes
    `""`.
  - It logs the names of missing or rejected variables to the container log, never their
    values.
  - It never fails container start, because the UI owns the error presentation.
- The file contains identifiers only. Tenant ID, client ID, and scope are public values for
  a public client; none is a secret.

## Browser-side validation (`src/config/runtimeConfig.js`)

| Field | Rule |
|---|---|
| `tenantId` | Matches `^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$` (case-insensitive) and is not the all-zero GUID |
| `clientId` | Same as `tenantId` |
| `apiScope` | Matches `^[a-z][a-z0-9+.-]*://\S+/[^\s/]+$` (case-insensitive) |

If `window.__TODO_UI_CONFIG__` is missing, or any field fails, the app renders the
**configuration error screen**:

- Heading: "Sign-in is not configured".
- A list of the affected variable names, for example "TODO_UI_CLIENT_ID is missing or
  invalid".
- No MSAL instance is created and no todo request is made.
