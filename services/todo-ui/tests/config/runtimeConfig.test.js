import { describe, expect, it } from "vitest";
import { readRuntimeConfig } from "../../src/config/runtimeConfig.js";

const TENANT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CLIENT = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SCOPE = "api://cccccccc-cccc-4ccc-8ccc-cccccccccccc/access_as_user";
const valid = { tenantId: TENANT, clientId: CLIENT, apiScope: SCOPE };

describe("readRuntimeConfig", () => {
  it("accepts a valid configuration", () => {
    expect(readRuntimeConfig(valid)).toEqual({ ok: true, config: valid });
  });

  it("accepts upper-case GUIDs and https scopes", () => {
    const result = readRuntimeConfig({
      tenantId: TENANT.toUpperCase(),
      clientId: CLIENT,
      apiScope: "https://contoso.example/todo-api/access_as_user",
    });
    expect(result.ok).toBe(true);
  });

  it("reports every variable when the config object is missing", () => {
    const result = readRuntimeConfig(undefined);
    expect(result.ok).toBe(false);
    expect(result.problems).toEqual([
      "TODO_UI_TENANT_ID is missing or invalid",
      "TODO_UI_CLIENT_ID is missing or invalid",
      "TODO_UI_API_SCOPE is missing or invalid",
    ]);
  });

  it("reads window.__TODO_UI_CONFIG__ by default", () => {
    window.__TODO_UI_CONFIG__ = valid;
    try {
      expect(readRuntimeConfig().ok).toBe(true);
    } finally {
      delete window.__TODO_UI_CONFIG__;
    }
  });

  it.each([
    ["empty", ""],
    ["malformed", "not-a-guid"],
    ["all-zero placeholder", "00000000-0000-0000-0000-000000000000"],
    ["non-string", 42],
  ])("rejects a %s tenant ID", (_label, tenantId) => {
    const result = readRuntimeConfig({ ...valid, tenantId });
    expect(result.ok).toBe(false);
    expect(result.problems).toEqual([
      "TODO_UI_TENANT_ID is missing or invalid",
    ]);
  });

  it.each([
    ["empty", ""],
    ["malformed", "1234"],
    ["all-zero placeholder", "00000000-0000-0000-0000-000000000000"],
  ])("rejects a %s client ID", (_label, clientId) => {
    const result = readRuntimeConfig({ ...valid, clientId });
    expect(result.problems).toEqual([
      "TODO_UI_CLIENT_ID is missing or invalid",
    ]);
  });

  it.each([
    ["empty", ""],
    ["whitespace", "api://todo api/access_as_user"],
    ["missing scope segment", "api://todo-api/"],
    ["no scheme", "access_as_user"],
  ])("rejects an API scope that is %s", (_label, apiScope) => {
    const result = readRuntimeConfig({ ...valid, apiScope });
    expect(result.problems).toEqual([
      "TODO_UI_API_SCOPE is missing or invalid",
    ]);
  });

  it("never includes values in problems", () => {
    const secretLooking = "not-a-guid-but-sensitive";
    const result = readRuntimeConfig({
      tenantId: secretLooking,
      clientId: secretLooking,
      apiScope: secretLooking,
    });
    expect(result.problems.join(" ")).not.toContain(secretLooking);
  });
});
