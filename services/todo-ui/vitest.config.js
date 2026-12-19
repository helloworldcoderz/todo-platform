import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: "./tests/setup.js",
    include: ["tests/**/*.test.{js,jsx}"],
    coverage: {
      provider: "v8",
      include: [
        "src/lib/**/*.js",
        "src/components/**/*.jsx",
        "src/features/todos/**/*.js",
        "src/features/todos/**/*.jsx",
        "src/App.jsx",
        "src/bootstrap.jsx",
        "src/config/**/*.js",
        "src/features/auth/**/*.js",
        "src/features/auth/**/*.jsx",
      ],
      exclude: ["src/generated/**", "dist/**"],
      thresholds: {
        lines: 70,
        statements: 70,
        functions: 70,
        branches: 70,
      },
    },
  },
});
