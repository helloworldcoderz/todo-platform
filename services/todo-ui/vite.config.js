import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget = env.VITE_TODO_API_PROXY_TARGET || "http://localhost:8000";

  return {
    plugins: [
      react(),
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
      proxy: {
        "/v1": {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
