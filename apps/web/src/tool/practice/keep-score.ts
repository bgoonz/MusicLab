import type { SessionResult } from "@practice-lab/protocol";
import type { Services } from "../../app/services";
import { moveDeviceProgress } from "../../services/account/move";
import { setupKey } from "../../services/tools/setups";

/**
 * "Sign in to keep your score" on the public tool pages (/practice/:slug and /community/:id), Bryan's
 * decision of 7 December 2026: a signed-out visitor who finishes a scored run is asked to sign in,
 * instead of the score being kept on the device without a word. The tool still saves to this browser
 * while they play (it needs that to work); signing in from the prompt moves that one entry into the
 * account, and anything else waits for the Library's "move to your account" offer.
 */

/** sessionStorage: "Not now" was pressed, so this visit asks no more. */
export const KEEP_SCORE_DISMISSED = "practice-lab:keep-score:dismissed";
/** sessionStorage: the progress key to move into the account once the sign-in finishes. */
export const KEEP_SCORE_PENDING = "practice-lab:keep-score:pending";
/** How long the tool must be quiet (no new result, no new sound) after a score before asking. */
export const KEEP_SCORE_QUIET_MS = 2_000;

/** Tools that count what was looked up or printed: they report it, but nothing in it is a score. */
const NOT_SCORED = new Set(["theory-calculator", "staff-paper"]);

/**
 * A result with something to keep: answers, reps or a measurement (a summary line alone isn't a score).
 * `progressKey` is where the tool saves: a built-in tool's own name.
 */
export function isScoredResult(
  result: SessionResult,
  progressKey: string | null = null,
): boolean {
  if (progressKey && NOT_SCORED.has(progressKey)) return false;
  return Boolean(
    result.attempts ||
    result.reps ||
    Object.keys(result.measurements ?? {}).length,
  );
}

/** Session storage that never throws (private windows and blocked storage just forget). */
export const session = {
  get(key: string): string | null {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      sessionStorage.setItem(key, value);
    } catch {
      /* forgotten */
    }
  },
  remove(key: string) {
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* forgotten */
    }
  },
};

/**
 * The score was made in a saved setup, which is kept per person too: after signing in from the prompt, that one
 * setup moves into the account with its state, before the page looks it up. A failure leaves it to be tried again.
 */
export async function bringPendingSetup(
  {
    user,
    device,
    setups,
    progress,
  }: Pick<Services, "user" | "device" | "setups" | "progress">,
  id: string,
): Promise<void> {
  const key = setupKey(id);
  if (user.isGuest || session.get(KEEP_SCORE_PENDING) !== key) return;
  await moveDeviceProgress(device.progress, progress, [key]);
  const mine = await device.setups.get(id);
  if (mine) {
    if (!(await setups.get(id))) await setups.save(mine);
    await device.setups.remove(id);
  }
  session.remove(KEEP_SCORE_PENDING);
}
