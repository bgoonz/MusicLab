import base from "../../playwright.config";
import { defineConfig } from "@playwright/test";
// Phones in WebKit: Chromium's emulated 2x pixel ratio doesn't reach the cross-site tool frame (it renders at half width).
export default defineConfig({
  ...base,
  testDir: ".",
  testMatch: /.*\.shots\.ts/,
  timeout: 120_000,
  fullyParallel: true,
  workers: 6,
  reporter: [["line"]],
  projects: [
    {
      name: "desk",
      grep: /-desk/,
      use: { ...base.use, browserName: "chromium" },
    },
    {
      name: "phone",
      grep: /-phone/,
      use: { ...base.use, browserName: "webkit", launchOptions: {} },
    },
  ],
});
