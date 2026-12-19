import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const srcRoot = resolve(__dirname, "../../../src");
const THEME_FILE = "features/theme/useTheme.js";
// Storage API access, not the "sessionStorage" option value used for MSAL.
const LOCAL_STORAGE_ACCESS =
  /\blocalStorage\s*\.|\bwindow\s*\.\s*localStorage\b/;
const SESSION_STORAGE_ACCESS =
  /\bsessionStorage\s*\.|\bwindow\s*\.\s*sessionStorage\b/;

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return relative(srcRoot, path).startsWith("generated")
        ? []
        : sourceFiles(path);
    }
    return /\.(js|jsx)$/.test(name) ? [path] : [];
  });
}

describe("browser storage policy (FR-015)", () => {
  const files = sourceFiles(srcRoot).map((path) => ({
    name: relative(srcRoot, path).replaceAll("\\", "/"),
    code: readFileSync(path, "utf8"),
  }));

  it("scans the application sources", () => {
    expect(
      files.some((file) => file.name === "features/auth/msalConfig.js"),
    ).toBe(true);
  });

  it("uses local storage only for the theme preference", () => {
    const offenders = files
      .filter(
        (file) =>
          file.name !== THEME_FILE && LOCAL_STORAGE_ACCESS.test(file.code),
      )
      .map((file) => file.name);
    expect(offenders).toEqual([]);
  });

  it("never touches session storage directly (only MSAL does)", () => {
    const offenders = files
      .filter((file) => SESSION_STORAGE_ACCESS.test(file.code))
      .map((file) => file.name);
    expect(offenders).toEqual([]);
  });
});
