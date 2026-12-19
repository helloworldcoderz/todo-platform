import { vi } from "vitest";

export const TENANT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const API_SCOPE =
  "api://cccccccc-cccc-4ccc-8ccc-cccccccccccc/access_as_user";
export const config = {
  tenantId: TENANT_ID,
  clientId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  apiScope: API_SCOPE,
};

export function makeAccount(overrides = {}) {
  return {
    homeAccountId: "home-1",
    username: "ada@contoso.example",
    name: "Ada Lovelace",
    tenantId: TENANT_ID,
    ...overrides,
  };
}

/** A minimal stand-in for PublicClientApplication; MSAL is always mocked in tests. */
export function createFakeMsal({ accounts = [] } = {}) {
  let active = null;
  const state = { accounts: [...accounts] };
  return {
    state,
    initialize: vi.fn(async () => {}),
    handleRedirectPromise: vi.fn(async () => null),
    getAllAccounts: vi.fn(() => state.accounts),
    getActiveAccount: vi.fn(() => active),
    setActiveAccount: vi.fn((account) => {
      active = account;
    }),
    acquireTokenSilent: vi.fn(async () => ({ accessToken: "token-1" })),
    loginRedirect: vi.fn(async () => {}),
    logoutRedirect: vi.fn(async () => {}),
    clearCache: vi.fn(async () => {
      active = null;
      state.accounts = [];
    }),
    addEventCallback: vi.fn(() => "cb-1"),
    removeEventCallback: vi.fn(),
  };
}

/** Lets pending promise callbacks run. */
export const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
