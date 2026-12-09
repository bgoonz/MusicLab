import { defineConfig } from "vite";
import { repoFiles } from "./repo-files-plugin.ts";

/** Bundles the Worker into one ES module (dist/index.js), templates included, for wrangler to deploy. */
export default defineConfig({
  // Admin → Docs: which repository files exist, so a doc's mention of one becomes a link (names only).
  plugins: [repoFiles()],
  build: {
    ssr: "src/index.ts",
    outDir: "dist",
    target: "es2022",
    minify: false,
    rollupOptions: { output: { format: "es", entryFileNames: "index.js" } },
  },
  ssr: { target: "webworker", noExternal: true },
});
