import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import TodoRow from "../../../src/features/todos/TodoRow.jsx";

describe("TodoRow", () => {
  it("renders todo details and callback-based actions", async () => {
    const onStatusChange = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const todo = {
      id: "1",
      title: "Write tests",
      description: "Cover the list",
      status: "todo",
      updated_at: "2026-12-15T11:00:00Z",
    };

    render(
      <table>
        <tbody>
          <TodoRow
            todo={todo}
            onStatusChange={onStatusChange}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </tbody>
      </table>,
    );

    expect(screen.getByText("Write tests")).toBeInTheDocument();
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Status for Write tests" }),
      "done",
    );
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(onStatusChange).toHaveBeenCalledWith(todo, "done");
    expect(onEdit).toHaveBeenCalledWith(todo);
    expect(onDelete).toHaveBeenCalledWith(todo);
  });
});
