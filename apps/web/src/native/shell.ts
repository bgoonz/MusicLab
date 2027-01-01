/**
 * What makes the iOS and Android app behave like a phone app rather than a website in a frame. main.tsx loads
 * this only in the app's build (IS_NATIVE), so none of it, or the Capacitor plugins, ships with the website.
 *
 * - The status bar's text follows the app's light or dark theme.
 * - Android's back button goes back a page, and leaves the app from the first page.
 * - Links to other sites, and to the website itself, open in an in-app browser sheet instead of
 *   replacing the app. YouTube, TikTok and Instagram links go to those apps (video-link.ts).
 * - The splash screen stays up until the first page has drawn.
 * - Taps you can feel (haptics.ts, services/sound/haptics.ts): the tab bar, switches, a routine step done, a
 *   destructive action confirmed, and an action that failed. Nothing else.
 * - The screen stays on while a tool sounds or listens, natively (screen-awake.ts).
 * - On iOS a call, Siri or an alarm stops the running tool and says why; headphones going away leave the
 *   sound playing on the speaker (audio-session.ts, services/sound/phone-sound.ts).
 * - On iOS a tool's sound plays on with the screen locked or another app in front, and the lock screen names
 *   the tool with a Pause that stops it (M12: Info.plist's audio background mode, sandbox/controller.ts,
 *   the SDK's lock-screen.ts). A tool that listens while it plays stops when the app leaves the screen.
 * - The keyboard matches the theme, has no form bar above it (the Keyboard plugin hides it by default)
 *   and shrinks the web view rather than sliding the page under the status bar; the tab bar steps aside
 *   while it is up, as in other iOS apps.
 * - A link to the website (a universal link, once the app has the Associated Domains entitlement)
 *   opens that page in the app. The path goes to React Router; the web view never loads the URL. A
 *   reload of the page doesn't follow the link that opened the app a second time.
 * - On iOS a long press on the app's icon offers Metronome, Tuner and the last tool opened
 *   (shortcuts.ts). A shortcut arrives as a link to the website, by the same path as the one above.
 */
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Keyboard, KeyboardStyle } from "@capacitor/keyboard";
import { SplashScreen } from "@capacitor/splash-screen";
import { isVideoSite } from "@practice-lab/protocol";
import { leavePage } from "../app/frame/leave-warning";
import { currentCover } from "../app/interaction/dialogs/cover";
import { OPEN_POPOVER } from "../app/interaction/dialogs/Popover";
import { openVideoLink } from "./video-link";
import { feelFailedActions, nativeHaptics } from "./haptics";
import { listenForPhoneSound, nativeAudioSession } from "./audio-session";
import { nativeScreenAwake } from "./screen-awake";
import { nativeLastTool } from "./shortcuts";
import { setNativeAudioSession } from "../services/sound/audio-session";
import { feel, setNativeHaptics } from "../services/sound/haptics";
import { reportPhoneSound, setLockScreenSound } from "../services/sound/phone-sound";
import { setOpenedListener } from "../services/tools/recent";
import { setNativeScreenAwake } from "../sandbox/tool-view/wake-lock";
import { withHandoff } from "../services/sign-in/sign-in-handoff";

export interface NativeShellOptions {
  /** The signed-in account's ID token, or null when signed out: links to the website then sign in. */
  idToken?: () => Promise<string | null>;
}

export function startNativeShell(options: NativeShellOptions = {}): void {
  document.documentElement.classList.add(
    "native-app",
    `native-${Capacitor.getPlatform()}`,
  );
  followTheme();
  followKeyboard();
  if (Capacitor.getPlatform() === "ios") {
    // The AVAudioSession follows the page's open microphones (services/sound/audio-session.ts).
    setNativeAudioSession(nativeAudioSession());
    // A call, Siri or an alarm stops the running tool; headphones going away leave it playing (M7).
    listenForPhoneSound(reportPhoneSound);
    // A tool's sound plays on with the screen locked, named on the lock screen, whose Pause stops it (M12).
    setLockScreenSound(true);
    // The home-screen shortcut to the last tool opened (M13); Metronome and Tuner are in Info.plist.
    setOpenedListener(nativeLastTool());
  }
  if (
    Capacitor.getPlatform() === "ios" ||
    Capacitor.isPluginAvailable("ScreenAwake")
  )
    setNativeScreenAwake(nativeScreenAwake());
  openOtherSitesInBrowser(options.idToken);
  setNativeHaptics(nativeHaptics());
  tabHaptics();
  feelFailedActions(feel);
  openSiteLinksInApp();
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
    // Android uses the system keyboard theme and rejects setStyle.
    if (Capacitor.getPlatform() === "ios")
      void Keyboard.setStyle({
        style: dark ? KeyboardStyle.Dark : KeyboardStyle.Light,
      }).catch(() => {});
  };
  apply();
  new MutationObserver(apply).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
}

