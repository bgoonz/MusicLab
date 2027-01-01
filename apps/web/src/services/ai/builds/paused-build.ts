import {
  CREDITS_SHORT_CODE,
  NO_CREDITS_CODE,
  type GenerateRequest,
} from "@practice-lab/protocol";
import type { LessonLink } from "../../lessons/lesson-link";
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
  /** The step of a lesson's plan a new tool is for. */
  lessonLink?: LessonLink;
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
  /** While a Continue runs: what it carries on, so it can be offered again if it fails. */
  carriedFrom?: Pick<PausedBuild, "resumeRunId" | "code" | "pausedAt">;
}

/** The Worker keeps a run's result for a day (RUN_RESULT_KEEP_MS); a paused build is offered as long. */
export const PAUSED_KEEP_MS = 24 * 60 * 60_000;

const key = (owner: string) => `practice-lab:paused-build:${owner}`;

export function isCreditsStop(code: string | undefined) {
  return code === CREDITS_SHORT_CODE || code === NO_CREDITS_CODE;
}

/** How many pages' builds are kept: the oldest makes room. */
const PAUSED_KEPT = 5;

/** Every build kept under `slot`, newest first; old and unreadable ones are left out. */
function read(slot: string, now = Date.now()): PausedBuild[] {
  try {
    const raw = localStorage.getItem(slot);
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
function write(slot: string, builds: PausedBuild[]): boolean {
  try {
    if (builds.length) localStorage.setItem(slot, JSON.stringify(builds));
    else localStorage.removeItem(slot);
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

/** Keep `first` in front of `others`, as far as this device has room. */
function keep(slot: string, first: PausedBuild, others: PausedBuild[]) {
  const builds = [first, ...others].slice(0, PAUSED_KEPT);
  if (write(slot, builds)) return;
  // Pictures can fill the quota: they go first, the oldest build's before the others', and the words stay.
  for (let i = builds.length - 1; i >= 0; i--) {
    builds[i] = withoutPictures(builds[i]!);
    if (write(slot, builds)) return;
  }
  // Still no room: the oldest builds go. With no storage at all, Continue is offered until the page is left.
  while (builds.length > 1) {
    builds.pop();
    if (write(slot, builds)) return;
  }
}

/**
 * Keep the build for the page it stopped on, beside the ones other pages wait to carry on with. Another
 * one of this page stays behind it when it has a draft of its own, which was paid for.
 */
export function savePausedBuild(owner: string, paused: PausedBuild) {
  keep(
    key(owner),
    paused,
    read(key(owner)).filter(
      (build) =>
        build.path !== paused.path ||
        (build.resumeRunId !== undefined &&
          build.resumeRunId !== paused.resumeRunId),
    ),
  );
}

/** The newest paused build for this page, if one is kept and recent enough. */
export function loadPausedBuild(
  owner: string,
  path: string,
  now = Date.now(),
): PausedBuild | null {
  return read(key(owner), now).find((build) => build.path === path) ?? null;
}

/** Forget what this page waits to carry on with, as far as it stopped by `until`; other pages keep theirs. */
export function clearPausedBuild(
  owner: string,
  path: string,
  until = Infinity,
) {
  write(
    key(owner),
    read(key(owner)).filter(
      (build) => build.path !== path || build.pausedAt > until,
    ),
  );
}

/** Forget this one only: it runs again, or isn't wanted. */
export function forgetPausedBuild(owner: string, paused: PausedBuild) {
  write(
    key(owner),
    read(key(owner)).filter(
      (build) =>
        build.path !== paused.path ||
        build.resumeRunId !== paused.resumeRunId ||
        build.pausedAt !== paused.pausedAt,
    ),
  );
}

const runningKey = (owner: string) => `practice-lab:running-build:${owner}`;

/**
 * The request of a Worker build that's running, kept until it ends, so a build whose page was
 * reloaded mid-way (and then turned out to have run short of credits) can still be paused rather
 * than lost. Each run its own: another can be started while one left running goes on.
 */
export function rememberRunningBuild(owner: string, build: PausedBuild) {
  keep(
    runningKey(owner),
    build,
    read(runningKey(owner)).filter(
      (other) => other.resumeRunId !== build.resumeRunId,
    ),
  );
}

/** The remembered request of run `runId`, if it is kept. */
export function runningBuild(owner: string, runId: string): PausedBuild | null {
  return (
    read(runningKey(owner)).find((build) => build.resumeRunId === runId) ?? null
  );
}

export function forgetRunningBuild(owner: string, runId: string) {
  write(
    runningKey(owner),
    read(runningKey(owner)).filter((build) => build.resumeRunId !== runId),
  );
}

/**
 * Run `runId` failed with its page closed: keep what can still be carried on, which is its own draft when it
 * ran short of credits, and the build it continued when it failed for another reason. Null when there is none.
 */
export function pauseFailedRun(
  owner: string,
  runId: string,
  failure: { code?: string; resumable?: boolean },
): PausedBuild | null {
  const kept = runningBuild(owner, runId);
  if (!kept) return null;
  const { carriedFrom, resumeRunId, ...request } = kept;
  const now = Date.now();
  let paused: PausedBuild;
  if (failure.code === CREDITS_SHORT_CODE)
    paused = {
      ...request,
      // With no draft to carry on from, it starts again.
      ...(failure.resumable !== false ? { resumeRunId } : {}),
      pausedAt: now,
    };
  else if (
    carriedFrom &&
    failure.code !== "cancelled" &&
    now - carriedFrom.pausedAt <= PAUSED_KEEP_MS
  )
    paused = { ...request, ...carriedFrom };
  else return null;
  savePausedBuild(owner, paused);
  return paused;
}
