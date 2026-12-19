import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSaveTodo } from "../../../src/features/todos/useSaveTodo.js";

const { post, patch } = vi.hoisted(() => ({ post: vi.fn(), patch: vi.fn() }));
vi.mock("../../../src/lib/apiClient.js", () => ({
  createTodoApiClient: () => ({
    v1TodosPost: post,
    v1TodosTodoIdPatch: patch,
  }),
}));

describe("useSaveTodo", () => {
  beforeEach(() => {
    post.mockReset();
    patch.mockReset();
  });

  it("creates and refreshes on success", async () => {
    post.mockResolvedValue({ id: "1" });
    const onSuccess = vi.fn();
    const { result } = renderHook(() => useSaveTodo(onSuccess));
    let saveResult;
    await act(async () => {
      saveResult = await result.current.save(null, {
        title: "New",
        description: "Details",
        status: "todo",
      });
    });
    expect(saveResult.success).toBe(true);
    expect(onSuccess).toHaveBeenCalled();
  });

  it("preserves form-level problem state on API error", async () => {
    patch.mockRejectedValue({
      response: { body: { detail: "Request rejected" } },
    });
    const { result } = renderHook(() => useSaveTodo());
    await act(async () => {
      await result.current.save(
        { id: "1" },
        { title: "Edit", description: "Details", status: "todo" },
      );
    });
    await waitFor(() =>
      expect(result.current.problem).toBe("Request rejected"),
    );
  });

  it("reports edit 404 as unavailable", async () => {
    patch.mockRejectedValue({ status: 404 });
    const { result } = renderHook(() => useSaveTodo());
    let saveResult;
    await act(async () => {
      saveResult = await result.current.save(
        { id: "gone" },
        { title: "Edit", description: "Details", status: "todo" },
      );
    });
    expect(saveResult).toEqual({ success: false, notFound: true });
  });
});
