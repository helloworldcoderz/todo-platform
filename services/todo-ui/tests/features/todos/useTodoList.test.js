import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTodoList } from "../../../src/features/todos/useTodoList.js";

const { list } = vi.hoisted(() => ({ list: vi.fn() }));

vi.mock("../../../src/lib/apiClient.js", () => ({
  createTodoApiClient: () => ({ v1TodosGet: list }),
}));

describe("useTodoList", () => {
  beforeEach(() => list.mockReset());

  it("maps list view state to API query parameters", async () => {
    list.mockResolvedValue({ items: [], offset: 20, limit: 10, total: 21 });
    const view = {
      page: 3,
      search: "desk",
      status: "done",
      sort: "title",
      order: "asc",
    };

    const { result } = renderHook(() => useTodoList(view));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(list).toHaveBeenCalledWith({
      offset: 20,
      limit: 10,
      status: "done",
      search: "desk",
      sort: "title",
      order: "asc",
    });
  });

  it("ignores stale responses", async () => {
    let resolveFirst;
    let resolveSecond;
    list
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve;
          }),
      );

    const { result, rerender } = renderHook(({ view }) => useTodoList(view), {
      initialProps: {
        view: {
          page: 1,
          search: "old",
          status: "all",
          sort: "created_at",
          order: "desc",
        },
      },
    });

    rerender({
      view: {
        page: 1,
        search: "new",
        status: "all",
        sort: "created_at",
        order: "desc",
      },
    });

    resolveSecond({ items: [{ id: "new" }], total: 1 });
    await waitFor(() => expect(result.current.data?.items[0].id).toBe("new"));

    resolveFirst({ items: [{ id: "old" }], total: 1 });
    await Promise.resolve();
    expect(result.current.data?.items[0].id).toBe("new");
  });
});
