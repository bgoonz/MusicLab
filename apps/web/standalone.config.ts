import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

/** One classic script the exported tool file can inline. It must not share the app's bundle. */
export default defineConfig({
  root: fileURLToPath(new URL("../..", import.meta.url)),
  // Sampled instruments load from the public sandbox. An opened file has no local sound library.
  define: {
    "import.meta.url": JSON.stringify(
      "https://practice-lab-sandbox.pages.dev/standalone.js",
    ),
  },
  // <lab-sheet>'s score engine stays out of exported files: it would double their size.
  resolve: {
    alias: {
      opensheetmusicdisplay: fileURLToPath(
        new URL(
          "../../packages/sdk/src/score/sheet-standalone-stub.ts",
          import.meta.url,
        ),
      ),
    },
  },
  build: {
    target: "es2022",
    outDir: "apps/web/public",
    emptyOutDir: false,
    cssCodeSplit: false,
    sourcemap: false,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      input: fileURLToPath(
        new URL("../../packages/sdk/src/standalone.ts", import.meta.url),
      ),
      output: {
        format: "iife",
        inlineDynamicImports: true,
        entryFileNames: "lab-standalone.js",
        name: "PracticeLabStandalone",
      },
    },
  },
});
