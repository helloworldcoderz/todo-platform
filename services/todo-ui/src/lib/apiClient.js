import { ApiClient, DefaultApi } from "../generated/src/index.js";

export function createTodoApiClient() {
  const apiClient = new ApiClient("");
  return new DefaultApi(apiClient);
}
