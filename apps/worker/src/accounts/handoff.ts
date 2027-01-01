import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { SignJWT, importPKCS8, type CryptoKey } from "jose";
import type { VerifyToken } from "./auth";
import type { D1Database } from "../ai/store";

/**
 * Sign-in links from the app to the website (docs/plans/phone-apps/app-to-web-sign-in.md, Bryan, 16 December 2026).
 *
 *   POST /handoff/create  (the app, Bearer ID token)  → { code }        a one-time code, 60 seconds
 *   POST /handoff/redeem  (the website, { code })     → { customToken } a Firebase custom token for its uid
 *
 * The app opens the website with the code in the address's fragment; the website trades it here and
 * signs in with signInWithCustomToken. Only the code's SHA-256 is stored; a code is used at most once
 * (one conditional UPDATE), within CODE_TTL_MS. Off (`{ status: "off" }`, 503) unless SIGN_IN_HANDOFF is
 * "true" and the SIGN_IN_HANDOFF_KEY secret holds a service-account key, so the app falls back to the
 * plain link. Nothing here logs a code or a token.
 */

export const CODE_TTL_MS = 60_000;
/** How long the website has to use the custom token (Firebase allows up to an hour). */
export const CUSTOM_TOKEN_TTL_S = 600;
/** Codes one account may make per CREATE_WINDOW_MS. */
export const CREATE_LIMIT = 10;
export const CREATE_WINDOW_MS = 10 * 60_000;
/** Rows older than this are deleted as new codes are made. */
const KEEP_MS = 24 * 60 * 60_000;
const CUSTOM_TOKEN_AUDIENCE =
  "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit";
/** A code as the app sends it: 32 random bytes, base64url. */
const CODE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export interface ServiceAccount {
  clientEmail: string;
  privateKey: string;
}

/** The service account's email and private key from its JSON key file, or null when it isn't one. */
export function parseServiceAccount(
  json: string | undefined,
): ServiceAccount | null {
  if (!json?.trim()) return null;
  try {
    const parsed = JSON.parse(json) as {
      client_email?: unknown;
      private_key?: unknown;
    };
    if (
      typeof parsed.client_email !== "string" ||
      !parsed.client_email.includes("@") ||
      typeof parsed.private_key !== "string" ||
      !parsed.private_key.includes("PRIVATE KEY")
    )
      return null;
    return {
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key,
    };
  } catch {
    return null;
  }
}

export interface Signer {
  clientEmail: string;
  key: CryptoKey;
}

/**
 * The imported signing key, made once per secret value for the life of the Worker instance. The key, never the promise
 * of it: one request must not wait for another's (ai/template-status.ts).
 */
let cachedSigner: { source: string; signer: Signer | null } | null = null;

export async function signerFrom(
  json: string | undefined,
): Promise<Signer | null> {
  const source = json ?? "";
  if (cachedSigner?.source === source) return cachedSigner.signer;
  const account = parseServiceAccount(json);
  const signer = account
    ? await importPKCS8(account.privateKey, "RS256").then(
        (key) => ({ clientEmail: account.clientEmail, key }),
        () => null,
      )
    : null;
  cachedSigner = { source, signer };
  return signer;
}

/** A Firebase custom token for `uid`, as the Admin SDK's createCustomToken makes one. */
export async function mintCustomToken(
  signer: Signer,
  uid: string,
  nowMs: number,
): Promise<string> {
  const iat = Math.floor(nowMs / 1000);
  return new SignJWT({ uid })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(signer.clientEmail)
    .setSubject(signer.clientEmail)
    .setAudience(CUSTOM_TOKEN_AUDIENCE)
    .setIssuedAt(iat)
    .setExpirationTime(iat + CUSTOM_TOKEN_TTL_S)
    .sign(signer.key);
}

