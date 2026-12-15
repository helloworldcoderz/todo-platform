export function parseProblemDetails(payload) {
  if (!payload || typeof payload !== "object") {
    return {
      title: "Request failed",
      detail: "An unexpected error occurred.",
      status: undefined,
      fieldErrors: {},
    };
  }

  const explicitFields = payload.fields;
  const fieldErrors =
    explicitFields &&
    typeof explicitFields === "object" &&
    !Array.isArray(explicitFields)
      ? explicitFields
      : {};

  return {
    title: typeof payload.title === "string" ? payload.title : "Request failed",
    detail: typeof payload.detail === "string" ? payload.detail : undefined,
    status: typeof payload.status === "number" ? payload.status : undefined,
    fieldErrors,
  };
}
