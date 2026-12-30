import { IS_NATIVE } from "../platform";

/**
 * Google comes back to /files/connect with a one-time code in the address. Like a sign-in link
 * (handoff-fragment.ts), it is taken into memory and out of the address before anything else runs, analytics
 * included. ConnectPage.tsx hands it to the Worker.
 */
export const CONNECT_PATH = "/files/connect";

export interface DriveReturn {
  state: string;
  /** Null when the musician pressed Cancel at Google. */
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

/** Which connecting has a tab of its own: that tab closes when it is done, and the page that opened it goes on. */
const ASIDE = "practice-lab:files-connect-tab";

export function noteAside(allowUrl: string) {
  try {
    const state = new URL(allowUrl).searchParams.get("state");
    if (state) localStorage.setItem(ASIDE, state);
  } catch {
    // Storage blocked: the tab goes on to My files instead.
  }
}

/** Whether this answer came to such a tab. True once. */
export function takeAside(state: string): boolean {
  try {
    if (localStorage.getItem(ASIDE) !== state) return false;
    localStorage.removeItem(ASIDE);
    return true;
  } catch {
    return false;
  }
}

let taken: DriveReturn | null = null;

/** What the page opened with, once. */
export function claimDriveReturn(): DriveReturn | null {
  const mine = taken;
  taken = null;
  return mine;
}

if (!IS_NATIVE && typeof window !== "undefined") taken = takeDriveReturn();
