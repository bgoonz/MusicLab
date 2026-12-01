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
 * Tokens and codes are base64url(JSON) + "." + base64url(HMAC-SHA256), signed with
 * PRACTICE_CODE_SECRET.
 */

export interface StartToken {
  v: 1;
  kind: "start";
  uid: string;
  shareId: string;
  at: number;
}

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
}

/** A start token older than this can't be finished (a session left open for days). */
export const MAX_SESSION_MS = 12 * 60 * 60 * 1000;

const text = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4));
  return Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
}

async function key(secret: string) {
  return crypto.subtle.importKey("raw", text.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function sign(secret: string, payload: StartToken | CompletionCode): Promise<string> {
  const body = b64url(text.encode(JSON.stringify(payload)));
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", await key(secret), text.encode(body)));
  return `${body}.${b64url(mac)}`;
}

/** The payload of a token or code signed with `secret`, or null if it's malformed or tampered with. */
export async function open<T extends StartToken | CompletionCode>(secret: string, token: string, kind: T["kind"]): Promise<T | null> {
  const [body, mac, extra] = token.trim().split(".");
  if (!body || !mac || extra !== undefined || token.length > 2000) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await key(secret), fromB64url(mac), text.encode(body));
    if (!ok) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(body))) as T;
    return payload && payload.v === 1 && payload.kind === kind ? payload : null;
  } catch {
    return null;
  }
}

/** The seconds to certify: what was reported, never more than the time since the start token. */
export function creditedSeconds(reported: number, startedAt: number, now: number): number {
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));
  return Math.max(0, Math.min(Math.floor(reported), elapsed));
}
