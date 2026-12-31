/**
 * The AI requests this browser is waiting for besides builds (lesson notes, the planner), so one whose page was
 * reloaded, or dropped by a phone in the background, is collected and not asked, and paid for, a second time.
 * The Worker keeps a result for a day (GET /free/run/:id). Builds have their own record (build-history.ts).
 */
export interface OpenRequest {
  runId: string;
  kind: "lesson" | "plan";
  /** What was asked: the week's conversation, or a fingerprint of the lesson's transcript. */
  about: string;
  at: number;
}

const KEEP_MS = 24 * 60 * 60_000;
const key = (owner: string) => `practice-lab:open-requests:${owner}`;

function read(owner: string, now: number): OpenRequest[] {
  try {
    const kept = JSON.parse(localStorage.getItem(key(owner)) ?? "[]") as
      | OpenRequest[]
      | null;
    return Array.isArray(kept)
      ? kept.filter((one) => one?.runId && now - one.at < KEEP_MS)
      : [];
  } catch {
    return [];
  }
}

function write(owner: string, open: OpenRequest[]) {
  try {
    if (open.length) localStorage.setItem(key(owner), JSON.stringify(open));
    else localStorage.removeItem(key(owner));
  } catch {
    // Storage full or blocked: only a reload while it runs loses the answer, as before.
  }
}

export function rememberRequest(owner: string, request: OpenRequest) {
  write(owner, [...read(owner, request.at), request]);
}

/** The newest request about this that nothing here has seen the end of. */
export function openRequest(
  owner: string,
  kind: OpenRequest["kind"],
  about: string,
  now = Date.now(),
): OpenRequest | null {
  return (
    read(owner, now).findLast(
      (one) => one.kind === kind && one.about === about,
    ) ?? null
  );
}

export function forgetRequest(owner: string, runId: string) {
  const open = read(owner, Date.now());
  if (open.some((one) => one.runId === runId))
    write(
      owner,
      open.filter((one) => one.runId !== runId),
    );
}

/** A short stand-in for a text, the same each time. */
export async function textFingerprint(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(bytes).slice(0, 16), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