function base64url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function newCode(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function hashCode(code: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(code),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** The sign_in_handoffs table (migration 0020). */
export class HandoffStore {
  constructor(private readonly db: D1Database) {}

  /** Codes `uid` made after `since` (ms). */
  async madeSince(uid: string, since: number): Promise<number> {
    const row = await this.db
      .prepare(
        "SELECT COUNT(*) AS n FROM sign_in_handoffs WHERE uid = ? AND created_at > ?",
      )
      .bind(uid, since)
      .first<{ n: number }>();
    return Number(row?.n ?? 0);
  }

  /** Keep a new code's hash for `uid`, and delete rows older than a day. */
  async add(codeHash: string, uid: string, now: number): Promise<void> {
    await this.db.batch([
      this.db
        .prepare("DELETE FROM sign_in_handoffs WHERE created_at < ?")
        .bind(now - KEEP_MS),
      this.db
        .prepare(
          "INSERT INTO sign_in_handoffs (code_hash, uid, created_at, expires_at) VALUES (?, ?, ?, ?)",
        )
        .bind(codeHash, uid, now, now + CODE_TTL_MS),
    ]);
  }

  /** Use the code: its uid when it was unused and unexpired, else null. Two at once can't both win. */
  async use(codeHash: string, now: number): Promise<string | null> {
    const row = await this.db
      .prepare(
        "UPDATE sign_in_handoffs SET used_at = ? WHERE code_hash = ? AND used_at IS NULL AND expires_at > ? RETURNING uid",
      )
      .bind(now, codeHash, now)
      .first<{ uid: string }>();
    return row?.uid ?? null;
  }
}

export interface HandoffDeps {
  /** SIGN_IN_HANDOFF is "true". The key must also be usable, or the routes say "off". */
  enabled: boolean;
  signer: () => Promise<Signer | null>;
  store: HandoffStore;
  verify: VerifyToken;
  /** APP_ORIGINS: the app's origins may create, the website's may redeem (appOrigin / siteOrigin). */
  origins: readonly string[];
  now?: () => number;
  newCode?: () => string;
}

/** The phone apps' web view origins: capacitor://localhost on iOS, https://localhost on Android. */
export function isAppOrigin(origin: string): boolean {
  return origin.startsWith("capacitor://") || origin === "https://localhost";
}

/** The website's own https origins. */
export function isSiteOrigin(origin: string): boolean {
  return origin.startsWith("https://") && !isAppOrigin(origin);
}

const OFF = { status: "off" } as const;

export function createHandoffApp(deps: HandoffDeps) {
  const now = deps.now ?? (() => Date.now());
  const makeCode = deps.newCode ?? newCode;
  const appOrigins = deps.origins.filter(isAppOrigin);
  const siteOrigins = deps.origins.filter(isSiteOrigin);
  const app = new Hono();

  const corsFor = (origins: string[]) =>
    cors({
      origin: origins,
      allowMethods: ["POST", "OPTIONS"],
      allowHeaders: ["Authorization", "Content-Type"],
      maxAge: 86_400,
    });
  app.use("/handoff/create", corsFor(appOrigins));
  app.use("/handoff/redeem", corsFor(siteOrigins));

  const allowed = (c: Context, origins: string[]) => {
    const origin = c.req.header("origin");
    return Boolean(origin && origins.includes(origin));
  };
  const signer = async () => (deps.enabled ? deps.signer() : null);

  app.post("/handoff/create", bodyLimit({ maxSize: 1024 }), async (c) => {
    if (!allowed(c, appOrigins)) return c.json({ status: "refused" }, 403);
    if (!(await signer())) return c.json(OFF, 503);
    const token = /^Bearer (.+)$/.exec(
      c.req.header("authorization") ?? "",
    )?.[1];
    const user = token ? await deps.verify(token) : null;
    if (!user) return c.json({ status: "signed_out" }, 401);
    // A session that came from a handoff (a custom token) can't make another: no chains.
    if (!user.signInProvider || user.signInProvider === "custom")
      return c.json({ status: "refused" }, 403);
    const at = now();
    if (
      (await deps.store.madeSince(user.uid, at - CREATE_WINDOW_MS)) >=
      CREATE_LIMIT
    )
      return c.json({ status: "limited" }, 429);
    const code = makeCode();
    await deps.store.add(await hashCode(code), user.uid, at);
    c.header("Cache-Control", "no-store");
    return c.json({ code, expiresInMs: CODE_TTL_MS });
  });

  app.post("/handoff/redeem", bodyLimit({ maxSize: 1024 }), async (c) => {
    if (!allowed(c, siteOrigins)) return c.json({ status: "refused" }, 403);
    const key = await signer();
    if (!key) return c.json(OFF, 503);
    const body: unknown = await c.req.json().catch(() => null);
    const code =
      body && typeof body === "object"
        ? (body as { code?: unknown }).code
        : undefined;
    if (typeof code !== "string" || !CODE_PATTERN.test(code))
      return c.json({ status: "invalid" }, 400);
    const at = now();
    // Unknown, used and expired codes get the same answer.
    const uid = await deps.store.use(await hashCode(code), at);
    if (!uid) return c.json({ status: "invalid" }, 400);
    const customToken = await mintCustomToken(key, uid, at);
    c.header("Cache-Control", "no-store");
    return c.json({ customToken });
  });

  app.all("/handoff/*", (c) => c.json({ error: "Not found." }, 404));
  return app;
}
