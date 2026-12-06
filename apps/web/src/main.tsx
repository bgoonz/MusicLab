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

/** The longest the pre-rendered page waits for the app before the app draws anyway. */
const START_WAIT_MS = 4000;
const RELOADED = "practice-lab:reloaded-for-chunk";

// After a deploy, a tab opened before it asks for page code that no longer exists. Load the page
// again (once a minute at most, so a real outage can't loop) to get the new version.
window.addEventListener("vite:preloadError", (event) => {
  const last = Number(sessionStorage.getItem(RELOADED) ?? 0);
  if (Date.now() - last < 60_000) return;
  sessionStorage.setItem(RELOADED, String(Date.now()));
  event.preventDefault();
  location.reload();
});

const platform = createPlatform();

// The iOS and Android app only (a build-time constant, so the website's bundle has none of this).
const native = IS_NATIVE ? import("./native/shell").then((shell) => { shell.startNativeShell(); return shell; }) : undefined;

// The page on screen is the pre-rendered one (index.html). React replaces it on the first render, so
// render once React can draw the same page: when Firebase knows who's signed in (read from this
// device) and this address's page code is here. Until then the pre-rendered page stays visible.
const accountReady = platform.auth.ready.then(() => {
  if (!platform.auth.currentUser().isGuest) return platform.account?.load().catch(() => {});
});
const ready = Promise.all([accountReady, preloadPage(location.pathname).catch(() => {})]);
const waited = new Promise((resolve) => setTimeout(resolve, START_WAIT_MS));
void Promise.race([ready, waited]).then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App platform={platform} />
    </StrictMode>,
  );
  void native?.then((shell) => requestAnimationFrame(() => shell.hideSplash()));
});
