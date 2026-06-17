import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import svgr from "vite-plugin-svgr";
import path from "path";

// GitHub Pages 项目站点的 URL 形如 https://<user>.github.io/<repo>/
// 通过 BASE_PATH 环境变量在 CI 里注入，本地 dev / preview 仍然走根路径
export default defineConfig({
  base: process.env.BASE_PATH ?? "/",
  plugins: [
    react(),
    tailwindcss(),
    svgr({
      svgrOptions: {
        icon: true,
        exportType: "named",
        namedExport: "ReactComponent",
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  optimizeDeps: {
    exclude: ["@sentry/react", "@sentry/core", "@sentry/browser"],
  },
  build: {
    target: "esnext",
  },
});
