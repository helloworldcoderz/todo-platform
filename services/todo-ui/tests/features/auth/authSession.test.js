import { beforeEach, describe, expect, it, vi } from "vitest";
import { InteractionRequiredAuthError } from "@azure/msal-browser";
import {
  AuthRecoveryError,
  createAuthSession,
  errorCodeFor,
  failureReasonFor,
} from "../../../src/features/auth/authSession.js";
import { decodeRedirectState } from "../../../src/features/auth/returnAddress.js";
import {
  API_SCOPE,
  config,
  createFakeMsal,
  flush,
  makeAccount,
} from "./fakeMsal.js";

const address = () =>
  `${window.location.pathname}${window.location.search}${window.location.hash}`;

function setup({ accounts = [], outcome } = {}) {
  const msal = createFakeMsal({ accounts });
  const session = createAuthSession({ msal, config });
  if (outcome !== undefined) session.start(outcome);
  return { msal, session };
}

function signedIn({ returned = false } = {}) {
  const account = makeAccount();
  const ctx = returned
    ? setup({ outcome: { result: { account, state: "{}" } } })
    : setup({ accounts: [account], outcome: {} });
  return { ...ctx, account };
}

const lastRedirectState = (msal) =>
  decodeRedirectState(msal.loginRedirect.mock.calls.at(-1)[0].state);

beforeEach(() => window.history.replaceState({}, "", "/"));

describe("authSession: initial sign-in (US1)", () => {
  it("redirects a signed-out visitor once, keeping the address (US1-2)", async () => {
    window.history.replaceState(
      {},
      "",
      "/?page=2&search=a&status=done&sort=title&order=asc",
    );
    const { msal, session } = setup({ outcome: {} });
    expect(session.getSnapshot().status).toBe("redirecting");
    await flush();
    expect(msal.loginRedirect).toHaveBeenCalledTimes(1);
    expect(msal.loginRedirect.mock.calls[0][0].scopes).toEqual([API_SCOPE]);
    expect(lastRedirectState(msal)).toEqual({
      returnTo: "/?page=2&search=a&status=done&sort=title&order=asc",
      reason: "initial",
    });
  });

  it("signs in from a redirect result and marks the return (US1-3)", async () => {
    const { msal, session, account } = signedIn({ returned: true });
    expect(msal.setActiveAccount).toHaveBeenCalledWith(account);
    expect(session.getSnapshot()).toMatchObject({
      status: "signedIn",
      account,
    });
    expect(msal.loginRedirect).not.toHaveBeenCalled();
  });

  it("signs in from a cached account without redirecting", () => {
    const { msal, session } = signedIn();
    expect(session.getSnapshot().status).toBe("signedIn");
    expect(msal.loginRedirect).not.toHaveBeenCalled();
  });

  it.each([
    ["user_cancelled", "cancelled"],
    ["access_denied", "cancelled"],
    ["invalid_request", "failed"],
  ])(
    "shows sign-in failed for redirect error %s (US1-4, US2-3)",
    async (errorCode, reason) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { msal, session } = setup({
        outcome: { error: { errorCode, errorMessage: "AADSTS00000: details" } },
      });
      await flush();
      expect(session.getSnapshot()).toMatchObject({
        status: "signInFailed",
        failureReason: reason,
        errorCode,
      });
      expect(msal.loginRedirect).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledWith(
        `todo-ui sign-in failed: ${errorCode}`,
        "AADSTS00000: details",
      );
      warn.mockRestore();
    },
  );

  it("reports unknown_error when the error has no code", () => {
    expect(errorCodeFor(new Error("x"))).toBe("unknown_error");
    expect(errorCodeFor({ errorCode: "state_mismatch" })).toBe(
      "state_mismatch",
    );
  });

  it("denies an account from another directory and requests no token (US1-4)", async () => {
    const other = makeAccount({
      tenantId: "11111111-2222-4333-8444-555555555555",
    });
    const { msal, session } = setup({ accounts: [other], outcome: {} });
    expect(session.getSnapshot().status).toBe("accessDenied");
    await expect(session.getAccessToken()).rejects.toBeInstanceOf(
      AuthRecoveryError,
    );
    expect(msal.acquireTokenSilent).not.toHaveBeenCalled();
  });

  it("acquires a token silently for the API scope (US2-1)", async () => {
    const { msal, session, account } = signedIn();
    await expect(session.getAccessToken()).resolves.toBe("token-1");
    expect(msal.acquireTokenSilent).toHaveBeenCalledWith({
      scopes: [API_SCOPE],
      account,
    });
  });

  it("shows sign-in failed when the redirect cannot start", async () => {
    const msal = createFakeMsal();
    msal.loginRedirect.mockRejectedValueOnce({
      errorCode: "interaction_in_progress",
    });
    const session = createAuthSession({ msal, config });
    session.start({});
    await flush();
    expect(session.getSnapshot()).toMatchObject({
      status: "signInFailed",
      failureReason: "failed",
    });
  });

  it("maps errors without a code to failed", () => {
    expect(failureReasonFor(new Error("x"))).toBe("failed");
    expect(failureReasonFor({ code: "user_cancelled" })).toBe("cancelled");
  });

  it("notifies subscribers and stops after unsubscribe", () => {
    const { session } = setup();
    let calls = 0;
    const unsubscribe = session.subscribe(() => calls++);
    session.setStatus("signedOut");
    unsubscribe();
    session.setStatus("signedIn");
    expect(calls).toBe(1);
  });
});

