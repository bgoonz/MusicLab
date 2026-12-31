import type { SessionResult } from "@practice-lab/protocol";

/**
 * A routine in progress, kept on this device as it goes (D-3, pass 3), so a reload, a crash or the
 * phone closing the app picks up at the same drill with the same time. Only this device's own
 * storage: it's cleared when the session is saved or discarded, and too old a copy is ignored.
 */
export interface RoutineProgress {
  v: 1;
  routineId: string;
  /** The routine's drills when this was saved: a routine edited since starts again. */
  drillIds: string[];
  index: number;
  seconds: number[];
  results: Record<string, SessionResult>;
  skipped: string[];
  phase: "practice" | "recap";
  pickUp: string;
  /** The note as the page suggested it: the musician's own once it differs. */
  suggested?: string;
  startedAt: number;
  /** When practice last counted: the session ended then, however late it's saved. */
  practicedUntil?: number;
  savedAt: number;
  /** The session this becomes: saving it twice (a save still waiting offline) keeps one session. */
  sessionId?: string;
  /** A teacher's routine: the student chose to send this recap. */
  sendToTeacher?: boolean;
  /** The session is saved, with this end time, but its recap didn't reach the teacher. */
  unsentEndedAt?: number;
  /** The signed completion code, which can't be asked for again after a reload. */
  proof?: { code: string; seconds: number; scores: number };
  /** What the code's time counts from, asked for when the routine was opened. */
  proofToken?: string;
  /** When `proofToken` was asked for. */
  proofTokenAt?: number;
}

/** A session left longer than this starts fresh. */
export const PROGRESS_MAX_AGE_MS = 12 * 60 * 60 * 1000;

/** The Worker signs nothing for a start token older than 12 hours; an hour less leaves time to finish. */
const PROOF_TOKEN_MAX_AGE_MS = 11 * 60 * 60 * 1000;

/** The kept start token while a code can still be signed with it. */
export function proofTokenOf(
  kept: RoutineProgress,
  now = Date.now(),
): { token: string; at: number } | undefined {
  // Kept by an older version, without its time: it was asked for when the practice started.
  const at = kept.proofTokenAt ?? kept.startedAt;
  return kept.proofToken && now - at < PROOF_TOKEN_MAX_AGE_MS
    ? { token: kept.proofToken, at }
    : undefined;
}

const key = (ownerId: string, routineId: string) =>
  `practice-lab:routine-progress:${ownerId}:${routineId}`;

/** Keep the progress. False when the store refused it (full, or blocked in private mode); never throws. */
export function saveRoutineProgress(
  ownerId: string,
  progress: RoutineProgress,
  storage: Storage | undefined = globalThis.localStorage,
): boolean {
  try {
    storage!.setItem(
      key(ownerId, progress.routineId),
      JSON.stringify(progress),
    );
    return true;
  } catch {
    return false;
  }
}

/** The progress kept for this routine, or null (none, too old, another set of drills, unreadable). */
export function loadRoutineProgress(
  ownerId: string,
  routine: { id: string; drills: { id: string }[] },
  now = Date.now(),
  storage: Storage | undefined = globalThis.localStorage,
): RoutineProgress | null {
  let raw: string | null;
  try {
    raw = storage!.getItem(key(ownerId, routine.id));
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as Partial<RoutineProgress>;
    const drillIds = routine.drills.map((d) => d.id);
    if (
      saved.v !== 1 ||
      saved.routineId !== routine.id ||
      typeof saved.savedAt !== "number" ||
      now - saved.savedAt > PROGRESS_MAX_AGE_MS ||
      now < saved.savedAt - 60_000 ||
      !Array.isArray(saved.drillIds) ||
      saved.drillIds.join("\n") !== drillIds.join("\n") ||
      !Array.isArray(saved.seconds) ||
      saved.seconds.length !== drillIds.length ||
      !saved.seconds.every((s) => typeof s === "number" && s >= 0) ||
      typeof saved.index !== "number" ||
      saved.index < 0 ||
      saved.index >= drillIds.length
    )
      return null;
    // Nothing practiced yet: nothing to pick up.
    if (saved.phase !== "recap" && saved.seconds.every((s) => s < 1))
      return null;
    return {
      v: 1,
      routineId: routine.id,
      drillIds,
      index: Math.floor(saved.index),
      seconds: saved.seconds,
      results:
        saved.results && typeof saved.results === "object" ? saved.results : {},
      skipped: Array.isArray(saved.skipped)
        ? saved.skipped.filter((id) => drillIds.includes(id))
        : [],
      phase: saved.phase === "recap" ? "recap" : "practice",
      pickUp: typeof saved.pickUp === "string" ? saved.pickUp : "",
      startedAt:
        typeof saved.startedAt === "number" ? saved.startedAt : saved.savedAt,
      savedAt: saved.savedAt,
      ...(typeof saved.suggested === "string"
        ? { suggested: saved.suggested }
        : {}),
      ...(typeof saved.practicedUntil === "number"
        ? { practicedUntil: saved.practicedUntil }
        : {}),
      ...(typeof saved.sessionId === "string" && saved.sessionId
        ? { sessionId: saved.sessionId }
        : {}),
      ...(saved.sendToTeacher === true ? { sendToTeacher: true } : {}),
      ...(typeof saved.unsentEndedAt === "number"
        ? { unsentEndedAt: saved.unsentEndedAt }
        : {}),
      ...(typeof saved.proof?.code === "string" &&
      typeof saved.proof.seconds === "number" &&
      typeof saved.proof.scores === "number"
        ? { proof: saved.proof }
        : {}),
      ...(typeof saved.proofToken === "string"
        ? { proofToken: saved.proofToken }
        : {}),
      ...(typeof saved.proofTokenAt === "number"
        ? { proofTokenAt: saved.proofTokenAt }
        : {}),
    };
  } catch {
    return null;
  }
}

/** What was left halfway before signing in goes on in the account, unless this account left the routine halfway too. */
export function moveRoutineProgress(
  from: string,
  to: string,
  routineId: string,
  storage: Storage | undefined = globalThis.localStorage,
) {
  try {
    const left = storage!.getItem(key(from, routineId));
    if (left === null) return;
    if (storage!.getItem(key(to, routineId)) === null)
      storage!.setItem(key(to, routineId), left);
    storage!.removeItem(key(from, routineId));
  } catch {
    // Full or blocked: it stays where it is, and the move goes on.
  }
}

/** Forget the progress (saved, discarded, or Start over). */
export function clearRoutineProgress(
  ownerId: string,
  routineId: string,
  storage: Storage | undefined = globalThis.localStorage,
) {
  try {
    storage!.removeItem(key(ownerId, routineId));
  } catch {
    // Nothing to do: an unreadable store has nothing to pick up either.
  }
}
