import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTheme } from "../../../src/features/theme/useTheme.js";

describe("useTheme", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
  });

  it("follows the operating system when no explicit theme exists", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe("dark");
  });

  it("remembers explicit light and dark values", async () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setTheme("dark"));
    await waitFor(() =>
      expect(localStorage.getItem("todo-ui-theme")).toBe("dark"),
    );
    expect(document.documentElement).toHaveClass("dark");
    act(() => result.current.toggleTheme());
    await waitFor(() =>
      expect(localStorage.getItem("todo-ui-theme")).toBe("light"),
    );
  });
});
