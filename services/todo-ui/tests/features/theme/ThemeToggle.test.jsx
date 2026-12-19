import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ThemeToggle from "../../../src/components/ThemeToggle.jsx";

describe("ThemeToggle", () => {
  it("has an accessible name and invokes the toggle", async () => {
    const onToggle = vi.fn();
    render(<ThemeToggle theme="light" onToggle={onToggle} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Switch to dark theme" }),
    );
    expect(onToggle).toHaveBeenCalled();
  });
});
