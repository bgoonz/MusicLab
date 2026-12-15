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
import { IS_NATIVE } from "./platform";
import { recoverFromStaleChunk } from "./app/chunk-recovery";
import { installCaptureTracking } from "./services/audio-session";

/** The longest the pre-rendered page waits for the app before the app draws anyway. */
const START_WAIT_MS = 4000;

// After a deploy, a tab opened before it asks for page code that no longer exists. Reload the same
// address (which keeps history.state) to get the new version: once per build, so a real outage can't
// loop (app/chunk-recovery.ts). The error still reaches the page, which shows "just updated" if the
// reload can't happen. Not cancelled: a cancelled preload error hands the importer an empty module.
window.addEventListener("vite:preloadError", () => {
  recoverFromStaleChunk();
});

// Count every microphone this page opens, so the iPhone's shared audio session can follow it
// (services/audio-session.ts). Before anything can ask for one. It also takes the page out of "auto",
// which the iPhone's silent switch mutes, before anything plays.
installCaptureTracking();

const platform = createPlatform();

// The iOS and Android app only (a build-time constant, so the website's bundle has none of this).
const native = IS_NATIVE
  ? import("./native/shell").then((shell) => {
      shell.startNativeShell();
      return shell;
    })
  : undefined;

// The page on screen is the pre-rendered one (index.html). React replaces it on the first render, so
// render once React can draw the same page: when Firebase knows who's signed in (read from this
// device) and this address's page code is here. Until then the pre-rendered page stays visible.
const accountReady = platform.auth.ready.then(() => {
  if (!platform.auth.currentUser().isGuest)
    return platform.account?.load().catch(() => {});
});
const ready = Promise.all([
  accountReady,
  preloadPage(location.pathname).catch(() => {}),
]);
const waited = new Promise((resolve) => setTimeout(resolve, START_WAIT_MS));
void Promise.race([ready, waited]).then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App platform={platform} />
    </StrictMode>,
  );
  void native?.then((shell) => requestAnimationFrame(() => shell.hideSplash()));
});
