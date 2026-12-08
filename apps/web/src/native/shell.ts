/**
 * What makes the iOS and Android app behave like a phone app rather than a website in a frame. main.tsx loads
 * this only in the app's build (IS_NATIVE), so none of it, or the Capacitor plugins, ships with the website.
 *
 * - The status bar's text follows the app's light or dark theme.
 * - Android's back button goes back a page, and leaves the app from the first page.
 * - Links to other sites, and to the website itself, open in an in-app browser sheet instead of
 *   replacing the app.
 * - The splash screen stays up until the first page has drawn.
 * - The tab bar gives a light tap of haptic feedback.
 */
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { SplashScreen } from "@capacitor/splash-screen";

export function startNativeShell(): void {
  document.documentElement.classList.add(
    "native-app",
    `native-${Capacitor.getPlatform()}`,
  );
  followTheme();
  openOtherSitesInBrowser();
  tabHaptics();
  if (Capacitor.getPlatform() === "android") backButton();
}

/** Called once React has drawn the first page. */
export function hideSplash(): void {
  void SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {});
}

function followTheme() {
  const root = document.documentElement;
  const apply = () => {
    const dark = root.dataset.theme === "dark";
    void SystemBars.setStyle({
      style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
    }).catch(() => {});
  };
  apply();
  new MutationObserver(apply).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
}

function backButton() {
  void App.addListener("backButton", ({ canGoBack }) => {
    // An open dialog or drawer closes first, the way Escape closes it on the website.
    const open = document.querySelector(
      "dialog[open], [aria-expanded='true'][aria-controls='main-menu']",
    );
    if (open) {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
      if (open instanceof HTMLDialogElement) open.close();
      return;
    }
    if (canGoBack && location.pathname !== "/") history.back();
    else void App.exitApp();
  });
}

/** True for a link that leaves the app: another site, or a full address back to the website. */
export function leavesApp(href: string, appOrigin: string): boolean {
  let url: URL;
  try {
    url = new URL(href, appOrigin);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  return url.origin !== appOrigin;
}

function openOtherSitesInBrowser() {
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    const anchor = (event.target as Element | null)?.closest?.("a[href]");
    if (!(anchor instanceof HTMLAnchorElement)) return;
    if (!leavesApp(anchor.href, location.origin)) return;
    event.preventDefault();
    void Browser.open({ url: anchor.href, presentationStyle: "popover" });
  });
}

function tabHaptics() {
  document.addEventListener(
    "click",
    (event) => {
      if (
        (event.target as Element | null)?.closest?.("[data-testid='tab-bar'] a")
      ) {
        void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
      }
    },
    { capture: true },
  );
}
