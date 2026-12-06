import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The iOS and Android apps (docs/plans/capacitor-app.md). The app is the website's own bundle, built
 * with `npm run build -w @practice-lab/mobile` (scripts/build-prod.mjs native) and shipped inside the
 * binary: it never loads practicelabmusic.com in its web view (`server.url` is for live reload only).
 *
 * The page's origin is `capacitor://localhost` on iOS and `https://localhost` on Android. Both must be
 * in deploy.json `appOrigins` (the sandbox's frame-ancestors and postMessage checks) and the Worker's
 * `APP_ORIGINS` before tools run or the Worker answers.
 */
const config: CapacitorConfig = {
  appId: "com.practicelabmusic.app",
  appName: "Practice Lab Music",
  webDir: "../web/dist-native",
  // Capacitor's defaults, spelled out because the allowlists above depend on them.
  server: {
    hostname: "localhost",
    iosScheme: "capacitor",
    androidScheme: "https",
  },
};

export default config;
