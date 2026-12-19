const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NIL_GUID = "00000000-0000-0000-0000-000000000000";
const SCOPE = /^[a-z][a-z0-9+.-]*:\/\/\S+\/[^\s/]+$/i;

function isGuid(value) {
  return typeof value === "string" && GUID.test(value) && value !== NIL_GUID;
}

function isScope(value) {
  return typeof value === "string" && SCOPE.test(value);
}

const FIELDS = [
  ["tenantId", "TODO_UI_TENANT_ID", isGuid],
  ["clientId", "TODO_UI_CLIENT_ID", isGuid],
  ["apiScope", "TODO_UI_API_SCOPE", isScope],
];

/**
 * Reads and validates the runtime configuration written to /config.js when the
 * container starts. Problems name the environment variable, never its value.
 */
export function readRuntimeConfig(
  source = typeof window === "undefined"
    ? undefined
    : window.__TODO_UI_CONFIG__,
) {
  const input = source && typeof source === "object" ? source : {};
  const problems = FIELDS.filter(
    ([key, , isValid]) => !isValid(input[key]),
  ).map(([, variable]) => `${variable} is missing or invalid`);

  if (problems.length > 0) return { ok: false, problems };

  return {
    ok: true,
    config: {
      tenantId: input.tenantId,
      clientId: input.clientId,
      apiScope: input.apiScope,
    },
  };
}
