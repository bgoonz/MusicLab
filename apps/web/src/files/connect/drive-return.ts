import { IS_NATIVE } from "../../platform";
import { isService, type ServiceId } from "./cloud-name";

/**
 * Google or Dropbox comes back to /files/connect with a one-time code in the address. Like a sign-in link
 * (handoff-fragment.ts), it is taken into memory and out of the address before anything else runs, analytics
 * included. ConnectPage.tsx hands it to the Worker.
 *
 * The iPhone app connects through the same page, in the system's sign-in window. The Worker marks its state then
 * ("ios."), and the page hands the answer on to the app. Always to the one address below, never to one read from this
 * page's address: the system gives it to the app that opened the window and no other, and the code works only with the
 * account and platform that started it.
 */
export const CONNECT_PATH = "/files/connect";
/** CloudSyncPlugin.swift waits for this scheme. No app registers it, so outside that window it opens nothing. */
export const APP_RETURN = "com.practicelabmusic.app://files/connect";

export interface DriveReturn {
  state: string;
  /** Null when the musician pressed Cancel at the service. */
  code: string | null;
}

export function takeDriveReturn(
  where: Pick<Location, "pathname" | "search"> = location,
  past: Pick<History, "replaceState" | "state"> = history,
): DriveReturn | null {
  if (where.pathname.replace(/\/$/, "") !== CONNECT_PATH || !where.search)
    return null;
  const params = new URLSearchParams(where.search);
  past.replaceState(past.state, "", CONNECT_PATH);
  const state = params.get("state");
  return state ? { state, code: params.get("code") } : null;
}

/** Where an answer meant for the app goes; null when it is this page's own. */
export function appAddress({ state, code }: DriveReturn): string | null {
  if (!/^(ios|android)\.[\w-]+$/.test(state)) return null;
  const answer = new URLSearchParams({ state, ...(code ? { code } : {}) });
  return `${APP_RETURN}?${answer}`;
}

/**
 * Leaves for the app once this page has loaded. Sooner, Chromium stops loading it halfway, and where nothing takes the
 * address (outside the sign-in window) the page with its link would be missing.
 */
export function leaveForApp(
  address: string,
  page: Pick<Document, "readyState"> = document,
  view: Pick<Window, "addEventListener"> = window,
  go: (address: string) => void = (to) => location.replace(to),
) {
  if (page.readyState === "complete") go(address);
  else view.addEventListener("load", () => go(address), { once: true });
}

/**
 * Which connecting has a tab of its own, and to which service: that tab closes when it is done, and the page that opened
 * it goes on.
 */
const ASIDE = "practice-lab:files-connect-tab";

export function noteAside(allowUrl: string, service: ServiceId) {
  try {
    const state = new URL(allowUrl).searchParams.get("state");
    if (state) localStorage.setItem(ASIDE, `${service} ${state}`);
  } catch {
    // Storage blocked: the tab goes on to My files instead.
  }
}

/** The service this answer came from, when it came to such a tab. Once; null for any other. */
export function takeAside(state: string): ServiceId | null {
  try {
    const [service, noted] = (localStorage.getItem(ASIDE) ?? "").split(" ");
    if (noted !== state || !isService(service)) return null;
    localStorage.removeItem(ASIDE);
    return service;
  } catch {
    return null;
  }
}

let taken: DriveReturn | null = null;
let forApp: string | null = null;

/** What the page opened with, once. */
export function claimDriveReturn(): DriveReturn | null {
  const mine = taken;
  taken = null;
  return mine;
}

/** The app's address, when this page only passes an answer on to it. */
export const returnToApp = (): string | null => forApp;

if (!IS_NATIVE && typeof window !== "undefined") {
  taken = takeDriveReturn();
  forApp = taken && appAddress(taken);
  if (forApp) {
    taken = null;
    leaveForApp(forApp);
  }
}