/** The class `html.keyboard-open` while the on-screen keyboard is up (global.css hides the tab bar). */
export const KEYBOARD_OPEN = "keyboard-open";

/**
 * Whether the keyboard takes space at the bottom of the web view. An iPad's floating keyboard, or a hardware
 * keyboard with only its shortcut bar showing, reports 0 (Capacitor's Keyboard plugin treats a bar under a
 * fifth of the screen as no keyboard): the web view keeps its size, so the tab bar stays (phone app M15).
 */
export function keyboardTakesSpace(keyboardHeight: unknown): boolean {
  return typeof keyboardHeight !== "number" || keyboardHeight > 0;
}

/** Where followKeyboard listens; the app's own plugins and window by default, fakes in tests. */
export interface KeyboardSignals {
  onKeyboard(
    event: "keyboardWillShow" | "keyboardWillHide" | "keyboardDidHide",
    listener: (info: { keyboardHeight?: unknown }) => void,
  ): void;
  /** The app came back to the front. */
  onResume(listener: () => void): void;
  /** The phone turned (portrait to landscape or back). */
  onRotate(listener: () => void): void;
}

const appSignals: KeyboardSignals = {
  onKeyboard: (event, listener) =>
    // One event name at a time: the plugin's overloads don't take the union.
    void Keyboard.addListener(event as "keyboardWillShow", listener).catch(
      () => {},
    ),
  onResume: (listener) =>
    void App.addListener("resume", listener).catch(() => {}),
  onRotate: (listener) => {
    if (typeof screen !== "undefined" && screen.orientation)
      screen.orientation.addEventListener("change", listener);
    else window.addEventListener("orientationchange", listener);
  },
};

/**
 * `keyboard-open` while the keyboard is up. It used to clear only on keyboardWillHide, which iOS doesn't
 * always send (a show that cancels a pending hide, a keyboard raised by a Community tool's script, the app
 * sent to the background with the keyboard up), and then the tab bar stayed hidden until a restart
 * (pass 3, C1). Now it also clears on keyboardDidHide, when the app comes back to the front and when
 * the phone turns; a keyboard still up after turning sends keyboardWillShow again and sets it back.
 */
export function followKeyboard(
  root: Pick<HTMLElement, "classList"> = document.documentElement,
  signals: KeyboardSignals = appSignals,
) {
  const clear = () => root.classList.remove(KEYBOARD_OPEN);
  signals.onKeyboard("keyboardWillShow", ({ keyboardHeight }) =>
    root.classList.toggle(KEYBOARD_OPEN, keyboardTakesSpace(keyboardHeight)),
  );
  signals.onKeyboard("keyboardWillHide", clear);
  signals.onKeyboard("keyboardDidHide", clear);
  signals.onResume(clear);
  signals.onRotate(clear);
}

/**
 * Closes what lies over the page (a dialog, a menu, page help, a tool's settings, a tool or video in full page, the
 * drawer), the way Escape closes it on the website; false when there is nothing. A dialog hears "cancel", as it does from a real
 * Escape (a made-up key press sends none), so the code that opened it knows it closed (app/interaction/dialogs/Modal.tsx).
 */
export function closeForBack(
  page: Pick<Document, "querySelector" | "querySelectorAll" | "dispatchEvent">,
  cover: Pick<HTMLElement, "dispatchEvent"> | null = currentCover(),
): boolean {
  const escape = (at: Pick<EventTarget, "dispatchEvent">) => {
    at.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      }),
    );
    return true;
  };
  // The last one: a question asked over a dialog comes after it in the page.
  const dialog = [
    ...page.querySelectorAll<HTMLDialogElement>("dialog[open]"),
  ].at(-1);
  // A video in full page inside the dialog goes first. The dialog itself is a cover too (Modal.tsx).
  const held = cover !== null && cover !== dialog;
  if (dialog && !(held && dialog.contains(cover as HTMLElement))) {
    if (dialog.dispatchEvent(new Event("cancel", { cancelable: true })))
      dialog.close();
    return true;
  }
  // Sent from inside it: some menus listen there, the others on the page, which hears it too.
  const popover = page.querySelector<HTMLElement>(OPEN_POPOVER);
  if (popover)
    return escape(popover.querySelector("[aria-expanded]") ?? popover);
  const help = page.querySelector("[data-help-panel]");
  if (help) return escape(help);
  // The tool's settings on a phone lie in its own frame, which hears no Escape from here: their button closes them.
  // A press, not a key: the focus stays off the button, so the next Space is the tool's (sandbox/ToolFrame.tsx).
  const panel = page.querySelector("[data-tool-panel-open]");
  if (panel) {
    panel.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }),
    );
    return true;
  }
  if (
    cover ||
    page.querySelector("[aria-expanded='true'][aria-controls='main-menu']")
  )
    return escape(page);
  return false;
}

