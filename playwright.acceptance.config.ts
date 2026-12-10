import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * The acceptance corpus's browser probes (tests/acceptance/README.md, Investigation 03). The same app
 * and sandbox servers as the e2e suite; tests that play the clock in real time, so they get longer.
 *
 *   npx playwright test -c playwright.acceptance.config.ts                       the fixtures (validation)
 *   ACCEPTANCE_TOOLS=<dir> npx playwright test -c playwright.acceptance.config.ts tool files to grade
 *   ACCEPTANCE_BENCH=bench/results/<run>.json …                                  a benchmark run's tools
 */
export default defineConfig({
  ...base,
  testDir: "tests/acceptance",
  timeout: 90_000,
});
