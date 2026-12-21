import { defineConfig } from "vite";
import { readFileSync } from "node:fs";

const { projectId, endpoint, publishableKey } = JSON.parse(
  readFileSync(new URL("../../iuiu.config.json", import.meta.url), "utf8")
);

export default defineConfig({
  root: "apps/client",
  base: "./",
  define: { __IUIU_PUBLIC__: JSON.stringify({ projectId, endpoint, publishableKey }) },
  server: { port: 5273, host: "0.0.0.0" },
  build: { outDir: "../../dist/client", emptyOutDir: true }
});