function backButton() {
  void App.addListener("backButton", ({ canGoBack }) => {
    if (closeForBack(document)) return;
    leavePage(() => {
      if (canGoBack && location.pathname !== "/") history.back();
      else void App.exitApp();
    });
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

/**
 * The address to open for a link that leaves the app. A link to the website, while someone is signed
 * in, gets a one-time sign-in code in its fragment so the sheet opens signed in to the same account
 * (docs/plans/phone-apps/app-to-web-sign-in.md). Any failure opens the plain link. Other sites never get one.
 */
export async function urlToOpen(
  href: string,
  idToken: (() => Promise<string | null>) | undefined,
  addCode: typeof withHandoff = withHandoff,
): Promise<string> {
  if (!idToken || !appPathFor(href)) return href;
  return addCode(href, idToken);
}

function openOtherSitesInBrowser(idToken?: () => Promise<string | null>) {
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    const anchor = (event.target as Element | null)?.closest?.("a[href]");
    if (!(anchor instanceof HTMLAnchorElement)) return;
    if (!leavesApp(anchor.href, location.origin)) return;
    event.preventDefault();
    const href = anchor.href;
    if (isVideoSite(href)) void openVideoLink(href);
    else
      void urlToOpen(href, idToken).then((url) =>
        Browser.open({ url, presentationStyle: "popover" }),
      );
  });
}

function tabHaptics() {
  document.addEventListener(
    "click",
    (event) => {
      if (
        (event.target as Element | null)?.closest?.("[data-testid='tab-bar'] a")
      ) {
        feel("tab");
      }
    },
    { capture: true },
  );
}

/** The website's own address: universal links come from there (apple-app-site-association). */
const SITE_HOSTS = ["practicelabmusic.com", "www.practicelabmusic.com"];

/**
 * The in-app path for a link that opened the app, or null when it isn't one of the website's pages.
 * Only https links to the website count; the path, query and hash carry over.
 */
export function appPathFor(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !SITE_HOSTS.includes(url.hostname))
    return null;
  return `${url.pathname}${url.search}${url.hash}` || "/";
}

/** sessionStorage: the last link the app opened a page for. It survives a reload of the page, not a relaunch. */
export const LAST_LINK_KEY = "practice-lab:last-link";

type LinkStorage = Pick<Storage, "getItem" | "setItem">;

/**
 * The launch link to follow at start, or null. Capacitor keeps the link that opened the app (a universal
 * link or a home-screen shortcut) as the launch URL for as long as the app runs, so after a reload of the
 * page (the update banner's Reload, the version gate) getLaunchUrl() gives it again. A link already
 * followed in this run of the app is not followed again: the musician stays on the page they were on.
 */
export function launchLinkToFollow(
  url: string | undefined,
  storage: LinkStorage | null,
): string | null {
  if (!url) return null;
  try {
    if (storage?.getItem(LAST_LINK_KEY) === url) return null;
  } catch {
    // No storage: follow it, as before.
  }
  return url;
}

/** Notes a link the app has followed (at start or from appUrlOpen). */
export function rememberLinkFollowed(url: string, storage: LinkStorage | null) {
  try {
    storage?.setItem(LAST_LINK_KEY, url);
  } catch {
    // No storage: a reload may follow the launch link again.
  }
}

function sessionStore(): LinkStorage | null {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
}

function openSiteLinksInApp() {
  const go = (href: string | undefined) => {
    const path = href ? appPathFor(href) : null;
    if (!href || !path) return;
    rememberLinkFollowed(href, sessionStore());
    if (path === `${location.pathname}${location.search}${location.hash}`)
      return;
    // BrowserRouter follows popstate, so this is a client-side navigation, never a page load.
    leavePage(() => {
      history.pushState(null, "", path);
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
  };
  void App.getLaunchUrl()
    .then((launch) =>
      go(launchLinkToFollow(launch?.url, sessionStore()) ?? undefined),
    )
    .catch(() => {});
  // A new link while the app runs always opens its page, the same one again included.
  void App.addListener("appUrlOpen", ({ url }) => go(url));
}
