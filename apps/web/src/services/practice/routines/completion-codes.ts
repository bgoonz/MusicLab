import { intlLocale } from "../../../i18n";
import type { DrillOutcome } from "./routines";
import { workerFetch } from "../../worker-request";

/**
 * Completion codes (decision 8): a signed time report for a teacher—a student's reported time with
 * a shared routine open, capped at the real elapsed time between start and finish. The Worker signs
 * a start token when play begins and a code at the end. Recaps may carry the code; the teacher's page
 * checks the signature. This is not proof the student practiced or how they played. Everything here
 * quietly returns null when the Worker isn't set up.
 *
 * A code can also carry each drill's score as its tool reported it (lab.result): right answers,
 * attempts and reps. The tool reports them on the student's device; the Worker signs them so they
 * can't be edited afterwards. They aren't proof of how anyone played.
 */

/** One drill's score as its tool reported it. */
export interface DrillScore {
  title: string;
  correct?: number;
  attempts?: number;
  reps?: number;
}

/** The Worker reads at most this many drills' scores; titles are cut to 60 characters, numbers to 0–10,000. */
export const MAX_SCORES = 12;
const SCORE_TITLE = 60;
const SCORE_MAX = 10_000;

export interface VerifiedCode {
  valid: boolean;
  shareId?: string;
  uid?: string;
  title?: string;
  seconds?: number;
  at?: number;
  /** Each drill's reported score, in codes made since scores were added. */
  results?: DrillScore[];
}

async function post<T>(
  api: string,
  path: string,
  idToken: string | null,
  body: unknown,
): Promise<T | null> {
  if (!api || !idToken) return null;
  try {
    const response = await workerFetch(path, {
      api,
      idToken,
      body,
      appCheck: true,
      // The Worker only signs or checks a code, and keeps nothing.
      retry: "read",
    });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function startPractice(
  api: string,
  idToken: string | null,
  shareId: string,
): Promise<string | null> {
  return (
    (
      await post<{ token?: string }>(api, "/free/practice/start", idToken, {
        shareId,
      })
    )?.token ?? null
  );
}

const count = (value: number | undefined) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(SCORE_MAX, Math.max(0, Math.floor(value)))
    : undefined;

/** The scores to sign: each drill whose tool reported right answers, attempts or reps (at most 12). */
export function scoresFrom(
  outcomes: readonly Pick<DrillOutcome, "title" | "result">[],
): DrillScore[] {
  const scores: DrillScore[] = [];
  for (const outcome of outcomes) {
    const correct = count(outcome.result?.correct);
    const attempts = count(outcome.result?.attempts);
    const reps = count(outcome.result?.reps);
    const title = outcome.title.trim().slice(0, SCORE_TITLE);
    // All zero is nothing done (an only pass that was undone), not a score.
    if (!title || !(correct || attempts || reps)) continue;
    scores.push({
      title,
      ...(correct !== undefined ? { correct } : {}),
      ...(attempts !== undefined ? { attempts } : {}),
      ...(reps !== undefined ? { reps } : {}),
    });
    if (scores.length === MAX_SCORES) break;
  }
  return scores;
}

export async function finishPractice(
  api: string,
  idToken: string | null,
  token: string,
  seconds: number,
  title: string,
  results: DrillScore[] = [],
): Promise<{ code: string; seconds: number } | null> {
  const result = await post<{ code?: string; seconds?: number }>(
    api,
    "/free/practice/finish",
    idToken,
    { token, seconds, title, ...(results.length ? { results } : {}) },
  );
  return result?.code
    ? { code: result.code, seconds: result.seconds ?? 0 }
    : null;
}

export async function verifyCode(
  api: string,
  idToken: string | null,
  code: string,
): Promise<VerifiedCode | null> {
  return post<VerifiedCode>(api, "/free/practice/verify", idToken, {
    code: code.trim(),
  });
}

/** One plain line for a drill's score: "Interval Reader: 18 of 20 right", "Gap Click Ramp: 6 reps". */
export function describeScore(score: DrillScore): string {
  const parts: string[] = [];
  if (score.correct !== undefined && score.attempts !== undefined)
    parts.push(`${score.correct} of ${score.attempts} right`);
  else if (score.correct !== undefined) parts.push(`${score.correct} right`);
  else if (score.attempts !== undefined)
    parts.push(
      `${score.attempts} ${score.attempts === 1 ? "attempt" : "attempts"}`,
    );
  if (score.reps !== undefined)
    parts.push(`${score.reps} ${score.reps === 1 ? "rep" : "reps"}`);
  return `${score.title}: ${parts.join(", ")}`;
}

/** How long a code says the routine was open, in whole minutes. */
export const signedTime = (seconds: number) =>
  seconds < 60 ? "under 1 min" : `at least ${Math.floor(seconds / 60)} min`;

/**
 * What a teacher reads about a checked code for one of their routines: a sentence, and for codes
 * that carry scores, one line per drill.
 */
export function describeCode(
  result: VerifiedCode | null,
  shareId: string,
  expectedUid?: string,
): { ok: boolean; text: string; lines?: string[] } {
  if (!result) return { ok: false, text: "Couldn't check the code right now." };
  if (!result.valid)
    return {
      ok: false,
      text: "This code doesn't check out: it was changed or isn't a Practice Lab code.",
    };
  if (result.shareId !== shareId)
    return { ok: false, text: "This code is for a different routine." };
  if (expectedUid && result.uid !== expectedUid)
    return { ok: false, text: "This code belongs to a different student." };
  const when = result.at
    ? new Date(result.at).toLocaleString(intlLocale(), {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";
  const report = `Signed time report: ${signedTime(result.seconds ?? 0)} with “${
    result.title ?? "this routine"
  }” open${when ? `, finished ${when}` : ""}.`;
  const scores = Array.isArray(result.results)
    ? result.results.filter((r) => r && typeof r.title === "string")
    : [];
  if (!scores.length) {
    return {
      ok: true,
      text: `${report} Practice Lab signed this; it reports elapsed time only, not whether anyone practiced.`,
    };
  }
  return {
    ok: true,
    text: `${report} Practice Lab signed this: the time is time with the routine open, not whether anyone practiced. The scores were reported by each tool on the student's device and signed so they can't be edited afterwards; they aren't proof of how anyone played.`,
    lines: scores.map(describeScore),
  };
}
