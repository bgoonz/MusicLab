// Before anything else runs: a sign-in code from the app leaves the address at once (handoff-fragment.ts).
import { claimHandoffCode } from "./handoff-fragment";
// And so does the one Google sends back when Google Drive is connected.
import "./files/connect/drive-return";
// First, so component modules (imported by App) come after it and can override it.
import "@fontsource-variable/inter/wght.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "./global.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App, preloadPage } from "./app/App";
import { createPlatform } from "./app/services";
import { afterStartup, holdForFirstTool } from "./services/after-startup";
import { songsKept } from "./services/recordings/songs-kept";
import { IS_NATIVE } from "./platform";
import { keepHeadStart } from "./sandbox/head-start";
import {
  onPreloadError,
  warmChunk,
  watchForLeaving,
} from "./app/chunk-recovery";
import { installCaptureTracking } from "./services/sound/audio-session";
import { setLanguage, startingLanguage } from "./i18n";

/** The longest the pre-rendered page waits for the app before the app draws anyway. */
const START_WAIT_MS = 4000;

// After a deploy, a tab opened before it asks for page code that no longer exists. Reload the same
// address (which keeps history.state) to get the new version: once per build, so a real outage can't
// loop (app/chunk-recovery.ts). The error still reaches the page, which shows "just updated" if the
// reload can't happen. Not cancelled: a cancelled preload error hands the importer an empty module.
window.addEventListener("vite:preloadError", onPreloadError);
// Except while the page is being left, which makes its downloads fail too.
watchForLeaving(window);

// Count every microphone this page opens, so the iPhone's shared audio session can follow it
// (services/sound/audio-session.ts). Before anything can ask for one. It also takes the page out of "auto",
// which the iPhone's silent switch mutes, before anything plays.
installCaptureTracking();

const platform = createPlatform();
if (
  !IS_NATIVE &&
  platform.loadDb &&
  platform.auth.isReady() &&
  platform.auth.currentUser().isGuest &&
  /^\/practice\/[^/]+\/?$/.test(location.pathname)
)
  holdForFirstTool();

// The iOS and Android app only (a build-time constant, so the website's bundle has none of this).
const native = IS_NATIVE
  ? import("./native/shell").then((shell) => {
      // Links to the website carry a one-time sign-in code for the account (services/sign-in/sign-in-handoff.ts).
      shell.startNativeShell({
        idToken: async () =>
          platform.auth.currentUser().isGuest ? null : platform.auth.idToken(),
      });
      return shell;
    })
  : undefined;

// The website opened from the app with a sign-in code: sign in to the app's account, asking first if
// another account is signed in here (docs/plans/phone-apps/app-to-web-sign-in.md).
const handoffCode = IS_NATIVE ? null : claimHandoffCode();
if (handoffCode)
  void import("./services/sign-in/sign-in-handoff").then(
    ({ completeHandoff, switchQuestion }) =>
      completeHandoff(handoffCode, platform.auth, (current) =>
        window.confirm(switchQuestion(current)),
      ),
  );

// The page on screen is the pre-rendered one (index.html). React replaces it on the first render, so
// render once React can draw the same page: when Firebase knows who's signed in (read from this
// device), this address's page code is here and so are the words of this device's language (the
// hosting sent the page pre-rendered in it; docs/plans/product/i18n.md). Until then the pre-rendered page stays.
const accountReady = platform.auth.ready.then(() => {
  if (!platform.auth.currentUser().isGuest)
    return platform.account?.load().catch(() => {});
});
const ready = Promise.all([
  accountReady,
  preloadPage(location.pathname).catch(() => {}),
  setLanguage(startingLanguage()),
]);
const waited = new Promise((resolve) => setTimeout(resolve, START_WAIT_MS));
void Promise.race([ready, waited]).then(() => {
  keepHeadStart();
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App platform={platform} />
    </StrictMode>,
  );
  void native?.then((shell) => requestAnimationFrame(() => shell.hideSplash()));
  // A song Song Studio was still working on, or that is ready and wasn't opened.
  if (songsKept())
    afterStartup(
      () =>
        void warmChunk(() =>
          import("./sandbox/media/song-work/song-notice").then((songs) =>
            songs.showSongs(),
          ),
        ),
    );
  // Home and Templates (which it holds) open at once, and still open if the connection goes. The app has every page.
  if (!IS_NATIVE)
    afterStartup(
      () =>
        void warmChunk(() =>
          Promise.all([
            import("./library/LibraryPage"),
            import("./library/HomeIntro"),
          ]),
        ),
    );
});
