import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App.jsx";
import { createAuthSession } from "../src/features/auth/authSession.js";
import {
  config,
  createFakeMsal,
  makeAccount,
} from "./features/auth/fakeMsal.js";

vi.mock("../src/lib/apiClient.js", () => ({
  createTodoApiClient: () => ({
    v1TodosGet: vi.fn(async () => ({
      items: [],
      offset: 0,
      limit: 10,
      total: 0,
    })),
  }),
}));

describe("App", () => {
  it("renders the Todo Platform heading and the signed-in user's controls", async () => {
    const session = createAuthSession({ msal: createFakeMsal(), config });
    session.setStatus("signedIn", { account: makeAccount({ name: "" }) });
    render(<App session={session} />);
    expect(
      screen.getByRole("heading", { name: "Todo Platform" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("ada@contoso.example")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign out" }),
    ).toBeInTheDocument();
  });
});
