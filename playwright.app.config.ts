import { defineConfig, devices } from "@playwright/test";
import { muteWebKit } from "./tests/mute-webkit";

muteWebKit();

/**
 * The iPhone app's own build in a browser (docs/plans/phone-apps/professional-phone-app.md, task M4): the website
 * built with the app's target (VITE_TARGET=native) into its own folder, apps/web/dist-e2e-app (never `dist`
 * or `dist-native`), served on a spare port and opened in WebKit at phone size with touch. The native side
 * is a small fake (tests/app/fake-capacitor.ts). Run with `npm run test:app` (through scripts/heavy.sh: it
 * builds the app and the sandbox).
 *
 * Silent: WebKit has no mute switch, so muteWebKit() adds tests/mute.ts's MUTE_SCRIPT to every page.
 *
 * Ports: the app on E2E_APP_BUILD_PORT (default 5487), the sandbox on E2E_APP_BUILD_SANDBOX_PORT (5488).
 * Check they're free first (`lsof -iTCP:<port> -sTCP:LISTEN -n -P`).
 */
const PORT = Number(process.env.E2E_APP_BUILD_PORT ?? 5487);
const SANDBOX_PORT = Number(process.env.E2E_APP_BUILD_SANDBOX_PORT ?? 5488);
const APP_BUILD_ORIGIN = `http://localhost:${PORT}`;
const SANDBOX_ORIGIN = `http://127.0.0.1:${SANDBOX_PORT}`;
const OUT = "dist-e2e-app";

export default defineConfig({
  testDir: "tests/app",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: [["list"]],
  use: {
    ...devices["iPhone 13"],
    browserName: "webkit",
    baseURL: APP_BUILD_ORIGIN,
    trace: "retain-on-failure",
    serviceWorkers: "block",
  },
  webServer: [
    {
      command:
        "pnpm --filter @practice-lab/sandbox run build --bypass-lock && pnpm --filter @practice-lab/sandbox run serve",
      url: `${SANDBOX_ORIGIN}/run.html`,
      env: {
        SANDBOX_ORIGIN,
        APP_ORIGINS: APP_BUILD_ORIGIN,
        SANDBOX_OUT_DIR: OUT,
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `pnpm --filter @practice-lab/web run build && pnpm --filter @practice-lab/web run preview --outDir ${OUT} --port ${PORT} --strictPort`,
      url: APP_BUILD_ORIGIN,
      // Set here, these win over apps/web/.env.local: a stand-in Firebase config, so the test never
      // reaches the live project. The version check asks the live address, which each test answers itself.
      env: {
        VITE_TARGET: "native",
        WEB_OUT_DIR: OUT,
        VITE_SANDBOX_ORIGIN: SANDBOX_ORIGIN,
        VITE_SITE_URL: "https://practicelabmusic.com",
        VITE_API: "off",
        VITE_FREE_API: "",
        VITE_FORMSPREE_FORM: "test-form",
        VITE_FIREBASE_API_KEY: "x",
        VITE_FIREBASE_PROJECT_ID: "x",
        VITE_FIREBASE_APP_ID: "x",
        VITE_FIREBASE_AUTH_DOMAIN: "x.firebaseapp.com",
        VITE_FIREBASE_MEASUREMENT_ID: "",
        VITE_APP_CHECK_SITE_KEY: "",
        VITE_APP_BUILD: "e2e",
      },
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
