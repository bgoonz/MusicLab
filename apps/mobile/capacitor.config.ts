import type { CapacitorConfig } from "@capacitor/cli";
import { KeyboardResize } from "@capacitor/keyboard";

/**
 * The iOS and Android apps (docs/plans/phone-apps/capacitor-app.md). The app is the website's own bundle, built
 * with `pnpm --filter @practice-lab/mobile run build` (scripts/build-prod.mjs native) and shipped inside the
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
  // The page's own light background behind the web view, so nothing flashes white or black while it loads.
  backgroundColor: "#f9f7f2",
  plugins: {
    // Shown until the first page has drawn (native/shell.ts hides it); the timeout is a backstop.
    SplashScreen: {
      launchShowDuration: 3000,
      launchFadeOutDuration: 200,
      backgroundColor: "#16181d",
      showSpinner: false,
    },
    // The web view ends at the keyboard (so the sticky top bar never slides under the status bar), and
    // the form bar (‹ › Done) that marks a web page stays hidden. native/shell.ts hides the tab bar
    // while the keyboard is up and matches its colour to the theme.
    Keyboard: {
      resize: KeyboardResize.Native,
      resizeOnFullScreen: true,
    },
  },
};

export default config;
