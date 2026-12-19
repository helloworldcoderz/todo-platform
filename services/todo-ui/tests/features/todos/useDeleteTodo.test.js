import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getDeleteProblem,
  isDeleteNotFound,
  useDeleteTodo,
} from "../../../src/features/todos/useDeleteTodo.js";

const remove = vi.hoisted(() => vi.fn());
vi.mock("../../../src/lib/apiClient.js", () => ({
  createTodoApiClient: () => ({ v1TodosTodoIdDelete: remove }),
}));

describe("useDeleteTodo", () => {
  beforeEach(() => remove.mockReset());

  it("deletes and refreshes", async () => {
    remove.mockResolvedValue();
    const refresh = vi.fn();
    const { result } = renderHook(() => useDeleteTodo(refresh));
    await act(async () => {
      expect(await result.current.deleteTodo({ id: "1" })).toEqual({
        success: true,
      });
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("classifies delete problems and 404 responses", () => {
    expect(isDeleteNotFound({ status: 404 })).toBe(true);
    expect(isDeleteNotFound({ response: { status: 500 } })).toBe(false);
    expect(getDeleteProblem({ message: "Delete failed" })).toBe(
      "Delete failed",
    );
  });
});
