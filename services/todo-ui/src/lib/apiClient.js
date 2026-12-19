import { ApiClient, DefaultApi } from "../generated/src/index.js";

const BEARER_AUTH = "BearerAuth";
let authSession = null;

/** Registers the sign-in coordinator used for every protected request. */
export function setAuthSession(session) {
  authSession = session;
}

export function getAuthSession() {
  return authSession;
}

/**
 * The generated client only accepts a synchronous token, so the token is attached here:
 * before each protected call a fresh token is acquired and passed as a header argument
 * (never stored on the shared `authentications` object). 401 and 403 responses are handed
 * to the sign-in coordinator; every other error passes through unchanged.
 */
export class AuthenticatedApiClient extends ApiClient {
  async callApi(
    path,
    httpMethod,
    pathParams,
    queryParams,
    headerParams,
    formParams,
    bodyParam,
    authNames,
    ...rest
  ) {
    const protectedCall =
      Array.isArray(authNames) && authNames.includes(BEARER_AUTH);
    if (!protectedCall) {
      return super.callApi(
        path,
        httpMethod,
        pathParams,
        queryParams,
        headerParams,
        formParams,
        bodyParam,
        authNames,
        ...rest,
      );
    }

    const session = authSession;
    if (!session) throw new Error("Sign-in is not initialized");

    const token = await session.getAccessToken();
    try {
      const result = await super.callApi(
        path,
        httpMethod,
        pathParams,
        queryParams,
        { ...headerParams, Authorization: `Bearer ${token}` },
        formParams,
        bodyParam,
        authNames,
        ...rest,
      );
      session.markRequestSucceeded();
      return result;
    } catch (error) {
      if (error?.status === 401) return session.handleUnauthorized();
      if (error?.status === 403) session.handleForbidden();
      throw error;
    }
  }
}

export function createTodoApiClient() {
  return new DefaultApi(new AuthenticatedApiClient(""));
}
