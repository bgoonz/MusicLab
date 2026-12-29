import { defineConfig, devices } from "@playwright/test";
import { CHROMIUM_MUTE, FIREFOX_MUTE } from "./tests/mute";
import { muteWebKit } from "./tests/mute-webkit";

muteWebKit();

/**
 * Live lessons end to end: two people in two browser contexts, each signed in to the Firebase
 * emulators (Auth and Firestore with the real firestore.rules), with Chromium's fake camera and
 * microphone. Needs Java for the emulators. Run with `npm run test:e2e:live`.
 *
 * Ports: the app on E2E_LIVE_PORT (default 5363), the sandbox on E2E_LIVE_SANDBOX_PORT (5364); the emulators on 9099 (Auth) and 8080 (Firestore),
 * as in firebase.emulators.json.
 */
const PORT = Number(process.env.E2E_LIVE_PORT ?? 5363);
const ORIGIN = `http://localhost:${PORT}`;
const PROJECT = "demo-practice-lab";
// Tools run in the sandbox (tool-memory.spec.ts): built into its own folder for this port, so the shared
// dev sandbox and its build are left alone.
const SANDBOX_PORT = Number(process.env.E2E_LIVE_SANDBOX_PORT ?? 5364);
const SANDBOX_ORIGIN = `http://127.0.0.1:${SANDBOX_PORT}`;

export default defineConfig({
  testDir: "tests/live",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: ORIGIN,
    trace: "retain-on-failure",
  },
  // Each browser with a fake camera and microphone and no permission prompt. Firefox and WebKit
  // (Safari's engine) are installed with `npx playwright install firefox webkit`.
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          args: [
            CHROMIUM_MUTE,
            "--autoplay-policy=no-user-gesture-required",
            "--use-fake-ui-for-media-stream",
            "--use-fake-device-for-media-stream",
          ],
        },
      },
    },
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        launchOptions: {
          firefoxUserPrefs: {
            "media.navigator.streams.fake": true,
            "media.navigator.permission.disabled": true,
            "media.autoplay.default": 0,
            "media.autoplay.blocking_policy": 0,
            ...FIREFOX_MUTE,
          },
        },
      },
    },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: [
    {
      command: `pnpm exec firebase emulators:start --config firebase.emulators.json --only auth,firestore --project ${PROJECT}`,
      // Auth answers once both emulators are up (Firestore starts first).
      url: "http://127.0.0.1:9099",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      // The CLI stops the emulators' Java processes itself on SIGINT; a plain kill leaves them running.
      gracefulShutdown: { signal: "SIGINT", timeout: 15_000 },
    },
    {
      command:
        "pnpm --filter @practice-lab/sandbox run build --bypass-lock && pnpm --filter @practice-lab/sandbox run serve",
      url: `${SANDBOX_ORIGIN}/run.html`,
      env: {
        SANDBOX_ORIGIN,
        APP_ORIGINS: ORIGIN,
        SANDBOX_OUT_DIR: `dist-e2e-${SANDBOX_PORT}`,
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `pnpm --filter @practice-lab/web run dev --port ${PORT} --strictPort`,
      url: ORIGIN,
      // Variables set here win over apps/web/.env.local, so this never touches the real project.
      env: {
        VITE_FIREBASE_API_KEY: "demo-key",
        VITE_FIREBASE_PROJECT_ID: PROJECT,
        VITE_FIREBASE_APP_ID: "1:0:web:0",
        VITE_FIREBASE_AUTH_DOMAIN: `${PROJECT}.firebaseapp.com`,
        VITE_FIREBASE_MEASUREMENT_ID: "",
        VITE_FIREBASE_EMULATORS: "127.0.0.1",
        VITE_SANDBOX_ORIGIN: SANDBOX_ORIGIN,
        VITE_APP_CHECK_SITE_KEY: "",
        VITE_FREE_API: "",
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
