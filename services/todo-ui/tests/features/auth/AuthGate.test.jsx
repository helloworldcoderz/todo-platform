import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AuthGate from "../../../src/features/auth/AuthGate.jsx";
import { createAuthSession } from "../../../src/features/auth/authSession.js";
import { useAuthSession } from "../../../src/features/auth/useAuthSession.js";
import { config, createFakeMsal, makeAccount } from "./fakeMsal.js";

function makeSession() {
  const session = createAuthSession({ msal: createFakeMsal(), config });
  vi.spyOn(session, "signIn");
  return session;
}

function Protected({ onRender }) {
  onRender();
  return <p>todo data</p>;
}

beforeEach(() => window.history.replaceState({}, "", "/"));

describe("AuthGate", () => {
  it.each([
    ["initializing", "Checking sign-in…"],
    ["redirecting", "Redirecting to sign-in…"],
  ])(
    "shows a loading state and renders no todo content while %s (US1-1)",
    (status, text) => {
      const session = makeSession();
      session.setStatus(status);
      const onRender = vi.fn();
      render(
        <AuthGate session={session}>
          <Protected onRender={onRender} />
        </AuthGate>,
      );
      expect(screen.getByRole("status")).toHaveTextContent(text);
      expect(onRender).not.toHaveBeenCalled();
    },
  );

  it("renders children only when signed in and provides the session", () => {
    const session = makeSession();
    session.setStatus("signedIn", { account: makeAccount() });
    function Name() {
      return <p>{useAuthSession().snapshot.account.name}</p>;
    }
    render(
      <AuthGate session={session}>
        <Name />
      </AuthGate>,
    );
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
  });

  it.each([
    ["cancelled", "Sign-in was cancelled."],
    ["failed", "Sign-in failed."],
    ["recoveryFailed", "Your session could not be renewed."],
    [null, "Sign-in failed."],
  ])(
    "shows the sign-in failed wording for %s with Sign in again (FR-009)",
    async (reason, text) => {
      const session = makeSession();
      session.setStatus("signInFailed", {
        failureReason: reason,
        errorCode: "invalid_request",
      });
      render(<AuthGate session={session}>content</AuthGate>);
      expect(screen.getByRole("alert")).toHaveTextContent(text);
      expect(screen.getByText("invalid_request")).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole("button", { name: "Sign in again" }),
      );
      expect(session.signIn).toHaveBeenCalledWith("user");
    },
  );

  it("replaces visible todos with the access message and offers no retry (US2-5)", () => {
    const session = makeSession();
    session.setStatus("signedIn", { account: makeAccount() });
    render(
      <AuthGate session={session}>
        <p>todo data</p>
      </AuthGate>,
    );
    expect(screen.getByText("todo data")).toBeInTheDocument();
    act(() => session.handleForbidden());
    expect(screen.queryByText("todo data")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "You don't have access to this application",
    );
    expect(
      screen.queryByRole("button", { name: /retry|sign in/i }),
    ).not.toBeInTheDocument();
  });

  it("unmounts todos on sign-out and waits on the signed-out screen (US3-2)", async () => {
    const session = makeSession();
    session.setStatus("signedIn", { account: makeAccount() });
    render(
      <AuthGate session={session}>
        <p>todo data</p>
      </AuthGate>,
    );
    await act(() => session.signOut());
    expect(screen.queryByText("todo data")).not.toBeInTheDocument();
    expect(screen.getByText("You are signed out.")).toBeInTheDocument();
    expect(session.signIn).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(session.signIn).toHaveBeenCalledWith("user");
  });
});
