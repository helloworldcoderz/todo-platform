import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import AppHeader from "../../src/components/AppHeader.jsx";

describe("AppHeader (US3-1)", () => {
  it("shows the account name and a Sign out button next to the theme toggle", async () => {
    const onSignOut = vi.fn();
    render(
      <AppHeader
        theme="light"
        onToggleTheme={() => {}}
        accountName="Ada Lovelace"
        onSignOut={onSignOut}
      />,
    );
    const signOut = screen.getByRole("button", { name: "Sign out" });
    const controls = signOut.parentElement;
    expect(within(controls).getByText("Ada Lovelace")).toBeInTheDocument();
    expect(within(controls).getAllByRole("button")).toHaveLength(2);
    await userEvent.click(signOut);
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it("shows only the title and theme toggle without an account", () => {
    render(<AppHeader theme="dark" onToggleTheme={() => {}} />);
    expect(
      screen.getByRole("heading", { name: "Todo Platform" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Sign out" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });
});
