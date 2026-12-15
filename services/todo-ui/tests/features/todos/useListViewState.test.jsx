import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useListViewState } from "../../../src/features/todos/useListViewState.js";

afterEach(() => {
  window.history.replaceState({}, "", "/");
});

describe("useListViewState", () => {
  it("normalizes defaults and restores URL state", () => {
    window.history.replaceState(
      {},
      "",
      "/?page=3&search=desk&status=done&sort=title&order=asc",
    );
    const { result } = renderHook(() => useListViewState());

    expect(result.current.view).toEqual({
      page: 3,
      search: "desk",
      status: "done",
      sort: "title",
      order: "asc",
    });
  });

  it("debounces search and resets page to one", async () => {
    const { result } = renderHook(() => useListViewState());

    act(() => result.current.setView({ page: 4 }));
    act(() => result.current.setSearch("project"));

    await waitFor(() => expect(result.current.view.search).toBe("project"), {
      timeout: 1000,
    });
    expect(result.current.view.page).toBe(1);
  });

  it("restores state on popstate", () => {
    const { result } = renderHook(() => useListViewState());
    act(() => {
      window.history.replaceState({}, "", "/?page=2&status=in_progress");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(result.current.view.page).toBe(2);
    expect(result.current.view.status).toBe("in_progress");
  });
});
