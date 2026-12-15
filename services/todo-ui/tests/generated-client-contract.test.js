import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("generated Todo client contract", () => {
  it("includes the UI-used Todo and TodoList fields", () => {
    const generatedFiles = readFileSync(
      resolve(process.cwd(), "src/generated/src/model/Todo.js"),
      "utf8",
    );
    const todoListFiles = readFileSync(
      resolve(process.cwd(), "src/generated/src/model/TodoList.js"),
      "utf8",
    );

    for (const field of [
      "id",
      "title",
      "description",
      "status",
      "created_at",
      "updated_at",
    ]) {
      expect(generatedFiles).toContain(field);
    }
    for (const field of ["items", "offset", "limit", "total"]) {
      expect(todoListFiles).toContain(field);
    }
  });
});