describe("authSession: recovery (US2)", () => {
  it("redirects once on a 401 and keeps the address (US2-2)", async () => {
    window.history.replaceState({}, "", "/?page=3");
    const { msal, session } = signedIn();
    let settled = false;
    session.handleUnauthorized().then(
      () => (settled = true),
      () => (settled = true),
    );
    await flush();
    expect(session.getSnapshot().status).toBe("redirecting");
    expect(msal.loginRedirect).toHaveBeenCalledTimes(1);
    expect(lastRedirectState(msal)).toEqual({
      returnTo: "/?page=3",
      reason: "recovery",
    });
    expect(settled).toBe(false);
  });

  it("makes only one redirect when several requests fail together", async () => {
    const { msal, session } = signedIn();
    session.handleUnauthorized();
    session.handleUnauthorized();
    session.handleUnauthorized();
    await flush();
    expect(msal.loginRedirect).toHaveBeenCalledTimes(1);
  });

  it("shows Sign in again instead of redirecting after returning from sign-in (US2-4)", async () => {
    const { msal, session } = signedIn({ returned: true });
    await expect(session.handleUnauthorized()).rejects.toBeInstanceOf(
      AuthRecoveryError,
    );
    expect(session.getSnapshot()).toMatchObject({
      status: "signInFailed",
      failureReason: "recoveryFailed",
    });
    expect(msal.loginRedirect).not.toHaveBeenCalled();
  });

  it("allows a new recovery once a request has succeeded after returning", async () => {
    const { msal, session } = signedIn({ returned: true });
    session.markRequestSucceeded();
    session.handleUnauthorized();
    await flush();
    expect(msal.loginRedirect).toHaveBeenCalledTimes(1);
  });

  it("treats interaction-required renewal like a 401 (US2-2)", async () => {
    const { msal, session } = signedIn();
    msal.acquireTokenSilent.mockRejectedValueOnce(
      new InteractionRequiredAuthError("interaction_required"),
    );
    session.getAccessToken();
    await flush();
    expect(msal.loginRedirect).toHaveBeenCalledTimes(1);
    expect(lastRedirectState(msal).reason).toBe("recovery");
  });

  it("does not redirect on interaction-required right after returning (US2-4)", async () => {
    const { msal, session } = signedIn({ returned: true });
    msal.acquireTokenSilent.mockRejectedValueOnce(
      new InteractionRequiredAuthError("interaction_required"),
    );
    await expect(session.getAccessToken()).rejects.toBeInstanceOf(
      AuthRecoveryError,
    );
    expect(session.getSnapshot().failureReason).toBe("recoveryFailed");
    expect(msal.loginRedirect).not.toHaveBeenCalled();
  });

  it("passes other renewal errors through and stays signed in (US2-6)", async () => {
    const { msal, session } = signedIn();
    const networkError = new Error("network");
    msal.acquireTokenSilent.mockRejectedValueOnce(networkError);
    await expect(session.getAccessToken()).rejects.toBe(networkError);
    expect(session.getSnapshot().status).toBe("signedIn");
  });

  it("joins a pending redirect when a token is requested during it", async () => {
    const { msal, session } = signedIn();
    session.handleUnauthorized();
    session.getAccessToken();
    await flush();
    expect(msal.loginRedirect).toHaveBeenCalledTimes(1);
    expect(msal.acquireTokenSilent).not.toHaveBeenCalled();
  });

  it("shows access denied on 403 and never redirects (US2-5)", async () => {
    const { msal, session } = signedIn();
    session.handleForbidden();
    await flush();
    expect(session.getSnapshot().status).toBe("accessDenied");
    expect(msal.loginRedirect).not.toHaveBeenCalled();
  });

  it("ignores stray 401 and 403 when not signed in", async () => {
    const { session } = setup();
    session.setStatus("signedOut");
    await expect(session.handleUnauthorized()).rejects.toBeInstanceOf(
      AuthRecoveryError,
    );
    session.handleForbidden();
    expect(session.getSnapshot().status).toBe("signedOut");
  });
});

