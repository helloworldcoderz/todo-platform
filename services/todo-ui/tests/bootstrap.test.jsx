import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  config,
  createFakeMsal,
  makeAccount,
} from "./features/auth/fakeMsal.js";

const { msalHolder, PublicClientApplication } = vi.hoisted(() => {
  const msalHolder = { current: null };
  return {
    msalHolder,
    PublicClientApplication: vi.fn(function () {
      return msalHolder.current;
    }),
  };
});

vi.mock("@azure/msal-browser", async (importOriginal) => ({
  ...(await importOriginal()),
  PublicClientApplication,
}));

vi.mock("@azure/msal-react", () => ({
  MsalProvider: ({ children }) => children,
}));

vi.mock("../src/lib/apiClient.js", () => ({
  setAuthSession: vi.fn(),
  createTodoApiClient: () => ({
    v1TodosGet: vi.fn(async () => ({
      items: [],
      offset: 0,
      limit: 10,
      total: 0,
    })),
  }),
}));

const { bootstrap } = await import("../src/bootstrap.jsx");
const { setAuthSession } = await import("../src/lib/apiClient.js");

let container;
let mounted;

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  container = document.createElement("div");
  document.body.appendChild(container);
  PublicClientApplication.mockClear();
  msalHolder.current = createFakeMsal();
  window.__TODO_UI_CONFIG__ = config;
});

afterEach(() => {
  act(() => mounted?.root.unmount());
  mounted = null;
  container.remove();
  delete window.__TODO_UI_CONFIG__;
});

async function start() {
  await act(async () => {
    mounted = await bootstrap(container);
  });
  return mounted;
}

describe("bootstrap", () => {
  it("shows the configuration error and never creates MSAL (US1-5)", async () => {
    window.__TODO_UI_CONFIG__ = { ...config, clientId: "" };
    const result = await start();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sign-in is not configured",
    );
    expect(
      screen.getByText("TODO_UI_CLIENT_ID is missing or invalid"),
    ).toBeInTheDocument();
    expect(PublicClientApplication).not.toHaveBeenCalled();
    expect(result.session).toBeNull();
  });

  it("shows a loading screen before MSAL finishes starting (FR-002)", async () => {
    let release;
    msalHolder.current.initialize.mockImplementation(
      () => new Promise((resolve) => (release = resolve)),
    );
    let pending;
    await act(async () => {
      pending = bootstrap(container);
    });
    expect(screen.getByRole("status")).toHaveTextContent("Checking sign-in…");
    await act(async () => {
      release();
      mounted = await pending;
    });
  });

  it("handles the redirect, restores the address, and renders the app signed in (US1-3)", async () => {
    const msal = msalHolder.current;
    msal.handleRedirectPromise.mockResolvedValueOnce({
      account: makeAccount(),
      state: JSON.stringify({
        returnTo: "/?sort=title&order=asc",
        reason: "initial",
      }),
    });
    const { session } = await start();
    expect(msal.initialize).toHaveBeenCalled();
    expect(msal.handleRedirectPromise).toHaveBeenCalledWith({
      navigateToLoginRequestUrl: false,
    });
    expect(window.location.search).toBe("?sort=title&order=asc");
    expect(session.getSnapshot().status).toBe("signedIn");
    expect(setAuthSession).toHaveBeenCalledWith(session);
    expect(
      await screen.findByRole("heading", { name: "Todos" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign out" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
  });

  it("shows sign-in failed when the redirect returns an error", async () => {
    msalHolder.current.handleRedirectPromise.mockRejectedValueOnce({
      errorCode: "access_denied",
    });
    const { session } = await start();
    expect(session.getSnapshot()).toMatchObject({
      status: "signInFailed",
      failureReason: "cancelled",
    });
    expect(
      screen.getByRole("button", { name: "Sign in again" }),
    ).toBeInTheDocument();
  });
});
