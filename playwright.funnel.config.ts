import { defineConfig } from "@playwright/test";
import live from "./playwright.live.config";

// Reuse the local Auth and Firestore emulators. The browser intercepts every mock Worker request.
const servers = Array.isArray(live.webServer) ? live.webServer : [];
export default defineConfig({
  ...live,
  testDir: "tests/funnel",
  projects: live.projects?.filter((project) => project.name === "chromium"),
  webServer: servers.map((server) => server.url === live.use?.baseURL
    ? { ...server, env: { ...server.env, VITE_FREE_API: `${server.url}/__mock-worker` } }
    : server),
});
