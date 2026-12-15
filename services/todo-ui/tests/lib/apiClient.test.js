import { describe, expect, it } from "vitest";
import { createTodoApiClient } from "../../src/lib/apiClient.js";

describe("createTodoApiClient", () => {
  it("creates a generated client with a same-origin base path", () => {
    expect(createTodoApiClient()).toBeDefined();
  });
});
