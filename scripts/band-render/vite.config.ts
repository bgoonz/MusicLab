import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

// Serves the render page with the sandbox's sample library at /sounds (as tools get it).
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  publicDir: fileURLToPath(
    new URL("../../apps/sandbox/public", import.meta.url),
  ),
  server: { port: 5392, strictPort: false },
  logLevel: "warn",
});
