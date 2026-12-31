// Every kind of page, with the local emulators, so signed-in pages can be photographed without a real account.
//   OUT=<folder> E2E_LIVE_PORT=5463 E2E_LIVE_SANDBOX_PORT=5464 scripts/heavy.sh pnpm exec playwright test -c scripts/shots/polish.config.ts
// ONLY=home,files narrows the pages; --project=desk or --project=phone picks a view; SCHEMES=light,dark.
import { defineConfig } from "@playwright/test";
import live from "../../playwright.live.config";
import { CHROMIUM_MUTE } from "../../tests/mute";

export default defineConfig({
  ...live,
  // SERVERS=up: the three servers of the live config already run on these ports (quicker for round after round).
  ...(process.env.SERVERS === "up" ? { webServer: undefined } : {}),
  testDir: ".",
  testMatch: /polish\.shots\.ts/,
  timeout: 150_000,
  fullyParallel: true,
  workers: Number(process.env.PW_WORKERS ?? 3),
  reporter: [["line"]],
  use: { ...live.use, trace: "off" },
  projects: [
    {
      name: "desk",
      use: {
        browserName: "chromium",
        launchOptions: {
          args: [
            CHROMIUM_MUTE,
            "--use-fake-ui-for-media-stream",
            "--use-fake-device-for-media-stream",
          ],
        },
      },
    },
    { name: "phone", use: { browserName: "webkit" } },
  ],
});
