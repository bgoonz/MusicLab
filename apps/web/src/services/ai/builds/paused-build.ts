import {
  CREDITS_SHORT_CODE,
  NO_CREDITS_CODE,
  type GenerateRequest,
} from "@practice-lab/protocol";
import type { DeliveryStep } from "../../../workshop/build/delivery";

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
  /** For the delivery report (workshop/build/delivery.ts). */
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

/** How many pages' builds are kept: the oldest makes room. */
const PAUSED_KEPT = 5;

/** Every paused build kept for this account, newest first; old and unreadable ones are left out. */
function read(owner: string, now: number): PausedBuild[] {
  try {
    const raw = localStorage.getItem(key(owner));
    if (!raw) return [];
    // Before 30 December 2026 only one was kept, not a list.
    const parsed = JSON.parse(raw) as PausedBuild | PausedBuild[];
    return [parsed]
      .flat()
      .filter(
        (build) =>
          build?.request &&
          typeof build.path === "string" &&
          now - build.pausedAt <= PAUSED_KEEP_MS,
      );
  } catch {
    return [];
  }
}

/** False when this device has no room for them (or no storage at all). */
function write(owner: string, builds: PausedBuild[]): boolean {
  try {
    if (builds.length) localStorage.setItem(key(owner), JSON.stringify(builds));
    else localStorage.removeItem(key(owner));
    return true;
  } catch {
    return false;
  }
}

function withoutPictures(build: PausedBuild): PausedBuild {
  const { images: _images, ...request } = build.request as {
    images?: string[];
  } & GenerateRequest;
  return { ...build, request: request as GenerateRequest };
}

/** Keep the build for the page it stopped on, beside the ones other pages wait to carry on with. */
export function savePausedBuild(owner: string, paused: PausedBuild) {
  const builds = [
    paused,
    ...read(owner, Date.now()).filter((build) => build.path !== paused.path),
  ].slice(0, PAUSED_KEPT);
  if (write(owner, builds)) return;
  // Pictures can fill the quota: they go first, the oldest build's before the others', and the words stay.
  for (let i = builds.length - 1; i >= 0; i--) {
    builds[i] = withoutPictures(builds[i]!);
    if (write(owner, builds)) return;
  }
  // Still no room: the oldest builds go. With no storage at all, Continue is offered until the page is left.
  while (builds.length > 1) {
    builds.pop();
    if (write(owner, builds)) return;
  }
}

/** The paused build for this page, if one is kept and recent enough. */
export function loadPausedBuild(
  owner: string,
  path: string,
  now = Date.now(),
): PausedBuild | null {
  return read(owner, now).find((build) => build.path === path) ?? null;
}

/** Forget the build this page waits to carry on with; other pages keep theirs. */
export function clearPausedBuild(owner: string, path: string) {
  write(
    owner,
    read(owner, Date.now()).filter((build) => build.path !== path),
  );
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
