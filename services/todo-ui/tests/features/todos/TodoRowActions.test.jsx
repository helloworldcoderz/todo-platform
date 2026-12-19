import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import DeleteConfirmation from "../../../src/features/todos/DeleteConfirmation.jsx";

describe("TodoRowActions", () => {
  it("cancel and confirm delete actions are accessible", async () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    render(
      <DeleteConfirmation
        todo={{ title: "Remove me" }}
        open
        pending={false}
        problem=""
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );
    expect(
      screen.getByText(/Deletion of "Remove me" is permanent/),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Confirm delete" }),
    );
    expect(onCancel).toHaveBeenCalled();
    expect(onConfirm).toHaveBeenCalled();
  });
});
