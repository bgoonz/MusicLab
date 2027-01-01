import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";
import { APP_ORIGIN, APP_PORT, SANDBOX_ORIGIN, SANDBOX_PORT, SPARE_PORTS } from "./tests/e2e/origins";
import { CHROMIUM_MUTE } from "./tests/mute";
import { muteWebKit } from "./tests/mute-webkit";
import { filePattern, suiteWorkers, webkitSpecFiles, webkitWorkers } from "./scripts/checks/browser/e2e-workers.mjs";

// WebKit has no switch as Chromium does (below): every page it opens, in any spec, is muted from here.
muteWebKit();

/**
 * The microphone tests feed Chromium's fake microphone a known signal: bursts of A4 (440 Hz),
 * 0.3 s on and 0.2 s off, so a tool should hear "A4" in tune and an attack every half second.
 */
function testMicrophoneFile() {
  const path = fileURLToPath(new URL("./.cache/test-audio/a4-bursts.wav", import.meta.url));
  mkdirSync(fileURLToPath(new URL("./.cache/test-audio/", import.meta.url)), { recursive: true });
  const rate = 48_000;
  const seconds = 4;
  const samples = new Int16Array(rate * seconds);
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const inBurst = t % 0.5;
    const envelope = inBurst < 0.3 ? Math.min(1, inBurst / 0.002) * Math.min(1, (0.3 - inBurst) / 0.01) : 0;
    samples[i] = Math.round(envelope * 0.5 * 32767 * Math.sin(2 * Math.PI * 440 * t));
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + samples.byteLength, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(samples.byteLength, 40);
  const tmp = path + "." + randomUUID();
  writeFileSync(tmp, Buffer.concat([header, Buffer.from(samples.buffer)]));
  renameSync(tmp, path);
  return path;
}

// Sized to the Mac's free capacity when the suite starts (scripts/checks/browser/e2e-workers.mjs); --workers or PW_WORKERS wins.
const { workers, note } = suiteWorkers();
if (note) console.error(`Browser workers: ${workers} (${note})`);
// Specs that open WebKit run in their own project with fewer workers: WebKit is the heaviest browser here and
// stalls first on a busy Mac (docs/gotchas/testing.md).
const webkitMatch = filePattern(webkitSpecFiles(fileURLToPath(new URL("./tests/e2e/", import.meta.url))));
// Report what each test did, for checks.mjs's rerun of failures (scripts/checks/browser/e2e-rerun.mjs).
const jsonReport = process.env.PL_E2E_JSON;

const runId = process.env.PL_E2E_ID;
if (runId && !/^[0-9a-f-]{36}$/.test(runId)) throw Error("Invalid browser run id");
export default defineConfig({
  ...(runId && {
    outputDir: `test-results/${runId}`,
    globalSetup: fileURLToPath(new URL("./scripts/checks/browser/verify-servers.mjs",import.meta.url)),
  }),
  workers,
  testDir: "tests/e2e",
  // No retries: a failure is rerun alone by checks.mjs instead, one worker, so it isn't tried twice under load.
  retries: 0,
  projects: [
    { name: "main", testIgnore: webkitMatch },
    { name: "webkit", testMatch: webkitMatch, workers: webkitWorkers(workers ?? Infinity) },
  ],
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  reporter: jsonReport ? [["list"], ["json", { outputFile: jsonReport }]] : [["list"]],
  use: {
    baseURL: APP_ORIGIN,
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
    // This device's sound has been checked (apps/web/src/sandbox/sound-check/sound-check.ts), so listening tools start at
    // once. sound-check.spec.ts clears it to see the check itself.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: APP_ORIGIN,
          localStorage: [
            {
              name: "practice-lab:mic-latency",
              value: JSON.stringify({
                latencyMs: 0,
                source: "measured",
                at: "2026-12-19T00:00:00.000Z",
              }),
            },
          ],
        },
      ],
    },
    launchOptions: {
      args: [
        "--autoplay-policy=no-user-gesture-required",
        // No sound from test runs (tests/mute.ts).
        CHROMIUM_MUTE,
        // Test runs never reach the live database, even through a dev server that is already running
        // with apps/web/.env.local: their reads would spend the site's free daily Firestore quota.
        // With a stand-in Worker address (below) they reach nothing but this computer: the specs answer the rest.
        process.env.E2E_FREE_API
          ? "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"
          : "--host-resolver-rules=MAP firestore.googleapis.com ~NOTFOUND",
        "--site-per-process",
        // A fake microphone that plays a known file, and no permission prompt.
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        `--use-file-for-fake-audio-capture=${testMicrophoneFile()}`,
      ],
    },
  },
  webServer: [
    {
      // On spare ports the build has its own folder, so it needn't wait for the shared watcher's lock.
      command: `pnpm --filter @practice-lab/sandbox run build${(runId || SPARE_PORTS) ? " --bypass-lock" : ""} && pnpm --filter @practice-lab/sandbox run serve`,
      url: `${SANDBOX_ORIGIN}/run.html`,
      // On spare ports the sandbox is built for them into its own folder, leaving the shared dist alone.
      env: runId || SPARE_PORTS
        ? { SANDBOX_ORIGIN, APP_ORIGINS: APP_ORIGIN, SANDBOX_OUT_DIR: `dist-e2e-${runId ?? SANDBOX_PORT}` }
        : { SANDBOX_ORIGIN, APP_ORIGINS: APP_ORIGIN },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `pnpm --filter @practice-lab/web run dev --port ${APP_PORT}${(runId || SPARE_PORTS) ? " --bypass-lock" : ""}`,
      url: APP_ORIGIN,
      // Variables set here win over apps/web/.env.local. Without a Firebase config the app runs fully
      // local, in every browser (the host rule above is Chromium's only).
      env: {
        // A V8 guard for the dev server under load (scripts/checks/browser/e2e-v8-guard.mjs).
        NODE_OPTIONS: [
          process.env.NODE_OPTIONS,
          // A file URL: the repository's path has a space, which NODE_OPTIONS would split on.
          `--import=${new URL("./scripts/checks/browser/e2e-v8-guard.mjs", import.meta.url).href}`,
        ]
          .filter(Boolean)
          .join(" "),
        VITE_SANDBOX_ORIGIN: SANDBOX_ORIGIN,
        VITE_FIREBASE_API_KEY: "",
        VITE_FIREBASE_PROJECT_ID: "",
        VITE_FIREBASE_APP_ID: "",
        // A stand-in Worker address the specs answer with page.route (song-studio.spec.ts, separating).
        // Opt-in: without it the app keeps .env.local's address, and specs that need one skip. The release
        // checks set it empty for the suite (no address), then to a stand-in for the ones that skipped
        // (scripts/checks/browser/e2e-hosted.mjs).
        // The feedback form's id goes with it (feedback.spec.ts answers formspree.io).
        ...(process.env.E2E_FREE_API === undefined
          ? {}
          : {
              VITE_FREE_API: process.env.E2E_FREE_API,
              VITE_FORMSPREE_FORM: process.env.E2E_FREE_API ? "test-form" : "",
            }),
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
