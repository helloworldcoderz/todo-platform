import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClient } from "../../src/generated/src/index.js";
import {
  AuthenticatedApiClient,
  createTodoApiClient,
  getAuthSession,
  setAuthSession,
} from "../../src/lib/apiClient.js";
import { createAuthSession } from "../../src/features/auth/authSession.js";
import {
  config,
  createFakeMsal,
  flush,
  makeAccount,
} from "../features/auth/fakeMsal.js";

const TODO_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
let baseCall;

function okResponse(data = {}) {
  return Promise.resolve({ data, response: { status: 200 } });
}

function stubSession(overrides = {}) {
  return {
    getAccessToken: vi.fn(async () => "token-1"),
    handleUnauthorized: vi.fn(() => new Promise(() => {})),
    handleForbidden: vi.fn(),
    markRequestSucceeded: vi.fn(),
    ...overrides,
  };
}

const authHeaderOf = (call) => call[4].Authorization;

beforeEach(() => {
  baseCall = vi
    .spyOn(ApiClient.prototype, "callApi")
    .mockImplementation(() => okResponse());
});

afterEach(() => {
  baseCall.mockRestore();
  setAuthSession(null);
});

describe("createTodoApiClient", () => {
  it("stays synchronous and uses the authenticated client with a same-origin base", () => {
    const api = createTodoApiClient();
    expect(api.apiClient).toBeInstanceOf(AuthenticatedApiClient);
    expect(api.apiClient.basePath).toBe("");
  });
});

describe("bearer token per request (US2-1, FR-006)", () => {
  it.each([
    ["v1TodosGet", (api) => api.v1TodosGet({})],
    ["v1TodosPost", (api) => api.v1TodosPost({ title: "t", status: "todo" })],
    ["v1TodosTodoIdGet", (api) => api.v1TodosTodoIdGet(TODO_ID)],
    [
      "v1TodosTodoIdPatch",
      (api) => api.v1TodosTodoIdPatch(TODO_ID, { status: "done" }),
    ],
    ["v1TodosTodoIdDelete", (api) => api.v1TodosTodoIdDelete(TODO_ID)],
  ])("%s sends a fresh Bearer token", async (_name, call) => {
    const session = stubSession();
    setAuthSession(session);
    const api = createTodoApiClient();
    await call(api);
    await call(api);
    expect(session.getAccessToken).toHaveBeenCalledTimes(2);
    expect(authHeaderOf(baseCall.mock.calls[0])).toBe("Bearer token-1");
    expect(session.markRequestSucceeded).toHaveBeenCalled();
  });

  it.each([
    ["healthLiveGet", (api) => api.healthLiveGet()],
    ["healthReadyGet", (api) => api.healthReadyGet()],
  ])("%s sends no token", async (_name, call) => {
    const session = stubSession();
    setAuthSession(session);
    await call(createTodoApiClient());
    expect(session.getAccessToken).not.toHaveBeenCalled();
    expect(baseCall.mock.calls[0][4].Authorization).toBeUndefined();
  });

  it("keeps concurrent calls' headers separate and never stores the token", async () => {
    let n = 0;
    setAuthSession(
      stubSession({ getAccessToken: vi.fn(async () => `token-${++n}`) }),
    );
    const api = createTodoApiClient();
    await Promise.all([api.v1TodosGet({}), api.v1TodosGet({})]);
    const headers = baseCall.mock.calls.map(authHeaderOf).sort();
    expect(headers).toEqual(["Bearer token-1", "Bearer token-2"]);
    expect(
      api.apiClient.authentications.BearerAuth.accessToken,
    ).toBeUndefined();
  });

  it("fails clearly when sign-in has not been initialized", async () => {
    await expect(createTodoApiClient().v1TodosGet({})).rejects.toThrow(
      "Sign-in is not initialized",
    );
    expect(getAuthSession()).toBeNull();
  });
});

describe("error mapping (US2)", () => {
  it("hands a 401 to the coordinator and does not settle while redirecting (US2-2)", async () => {
    const session = stubSession();
    setAuthSession(session);
    baseCall.mockImplementation(() => Promise.reject({ status: 401 }));
    let settled = false;
    createTodoApiClient()
      .v1TodosGet({})
      .then(
        () => (settled = true),
        () => (settled = true),
      );
    await flush();
    expect(session.handleUnauthorized).toHaveBeenCalledTimes(1);
    expect(settled).toBe(false);
  });

  it("makes one redirect when three requests get 401 together", async () => {
    const msal = createFakeMsal({ accounts: [makeAccount()] });
    const session = createAuthSession({ msal, config });
    session.start({});
    setAuthSession(session);
    baseCall.mockImplementation(() => Promise.reject({ status: 401 }));
    const api = createTodoApiClient();
    api.v1TodosGet({});
    api.v1TodosGet({});
    api.v1TodosTodoIdDelete(TODO_ID);
    await flush();
    await flush();
    expect(msal.loginRedirect).toHaveBeenCalledTimes(1);
  });

  it("rejects and shows Sign in again for a 401 right after returning (US2-4)", async () => {
    const msal = createFakeMsal();
    const session = createAuthSession({ msal, config });
    session.start({ result: { account: makeAccount(), state: "{}" } });
    setAuthSession(session);
    baseCall.mockImplementation(() => Promise.reject({ status: 401 }));
    await expect(createTodoApiClient().v1TodosGet({})).rejects.toThrow(
      "Session could not be renewed",
    );
    expect(session.getSnapshot().status).toBe("signInFailed");
    expect(msal.loginRedirect).not.toHaveBeenCalled();
  });

  it("reports a 403 and rejects without retry (US2-5)", async () => {
    const session = stubSession();
    setAuthSession(session);
    const forbidden = { status: 403 };
    baseCall.mockImplementation(() => Promise.reject(forbidden));
    await expect(createTodoApiClient().v1TodosGet({})).rejects.toBe(forbidden);
    expect(session.handleForbidden).toHaveBeenCalledTimes(1);
    expect(session.handleUnauthorized).not.toHaveBeenCalled();
    expect(baseCall).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["server error", { status: 500 }],
    ["network failure", { error: new Error("offline") }],
  ])("passes a %s through unchanged (US2-6)", async (_label, failure) => {
    const session = stubSession();
    setAuthSession(session);
    baseCall.mockImplementation(() => Promise.reject(failure));
    await expect(createTodoApiClient().v1TodosGet({})).rejects.toBe(failure);
    expect(session.handleUnauthorized).not.toHaveBeenCalled();
    expect(session.handleForbidden).not.toHaveBeenCalled();
    expect(session.markRequestSucceeded).not.toHaveBeenCalled();
  });
});
