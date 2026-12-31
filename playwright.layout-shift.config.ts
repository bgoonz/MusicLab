import { defineConfig, devices } from "@playwright/test";
import { CHROMIUM_MUTE } from "./tests/mute";
import { muteWebKit } from "./tests/mute-webkit";

muteWebKit();

/**
 * The layout-shift guard (tests/e2e/layout/layout-shift.spec.ts) on the website as visitors get it: built,
 * pre-rendered and served like the hosting (scripts/checks/speed/layout-shift-site.mjs). The same spec also runs in
 * the ordinary e2e suite against the dev server, which has no pre-rendered pages. Run with
 * `npm run test:layout-shift` (through scripts/heavy.sh: it builds the app and the sandbox).
 *
 * first-visit.spec.ts runs only here: a tool that starts before the app does so from its pre-rendered page
 * (apps/web/head-start.js). It opens all three browsers: only Chromium and Firefox can hand a running frame over.
 *
 * play-after-stop.spec.ts (its @release test) runs here too, for the three browsers; all of it also runs in the
 * ordinary suite, in Chromium.
 *
 * Ports: the site on E2E_LAYOUT_PORT (default 5491), the sandbox on E2E_LAYOUT_SANDBOX_PORT (5492).
 * Docs: docs/plans/layout-shift-e1.md.
 */
const PORT = Number(process.env.E2E_LAYOUT_PORT ?? 5491);
const SANDBOX_PORT = Number(process.env.E2E_LAYOUT_SANDBOX_PORT ?? 5492);
const SITE_ORIGIN = `http://localhost:${PORT}`;
const SANDBOX_ORIGIN = `http://127.0.0.1:${SANDBOX_PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  workers: 2,
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: SITE_ORIGIN,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      testMatch: [
        "layout-shift.spec.ts",
        "first-visit.spec.ts",
        "play-after-stop.spec.ts",
      ],
      use: {
        launchOptions: {
          args: [
            CHROMIUM_MUTE,
            "--site-per-process",
            // Never the live database, as in playwright.config.ts.
            "--host-resolver-rules=MAP firestore.googleapis.com ~NOTFOUND",
          ],
        },
      },
    },
    {
      name: "firefox",
      testMatch: ["first-visit.spec.ts", "play-after-stop.spec.ts"],
      use: {
        ...devices["Desktop Firefox"],
        launchOptions: { firefoxUserPrefs: { "media.volume_scale": "0" } },
      },
    },
    {
      name: "webkit",
      testMatch: ["first-visit.spec.ts", "play-after-stop.spec.ts"],
      use: { ...devices["Desktop Safari"] },
    },
  ],
  webServer: [
    {
      command:
        "pnpm --filter @practice-lab/sandbox run build --bypass-lock && pnpm --filter @practice-lab/sandbox run serve",
      url: `${SANDBOX_ORIGIN}/run.html`,
      env: {
        SANDBOX_ORIGIN,
        APP_ORIGINS: SITE_ORIGIN,
        SANDBOX_OUT_DIR: `dist-e2e-layout-shift-${SANDBOX_PORT}`,
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `node scripts/checks/speed/layout-shift-site.mjs ${PORT} ${SANDBOX_ORIGIN}`,
      url: SITE_ORIGIN,
      reuseExistingServer: false,
      timeout: 300_000,
    },
  ],
});
