import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getStatusProblem,
  isStatusNotFound,
  useChangeTodoStatus,
} from "../../../src/features/todos/useChangeTodoStatus.js";

const patch = vi.hoisted(() => vi.fn());
vi.mock("../../../src/lib/apiClient.js", () => ({
  createTodoApiClient: () => ({ v1TodosTodoIdPatch: patch }),
}));

describe("useChangeTodoStatus", () => {
  beforeEach(() => patch.mockReset());

  it("reports success and refreshes", async () => {
    patch.mockResolvedValue({ id: "1", status: "done" });
    const refresh = vi.fn();
    const { result } = renderHook(() => useChangeTodoStatus(refresh));
    await act(async () => {
      expect(await result.current.changeStatus({ id: "1" }, "done")).toEqual({
        success: true,
      });
    });
    expect(patch).toHaveBeenCalledWith("1", { status: "done" });
    expect(refresh).toHaveBeenCalled();
  });

  it("classifies status problems and 404 responses", () => {
    expect(isStatusNotFound({ status: 404 })).toBe(true);
    expect(isStatusNotFound({ response: { status: 500 } })).toBe(false);
    expect(getStatusProblem({ message: "Status update failed" })).toBe(
      "Status update failed",
    );
  });
});
