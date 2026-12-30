/**
 * Completion codes for shared routines: proof for a teacher that a student practiced a routine
 * they shared, and for how long.
 *
 * When a student starts a shared routine the Worker signs a start token (who, which routine,
 * when). When they finish, it signs a completion code for the time they report, capped at the
 * real time since the start token. A student can't claim 30 minutes after 5, and can't edit a
 * code without breaking its signature. They could leave a routine open without playing, which
 * is as far as this goes: it proves time spent with the routine open, not effort.
 *
 * A code can also carry each drill's score as its tool reported it (lab.result): right answers,
 * attempts and reps. Those come from the student's device, so they are signed so they can't be edited
 * afterwards, not checked: they aren't proof of how anyone played.
 *
 * Tokens and codes are base64url(JSON) + "." + base64url(HMAC-SHA256), signed with
 * PRACTICE_CODE_SECRET. Codes since 8 December 2026 are version 2, a compact form (short keys, each
 * score an array) so a code with scores stays short enough to paste; version 1 codes still open.
 */

export interface StartToken {
  v: 1;
  kind: "start";
  uid: string;
  shareId: string;
  at: number;
}

/** One drill's score as its tool reported it. Missing numbers weren't reported. */
export interface DrillScore {
  title: string;
  correct?: number;
  attempts?: number;
  reps?: number;
}

/** At most this many drills' scores go in a code; titles are cut to SCORE_TITLE characters. */
export const MAX_SCORES = 12;
export const SCORE_TITLE = 60;
const SCORE_MAX = 10_000;

export interface CompletionCode {
  v: 1;
  kind: "done";
  uid: string;
  shareId: string;
  /** The routine's title when it was practiced, for the teacher. */
  title: string;
  /** Seconds practiced, at most the time between start and finish. */
  seconds: number;
  at: number;
  /** Each drill's reported score (codes since version 2 only). */
  results?: DrillScore[];
}

/** The compact form a completion code is signed in (version 2). A score is [title, correct, attempts, reps], null where not reported. */
interface CompactCode {
  v: 2;
  k: "d";
  u: string;
  s: string;
  t: string;
  n: number;
  a: number;
  r?: [string, number | null, number | null, number | null][];
}

/** A start token older than this can't be finished (a session left open for days). */
export const MAX_SESSION_MS = 12 * 60 * 60 * 1000;

const text = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromB64url(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(
    value.replace(/-/g, "+").replace(/_/g, "/") +
      "===".slice((value.length + 3) % 4),
  );
  return Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
}

async function key(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    text.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function sign(
  secret: string,
  payload: StartToken | CompletionCode | CompactCode,
): Promise<string> {
  const body = b64url(text.encode(JSON.stringify(payload)));
  const mac = new Uint8Array(
    await crypto.subtle.sign("HMAC", await key(secret), text.encode(body)),
  );
  return `${body}.${b64url(mac)}`;
}

/** The signed JSON in a token or code, or null if it's malformed or tampered with. */
async function verified(
  secret: string,
  token: string,
): Promise<Record<string, unknown> | null> {
  const [body, mac, extra] = token.trim().split(".");
  if (!body || !mac || extra !== undefined || token.length > 4000) return null;
  try {
    const ok = await crypto.subtle.verify(
      "HMAC",
      await key(secret),
      fromB64url(mac),
      text.encode(body),
    );
    if (!ok) return null;
    const payload = JSON.parse(
      new TextDecoder().decode(fromB64url(body)),
    ) as unknown;
    return payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** The payload of a version 1 token or code signed with `secret`, or null if it's malformed or tampered with. */
export async function open<T extends StartToken | CompletionCode>(
  secret: string,
  token: string,
  kind: T["kind"],
): Promise<T | null> {
  const payload = await verified(secret, token);
  return payload && payload.v === 1 && payload.kind === kind
    ? (payload as unknown as T)
    : null;
}

/** Signs a completion code in the compact form (version 2). */
export async function signCode(
  secret: string,
  code: Omit<CompletionCode, "v" | "kind">,
): Promise<string> {
  const compact: CompactCode = {
    v: 2,
    k: "d",
    u: code.uid,
    s: code.shareId,
    t: code.title,
    n: code.seconds,
    a: code.at,
  };
  if (code.results?.length)
    compact.r = code.results.map((r) => [
      r.title,
      r.correct ?? null,
      r.attempts ?? null,
      r.reps ?? null,
    ]);
  return sign(secret, compact);
}

/** A completion code signed with `secret`, either version, or null if it's malformed or tampered with. */
export async function openCode(
  secret: string,
  token: string,
): Promise<CompletionCode | null> {
  const payload = await verified(secret, token);
  if (!payload) return null;
  if (payload.v === 1)
    return payload.kind === "done"
      ? (payload as unknown as CompletionCode)
      : null;
  if (payload.v !== 2 || payload.k !== "d") return null;
  const c = payload as unknown as CompactCode;
  const code: CompletionCode = {
    v: 1,
    kind: "done",
    uid: c.u,
    shareId: c.s,
    title: c.t,
    seconds: c.n,
    at: c.a,
  };
  if (Array.isArray(c.r) && c.r.length) {
    code.results = c.r.map(([title, correct, attempts, reps]) => ({
      title,
      ...(typeof correct === "number" ? { correct } : {}),
      ...(typeof attempts === "number" ? { attempts } : {}),
      ...(typeof reps === "number" ? { reps } : {}),
    }));
  }
  return code;
}

/** A whole number from 0 to 10,000, or undefined when `value` isn't a number. */
function count(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(SCORE_MAX, Math.max(0, Math.floor(value)))
    : undefined;
}

/**
 * The scores a student's app sent at finish, cleaned for signing: at most 12 drills, each with a
 * title (cut to 60 characters) and at least one of correct, attempts and reps (whole numbers, 0–10,000).
 * Anything else is dropped.
 */
export function cleanScores(input: unknown): DrillScore[] {
  if (!Array.isArray(input)) return [];
  const scores: DrillScore[] = [];
  for (const item of input.slice(0, MAX_SCORES)) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    const title =
      typeof raw.title === "string"
        ? raw.title.trim().slice(0, SCORE_TITLE)
        : "";
    const correct = count(raw.correct);
    const attempts = count(raw.attempts);
    const reps = count(raw.reps);
    if (
      !title ||
      (correct === undefined && attempts === undefined && reps === undefined)
    )
      continue;
    scores.push({
      title,
      ...(correct !== undefined ? { correct } : {}),
      ...(attempts !== undefined ? { attempts } : {}),
      ...(reps !== undefined ? { reps } : {}),
    });
  }
  return scores;
}

/** The seconds to certify: what was reported, never more than the time since the start token. */
export function creditedSeconds(
  reported: number,
  startedAt: number,
  now: number,
): number {
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));
  return Math.max(0, Math.min(Math.floor(reported), elapsed));
}
