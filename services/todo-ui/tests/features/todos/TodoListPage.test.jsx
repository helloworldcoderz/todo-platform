import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TodoListPage from "../../../src/features/todos/TodoListPage.jsx";

const { list } = vi.hoisted(() => ({ list: vi.fn() }));

vi.mock("../../../src/lib/apiClient.js", () => ({
  createTodoApiClient: () => ({ v1TodosGet: list }),
}));

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  list.mockReset();
});

describe("TodoListPage", () => {
  it("shows loading, exact totals, and pagination controls", async () => {
    list.mockResolvedValue({
      items: [
        {
          id: "1",
          title: "First",
          description: "Description",
          status: "todo",
          created_at: "2026-12-15T10:00:00Z",
          updated_at: "2026-12-15T11:00:00Z",
        },
      ],
      offset: 0,
      limit: 10,
      total: 11,
    });

    render(<TodoListPage />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading todos");
    await screen.findByText("11 todos");
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeDisabled();
  });

  it("shows distinct empty states and clear filters", async () => {
    list.mockResolvedValue({ items: [], offset: 0, limit: 10, total: 0 });
    render(<TodoListPage />);
    await screen.findByText("No todos yet");

    cleanup();
    window.history.replaceState({}, "", "/?search=missing");
    list.mockResolvedValue({ items: [], offset: 0, limit: 10, total: 0 });
    render(<TodoListPage />);
    await screen.findByText("No todos match");
    await userEvent.click(
      screen.getByRole("button", { name: "Clear filters" }),
    );
  });

  it("shows a retryable list error", async () => {
    list.mockRejectedValueOnce(new Error("Unavailable")).mockResolvedValueOnce({
      items: [],
      offset: 0,
      limit: 10,
      total: 0,
    });

    render(<TodoListPage />);
    await screen.findByText("Could not retrieve todos");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() =>
      expect(list.mock.calls.length).toBeGreaterThanOrEqual(2),
    );
  });

  it("keeps the retryable list error for a server error (US2-6)", async () => {
    list
      .mockRejectedValueOnce({ status: 500, body: { status: 500 } })
      .mockResolvedValueOnce({ items: [], offset: 0, limit: 10, total: 0 });

    render(<TodoListPage />);
    await screen.findByText("Could not retrieve todos");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    expect(
      screen.queryByText("Could not retrieve todos"),
    ).not.toBeInTheDocument();
  });

  it("navigates to the next page", async () => {
    list.mockResolvedValue({
      items: [
        {
          id: "1",
          title: "First",
          description: "Description",
          status: "todo",
          updated_at: "2026-12-15T11:00:00Z",
        },
      ],
      offset: 0,
      limit: 10,
      total: 11,
    });

    render(<TodoListPage />);
    await screen.findByText("11 todos");
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(window.location.search).toContain("page=2"));
  });
});
