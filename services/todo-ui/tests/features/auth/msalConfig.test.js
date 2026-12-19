import { describe, expect, it } from "vitest";
import { LogLevel } from "@azure/msal-browser";
import { buildMsalOptions } from "../../../src/features/auth/msalConfig.js";

const config = {
  tenantId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  clientId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  apiScope: "api://cccccccc-cccc-4ccc-8ccc-cccccccccccc/access_as_user",
};

describe("buildMsalOptions", () => {
  const options = buildMsalOptions(config);

  it("uses the organization's tenant authority and the UI client ID", () => {
    expect(options.auth.clientId).toBe(config.clientId);
    expect(options.auth.authority).toBe(
      `https://login.microsoftonline.com/${config.tenantId}`,
    );
  });

  it("redirects back to the page origin", () => {
    const origin = `${window.location.origin}/`;
    expect(options.auth.redirectUri).toBe(origin);
    expect(options.auth.postLogoutRedirectUri).toBe(origin);
  });

  it("keeps the cache in session storage and never enables local-storage features", () => {
    expect(options.cache.cacheLocation).toBe("sessionStorage");
    expect(options.auth.verifySSO).toBe(false);
  });

  it("logs warnings only, without personal data", () => {
    const { loggerOptions } = options.system;
    expect(loggerOptions.piiLoggingEnabled).toBe(false);
    expect(loggerOptions.logLevel).toBe(LogLevel.Warning);
  });

  it("drops messages that contain personal data", () => {
    const calls = [];
    const original = console.warn;
    console.warn = (message) => calls.push(message);
    try {
      options.system.loggerOptions.loggerCallback(
        LogLevel.Warning,
        "pii",
        true,
      );
      options.system.loggerOptions.loggerCallback(
        LogLevel.Warning,
        "plain",
        false,
      );
      options.system.loggerOptions.loggerCallback(
        LogLevel.Error,
        "boom",
        false,
      );
    } finally {
      console.warn = original;
    }
    expect(calls).toEqual(["plain", "boom"]);
  });
});
