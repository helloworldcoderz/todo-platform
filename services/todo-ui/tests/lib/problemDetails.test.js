import { describe, expect, it } from "vitest";
import { parseProblemDetails } from "../../src/lib/problemDetails.js";

describe("parseProblemDetails", () => {
  it("returns form-level problem fields and no field errors for the current contract", () => {
    expect(
      parseProblemDetails({
        type: "about:blank",
        title: "Request validation failed",
        status: 422,
        detail: "Invalid request",
      }),
    ).toEqual({
      title: "Request validation failed",
      detail: "Invalid request",
      status: 422,
      fieldErrors: {},
    });
  });

  it("returns explicit field identifiers only when a payload provides them", () => {
    expect(
      parseProblemDetails({
        title: "Invalid request",
        status: 422,
        fields: { title: ["Too short"], description: ["Required"] },
      }).fieldErrors,
    ).toEqual({ title: ["Too short"], description: ["Required"] });
  });
});
