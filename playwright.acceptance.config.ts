import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

/**
 * The acceptance corpus's browser probes (tests/acceptance/README.md, Investigation 03). The same app
 * and sandbox servers as the e2e suite; tests that play the clock in real time, so they get longer.
 *
 *   npx playwright test -c playwright.acceptance.config.ts                       the fixtures (validation)
 *   ACCEPTANCE_TOOLS=<dir> npx playwright test -c playwright.acceptance.config.ts tool files to grade
 *   ACCEPTANCE_BENCH=bench/results/<run>.json …                                  a benchmark run's tools
 *
 * Two projects: desktop Chromium, and WebKit at phone width (iPhone 15 Pro, 393 px), where the probes
 * add a `fits` check. `--project=chromium` runs one. WebKit stalls when the Mac's display sleeps: run
 * `caffeinate -u -d` beside it (docs/gotchas/testing.md).
 */
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];

export default defineConfig({
  ...base,
  testDir: "tests/acceptance",
  timeout: 90_000,
  projects: [
    { name: "chromium" },
    {
      name: "webkit-phone",
      // The base config's Chromium switches don't apply; the spec mutes WebKit with an init script.
      use: { ...iPhone, browserName: "webkit", launchOptions: {} },
    },
  ],
});
