import { defineConfig } from "vitest/config";
import { templateManifests } from "./apps/web/template-manifests.ts";
import { repoFiles } from "./apps/worker/repo-files-plugin.ts";

export default defineConfig({
  // The web app imports templates' manifests with "?lab-manifest" (apps/web/src/library/templates/templates.ts).
  // The Worker's docs library imports the tracked file list (apps/worker/repo-files-plugin.ts).
  plugins: [templateManifests(), repoFiles()],
  test: {
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts", "templates/*.test.ts", "scripts/**/*.test.ts", "tests/bench/*.test.ts", "tests/bench/realism/*.test.ts"],
    environment: "node",
  },
});
