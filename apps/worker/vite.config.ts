import { defineConfig } from "vite";

/** Bundles the Worker into one ES module (dist/index.js), templates included, for wrangler to deploy. */
export default defineConfig({
  build: {
    ssr: "src/index.ts",
    outDir: "dist",
    target: "es2022",
    minify: false,
    rollupOptions: { output: { format: "es", entryFileNames: "index.js" } },
  },
  ssr: { target: "webworker", noExternal: true },
});
