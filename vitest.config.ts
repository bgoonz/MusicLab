import { defineConfig } from "vitest/config";
import { templateManifests } from "./apps/web/template-manifests.ts";

export default defineConfig({
  // The web app imports templates' manifests with "?lab-manifest" (apps/web/src/library/templates.ts).
  plugins: [templateManifests()],
  test: {
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts", "templates/*.test.ts", "scripts/*.test.ts"],
    environment: "node",
  },
});
