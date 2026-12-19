import { beforeEach, describe, expect, it } from "vitest";
import {
  captureReturnAddress,
  clearSignedOutMarker,
  decodeRedirectState,
  encodeRedirectState,
  hasSignedOutMarker,
  isSafeReturnAddress,
  restoreReturnAddress,
  setSignedOutMarker,
} from "../../../src/features/auth/returnAddress.js";

const address = () =>
  `${window.location.pathname}${window.location.search}${window.location.hash}`;

beforeEach(() => window.history.replaceState({}, "", "/"));

describe("return address", () => {
  it("captures path, query, and hash", () => {
    window.history.replaceState(
      {},
      "",
      "/?page=2&search=a&status=done&sort=title&order=asc#top",
    );
    expect(captureReturnAddress()).toBe(
      "/?page=2&search=a&status=done&sort=title&order=asc#top",
    );
  });

  it("drops the signed-out marker and keeps other parameters", () => {
    window.history.replaceState({}, "", "/?page=2&signedOut=1&sort=title");
    expect(captureReturnAddress()).toBe("/?page=2&sort=title");
    window.history.replaceState({}, "", "/?signedOut=1");
    expect(captureReturnAddress()).toBe("/");
  });

  it("round-trips redirect state", () => {
    const state = encodeRedirectState({
      returnTo: "/?page=3",
      reason: "recovery",
    });
    expect(decodeRedirectState(state)).toEqual({
      returnTo: "/?page=3",
      reason: "recovery",
    });
  });

  it.each([
    ["protocol-relative", "//evil.example/x"],
    ["backslash trick", "/\\evil.example"],
    ["absolute URL", "https://evil.example/"],
    ["javascript scheme", "javascript:alert(1)"],
    ["empty", ""],
    ["non-string", 5],
  ])("falls back to / for a %s returnTo", (_label, returnTo) => {
    expect(
      decodeRedirectState(JSON.stringify({ returnTo, reason: "initial" }))
        .returnTo,
    ).toBe("/");
  });

  it("falls back to / and no reason for malformed state", () => {
    expect(decodeRedirectState("not json")).toEqual({
      returnTo: "/",
      reason: null,
    });
    expect(decodeRedirectState(undefined)).toEqual({
      returnTo: "/",
      reason: null,
    });
    expect(
      decodeRedirectState(JSON.stringify({ returnTo: "/", reason: "other" })),
    ).toEqual({
      returnTo: "/",
      reason: null,
    });
  });

  it("restores a safe address and ignores unsafe ones", () => {
    restoreReturnAddress("/?page=4#a");
    expect(address()).toBe("/?page=4#a");
    restoreReturnAddress("//evil.example");
    expect(address()).toBe("/");
    expect(isSafeReturnAddress("/ok")).toBe(true);
  });
});

describe("signed-out marker", () => {
  it("is recognized only with the value 1", () => {
    window.history.replaceState({}, "", "/?signedOut=1");
    expect(hasSignedOutMarker()).toBe(true);
    window.history.replaceState({}, "", "/?signedOut=true");
    expect(hasSignedOutMarker()).toBe(false);
    window.history.replaceState({}, "", "/");
    expect(hasSignedOutMarker()).toBe(false);
  });

  it("is added and removed without touching other parameters or the hash", () => {
    window.history.replaceState({}, "", "/?page=2#h");
    setSignedOutMarker();
    expect(address()).toBe("/?page=2&signedOut=1#h");
    expect(hasSignedOutMarker()).toBe(true);
    clearSignedOutMarker();
    expect(address()).toBe("/?page=2#h");
  });

  it("leaves the address alone when there is no marker to clear", () => {
    window.history.replaceState({ keep: true }, "", "/?page=2");
    clearSignedOutMarker();
    expect(address()).toBe("/?page=2");
    expect(window.history.state).toEqual({ keep: true });
  });
});