describe("authSession: sign out (US3)", () => {
  it("clears only the local cache, adds the marker, and does not redirect (US3-2)", async () => {
    window.history.replaceState({}, "", "/?page=2");
    const { msal, session, account } = signedIn();
    await session.signOut();
    expect(msal.clearCache).toHaveBeenCalledWith({ account });
    expect(msal.logoutRedirect).not.toHaveBeenCalled();
    expect(msal.loginRedirect).not.toHaveBeenCalled();
    expect(session.getSnapshot()).toMatchObject({
      status: "signedOut",
      account: null,
    });
    expect(address()).toBe("/?page=2&signedOut=1");
  });

  it("still signs out when clearing the cache fails", async () => {
    const { msal, session } = signedIn();
    msal.clearCache.mockRejectedValueOnce(new Error("storage"));
    await session.signOut();
    expect(session.getSnapshot().status).toBe("signedOut");
  });

  it("stays on the signed-out screen after a reload with the marker", async () => {
    window.history.replaceState({}, "", "/?page=2&signedOut=1");
    const { msal, session } = setup({ outcome: {} });
    await flush();
    expect(session.getSnapshot().status).toBe("signedOut");
    expect(msal.loginRedirect).not.toHaveBeenCalled();
  });

  it("removes the marker when an account is signed in at startup", () => {
    window.history.replaceState({}, "", "/?page=2&signedOut=1");
    const { session } = signedIn();
    expect(session.getSnapshot().status).toBe("signedIn");
    expect(address()).toBe("/?page=2");
  });

  it("Sign in removes the marker and returns to the view without it (US3-3)", async () => {
    window.history.replaceState({}, "", "/?page=2&signedOut=1");
    const { msal, session } = setup({ outcome: {} });
    session.signIn("user"); // never settles while the page navigates away
    await flush();
    expect(msal.loginRedirect).toHaveBeenCalledTimes(1);
    expect(lastRedirectState(msal)).toEqual({
      returnTo: "/?page=2",
      reason: "user",
    });
    expect(address()).toBe("/?page=2");
  });
});
