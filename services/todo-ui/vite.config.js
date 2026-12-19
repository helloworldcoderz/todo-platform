import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const uiRoot = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(uiRoot, "../..");
const SAFE_VALUE = /^[A-Za-z0-9._:/-]+$/;

function safeValue(value) {
  return typeof value === "string" && SAFE_VALUE.test(value) ? value : "";
}

/**
 * Serves /config.js in dev mode from the same TODO_UI_* variables the container uses
 * (repo-root .env, overridden by the shell environment). The values are not compiled
 * into the bundle: envPrefix stays VITE_.
 */
function runtimeConfigDevPlugin(mode) {
  return {
    name: "todo-ui-runtime-config",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/config.js", (_req, res) => {
        const env = loadEnv(mode, repoRoot, "TODO_UI_");
        const config = {
          tenantId: safeValue(env.TODO_UI_TENANT_ID),
          clientId: safeValue(env.TODO_UI_CLIENT_ID),
          apiScope: safeValue(env.TODO_UI_API_SCOPE),
        };
        res.setHeader("Content-Type", "application/javascript");
        res.setHeader("Cache-Control", "no-store");
        res.end(`window.__TODO_UI_CONFIG__ = ${JSON.stringify(config)};\n`);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget = env.VITE_TODO_API_PROXY_TARGET || "http://localhost:8000";

  return {
    plugins: [
      react(),
      runtimeConfigDevPlugin(mode),
      {
        name: "todo-ui-relative-generated-api-base",
        transform(code, id) {
          if (id.includes("/src/generated/") && id.endsWith("ApiClient.js")) {
            return code.replaceAll("http://localhost", "");
          }
          return code;
        },
      },
    ],
    server: {
      port: 8080,
      strictPort: true,
      proxy: {
        "/v1": {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
