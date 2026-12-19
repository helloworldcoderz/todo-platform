import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import TodoDialog from "../../../src/features/todos/TodoDialog.jsx";

afterEach(cleanup);

describe("TodoDialog", () => {
  it("validates blank fields and counters", async () => {
    const onSave = vi.fn();
    render(<TodoDialog open todo={null} onClose={vi.fn()} onSave={onSave} />);

    await userEvent.type(screen.getByRole("textbox", { name: "Title" }), "A");
    await userEvent.type(
      screen.getByRole("textbox", { name: "Description" }),
      "D",
    );
    expect(screen.getByText("1/50")).toBeInTheDocument();
    expect(screen.getByText("1/100")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith({
      title: "A",
      description: "D",
      status: "todo",
    });
  });

  it("shows field validation for spaces-only values", async () => {
    render(<TodoDialog open todo={null} onClose={vi.fn()} onSave={vi.fn()} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Title" }), "   ");
    await userEvent.type(
      screen.getByRole("textbox", { name: "Description" }),
      "   ",
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Title is required.")).toBeInTheDocument();
    expect(screen.getByText("Description is required.")).toBeInTheDocument();
  });

  it("prefills edit values and shows form-level API problems", () => {
    render(
      <TodoDialog
        open
        todo={{ title: "Existing", description: "Details", status: "done" }}
        onClose={vi.fn()}
        onSave={vi.fn()}
        problem="The todo could not be saved."
      />,
    );
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue(
      "Existing",
    );
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue(
      "Details",
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The todo could not be saved.",
    );
  });
});
