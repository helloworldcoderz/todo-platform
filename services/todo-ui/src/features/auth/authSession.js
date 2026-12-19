import { InteractionRequiredAuthError } from "@azure/msal-browser";
import {
  captureReturnAddress,
  clearSignedOutMarker,
  encodeRedirectState,
  hasSignedOutMarker,
  setSignedOutMarker,
} from "./returnAddress.js";

export const AuthStatus = Object.freeze({
  CONFIG_ERROR: "configError",
  INITIALIZING: "initializing",
  REDIRECTING: "redirecting",
  SIGNED_IN: "signedIn",
  SIGNED_OUT: "signedOut",
  SIGN_IN_FAILED: "signInFailed",
  ACCESS_DENIED: "accessDenied",
});

export const FailureReason = Object.freeze({
  CANCELLED: "cancelled",
  FAILED: "failed",
  RECOVERY_FAILED: "recoveryFailed",
});

const CANCEL_CODES = new Set(["user_cancelled", "access_denied"]);

/** Raised to callers whose request cannot continue because sign-in is required. */
export class AuthRecoveryError extends Error {
  constructor(message) {
    super(message);
    this.name = "AuthRecoveryError";
  }
}

export function failureReasonFor(error) {
  const code = error?.errorCode ?? error?.code;
  return CANCEL_CODES.has(code)
    ? FailureReason.CANCELLED
    : FailureReason.FAILED;
}

const never = () => new Promise(() => {});

/** The MSAL error code, safe to show and log (never contains a token). */
export function errorCodeFor(error) {
  const code = error?.errorCode ?? error?.code;
  return typeof code === "string" && code ? code : "unknown_error";
}

function reportSignInError(error) {
  // Error codes and messages from MSAL/Entra (e.g. AADSTS codes) never include tokens.
  console.warn(
    `todo-ui sign-in failed: ${errorCodeFor(error)}`,
    error?.errorMessage ?? error?.message ?? "",
  );
}

/**
 * The sign-in coordinator: one per page load. Holds the status that AuthGate renders,
 * acquires tokens, and makes sure at most one automatic sign-in redirect happens per
 * recovery. Nothing here is written to browser storage.
 */
export function createAuthSession({ msal, config }) {
  let snapshot = {
    status: AuthStatus.INITIALIZING,
    account: null,
    failureReason: null,
    errorCode: null,
  };
  const listeners = new Set();
  let returnedFromSignIn = false;
  let redirectPromise = null;

  function setState(patch) {
    snapshot = { ...snapshot, ...patch };
    listeners.forEach((listener) => listener());
  }

  function isOwnTenant(account) {
    return (
      typeof account?.tenantId === "string" &&
      account.tenantId.toLowerCase() === config.tenantId.toLowerCase()
    );
  }

  function startRedirect(reason) {
    if (redirectPromise) return redirectPromise;
    clearSignedOutMarker();
    setState({
      status: AuthStatus.REDIRECTING,
      failureReason: null,
      errorCode: null,
    });
    const state = encodeRedirectState({
      returnTo: captureReturnAddress(),
      reason,
    });
    redirectPromise = Promise.resolve()
      .then(() => msal.loginRedirect({ scopes: [config.apiScope], state }))
      .then(never, (error) => {
        redirectPromise = null;
        reportSignInError(error);
        setState({
          status: AuthStatus.SIGN_IN_FAILED,
          failureReason: failureReasonFor(error),
          errorCode: errorCodeFor(error),
        });
        throw new AuthRecoveryError("Sign-in could not start");
      });
    return redirectPromise;
  }

  function start({ result = null, error = null } = {}) {
    if (error) {
      reportSignInError(error);
      setState({
        status: AuthStatus.SIGN_IN_FAILED,
        failureReason: failureReasonFor(error),
        errorCode: errorCodeFor(error),
      });
      return;
    }
    if (result?.account) {
      returnedFromSignIn = true;
      msal.setActiveAccount(result.account);
    }
    const accounts = msal.getAllAccounts();
    const account =
      msal.getActiveAccount() ??
      accounts.find(isOwnTenant) ??
      accounts[0] ??
      null;

    if (account) {
      if (!isOwnTenant(account)) {
        setState({ status: AuthStatus.ACCESS_DENIED, account: null });
        return;
      }
      msal.setActiveAccount(account);
      clearSignedOutMarker();
      setState({ status: AuthStatus.SIGNED_IN, account });
      return;
    }
    if (hasSignedOutMarker()) {
      setState({ status: AuthStatus.SIGNED_OUT });
      return;
    }
    startRedirect("initial").catch(() => {});
  }

  function signIn(reason = "user") {
    return startRedirect(reason).catch(() => {});
  }

  function handleUnauthorized() {
    if (redirectPromise) return redirectPromise;
    if (snapshot.status !== AuthStatus.SIGNED_IN) {
      return Promise.reject(new AuthRecoveryError("Not signed in"));
    }
    if (returnedFromSignIn) {
      setState({
        status: AuthStatus.SIGN_IN_FAILED,
        failureReason: FailureReason.RECOVERY_FAILED,
      });
      return Promise.reject(
        new AuthRecoveryError("Session could not be renewed"),
      );
    }
    return startRedirect("recovery");
  }

  function handleForbidden() {
    if (snapshot.status === AuthStatus.SIGNED_IN) {
      setState({ status: AuthStatus.ACCESS_DENIED });
    }
  }

  function markRequestSucceeded() {
    returnedFromSignIn = false;
  }

  async function getAccessToken() {
    if (redirectPromise) return redirectPromise;
    if (snapshot.status !== AuthStatus.SIGNED_IN || !snapshot.account) {
      throw new AuthRecoveryError("Not signed in");
    }
    try {
      const response = await msal.acquireTokenSilent({
        scopes: [config.apiScope],
        account: snapshot.account,
      });
      return response.accessToken;
    } catch (error) {
      if (error instanceof InteractionRequiredAuthError)
        return handleUnauthorized();
      throw error;
    }
  }

  async function signOut() {
    const account = snapshot.account;
    returnedFromSignIn = false;
    try {
      await msal.clearCache({ account });
    } catch {
      // Best effort: the UI still leaves the signed-in state and drops todo data.
    }
    setSignedOutMarker();
    setState({
      status: AuthStatus.SIGNED_OUT,
      account: null,
      failureReason: null,
    });
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    setStatus: (status, patch = {}) => setState({ status, ...patch }),
    start,
    signIn,
    signOut,
    getAccessToken,
    handleUnauthorized,
    handleForbidden,
    markRequestSucceeded,
  };
}
