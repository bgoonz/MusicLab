import {
  CREDITS_SHORT_CODE,
  NO_CREDITS_CODE,
  type GenerateRequest,
} from "@practice-lab/protocol";
import type { DeliveryStep } from "../../workshop/delivery";

/**
 * A paid build that stopped for credits (Bryan, 10 December: "if you run out of credits mid tool
 * creation you should be able to add credits and continue"). Kept on this device so it survives
 * Stripe Checkout's redirect and a reload: the Workshop page it was on offers Continue, which
 * carries on from the Worker's saved draft (`resume`) or, when that's gone, sends the same request
 * again. What the musician typed is never lost.
 */
export interface PausedBuild {
  /** The request as it was sent (without model or effort, which come from the current settings). */
  request: GenerateRequest;
  label: string;
  attempt: number;
  basedOn?: string;
  review: boolean;
  /** For the delivery report (workshop/delivery.ts). */
  step?: DeliveryStep;
  /** The Workshop page it stopped on (where Checkout returns). */
  path: string;
  /** The stopped run, when its draft can be carried on from (`credits_short`). */
  resumeRunId?: string;
  /** Why it stopped: ran short partway, or couldn't start. */
  code: typeof CREDITS_SHORT_CODE | typeof NO_CREDITS_CODE;
  pausedAt: number;
}

/** The Worker keeps a run's result for a day (RUN_RESULT_KEEP_MS); a paused build is offered as long. */
export const PAUSED_KEEP_MS = 24 * 60 * 60_000;

const key = (owner: string) => `practice-lab:paused-build:${owner}`;

export function isCreditsStop(code: string | undefined) {
  return code === CREDITS_SHORT_CODE || code === NO_CREDITS_CODE;
}

export function savePausedBuild(owner: string, paused: PausedBuild) {
  try {
    localStorage.setItem(key(owner), JSON.stringify(paused));
  } catch {
    // Pictures can fill the quota: keep the words, which matter most.
    try {
      const { images: _images, ...request } = paused.request as {
        images?: string[];
      } & GenerateRequest;
      localStorage.setItem(
        key(owner),
        JSON.stringify({ ...paused, request: request as GenerateRequest }),
      );
    } catch {
      // Storage unavailable: the bar still offers Continue until the page is left.
    }
  }
}

/** The paused build for this page, if one is kept and recent enough. */
export function loadPausedBuild(
  owner: string,
  path: string,
  now = Date.now(),
): PausedBuild | null {
  try {
    const raw = localStorage.getItem(key(owner));
    if (!raw) return null;
    const paused = JSON.parse(raw) as PausedBuild;
    if (
      !paused?.request ||
      typeof paused.path !== "string" ||
      now - paused.pausedAt > PAUSED_KEEP_MS
    ) {
      clearPausedBuild(owner);
      return null;
    }
    return paused.path === path ? paused : null;
  } catch {
    return null;
  }
}

export function clearPausedBuild(owner: string) {
  try {
    localStorage.removeItem(key(owner));
  } catch {
    // Nothing to clear.
  }
}

const runningKey = (owner: string) => `practice-lab:running-build:${owner}`;

/**
 * The request of the Worker build that's running, kept until it ends, so a build whose page was
 * reloaded mid-way (and then turned out to have run short of credits) can still be paused rather
 * than lost. One at a time: the Workshop runs one build.
 */
export function rememberRunningBuild(owner: string, build: PausedBuild) {
  try {
    localStorage.setItem(runningKey(owner), JSON.stringify(build));
  } catch {
    // Too big or unavailable: a reload mid-way then can't offer Continue, as before.
  }
}

/** The remembered request of run `runId`, if it is the one kept. */
export function runningBuild(owner: string, runId: string): PausedBuild | null {
  try {
    const build = JSON.parse(
      localStorage.getItem(runningKey(owner)) ?? "null",
    ) as PausedBuild | null;
    return build?.resumeRunId === runId ? build : null;
  } catch {
    return null;
  }
}

export function forgetRunningBuild(owner: string) {
  try {
    localStorage.removeItem(runningKey(owner));
  } catch {
    // Nothing to forget.
  }
}
