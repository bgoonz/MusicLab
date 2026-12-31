import { defineConfig, type UserConfig } from "vite";
import { leanZod } from "../../packages/protocol/lean-zod.ts";
import { APP_ORIGINS } from "./config.mjs";
import { partFiles } from "./parts-plugin.ts";
import { soundVersions } from "./sound-versions.mjs";

/** What the split runtime and the one in a single file (parts-plugin.ts) have in common. */
const shared = {
  root: import.meta.dirname,
  define: {
    __APP_ORIGINS__: JSON.stringify(APP_ORIGINS),
    // Each sample's address carries its folder's version, so sounds can be cached for a year.
    __SOUND_VERSIONS__: JSON.stringify(soundVersions()),
  },
  build: {
    target: "es2022",
    // Local builds keep source maps for debugging. The live build makes them without pointing to them
    // ("hidden"): an open developer tools panel fetching a map trips the sandbox's connect-src, which
    // made every tool look broken.
    sourcemap: process.env.SANDBOX_OUT_DIR ? "hidden" : true,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      treeshake: {
        // tonal's packages only fill their own tables as they load, but don't say so: without this every one
        // of them is in whatever chunk first imports a single name from "tonal".
        moduleSideEffects: [
          {
            test: /[\\/]node_modules[\\/](?:@tonaljs[\\/]|tonal[\\/])/,
            sideEffects: false,
          },
        ],
      },
    },
  },
} satisfies UserConfig;

export default defineConfig({
  ...shared,
  plugins: [leanZod(), partFiles(shared)],
  build: {
    ...shared.build,
    // The production build goes elsewhere so it never replaces what the local sandbox serves.
    outDir: process.env.SANDBOX_OUT_DIR ?? "dist",
    // Emptying on every watch rebuild would briefly 404 the running sandbox.
    emptyOutDir: !process.argv.includes("--watch"),
    rollupOptions: {
      ...shared.build.rollupOptions,
      input: {
        run: "run.html",
        youtube: "youtube.html",
        tiktok: "tiktok.html",
        facebook: "facebook.html",
        instagram: "instagram.html",
        score: "score.html",
      },
    },
  },
});
