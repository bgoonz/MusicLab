import { defineConfig } from "vite";
import { APP_ORIGINS } from "./config.mjs";

export default defineConfig({
  define: {
    __APP_ORIGINS__: JSON.stringify(APP_ORIGINS),
  },
  build: {
    target: "es2022",
    outDir: "dist",
    // Emptying on every watch rebuild would briefly 404 the running sandbox.
    emptyOutDir: !process.argv.includes("--watch"),
    sourcemap: true,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: { run: "run.html" },
    },
  },
});
