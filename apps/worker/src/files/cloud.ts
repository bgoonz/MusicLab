import { apiFetch, type RetryPolicyName } from "@practice-lab/protocol";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import type { VerifiedUser, VerifyToken } from "../accounts/auth";
import { hashCode, isSiteOrigin, newCode } from "../accounts/handoff";
import type { D1Database } from "../ai/store";

/**
 * My files sync: the connection to the musician's own Google Drive (docs/plans/my-files-sync.md#signing-in-and-the-key-we-keep).
 *
 *   GET  /cloud/connections → what this account may connect here, and what it has connected
 *   POST /cloud/start       → { url } Google's Allow screen, for the signed-in account
 *   POST /cloud/finish      { state, code } → the connection; only the account that started it
 *   POST /cloud/token       → { accessToken } good for an hour, for one device's memory
 *   POST /cloud/disconnect  → the key is deleted here and cancelled at Google
 *
 * The files never pass through here: only the key does. It is stored encrypted, reaches only files Practice Lab made
 * (drive.file), and never leaves the Worker. Nothing here logs a code, a state or a token. Off unless CLOUD_SYNC names
 * the platform; disconnecting, account deletion and the sweep work whatever it says.
 */

export const DRIVE = "google-drive";
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
/** How long Google's screen may take. */
export const START_TTL_MS = 10 * 60_000;
export const START_LIMIT = 10;
export const START_WINDOW_MS = 10 * 60_000;
/** Access tokens one account may ask for per window: each lasts an hour, so this is many devices and reloads. */
export const TOKEN_LIMIT = 60;
export const TOKEN_WINDOW_MS = 10 * 60_000;
/** Google ends a key nobody uses for six months; ours goes then too. */
export const UNUSED_MS = 183 * 24 * 60 * 60_000;
const KEEP_STARTS_MS = 24 * 60 * 60_000;
const KEY_VERSION = 1;
const STATE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export type Platform = "web" | "ios" | "android";

const encoder = new TextEncoder();

function base64url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

/** What CLOUD_TOKEN_KEY is used for: scrambling the keys we keep, and telling whether two accounts share a Drive. */
export interface Vault {
  /** Bound to `place` (account and service), so one account's row is useless in another's. */
  seal(text: string, place: string): Promise<string>;
  /** Null when it can't be opened: another key, or a changed row. */
  open(sealed: string, place: string): Promise<string | null>;
  tag(text: string): Promise<string>;
}

/** Null unless the secret is 32 bytes in base64 (`openssl rand -base64 32`). */
export async function vaultFrom(
  secret: string | undefined,
): Promise<Vault | null> {
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = fromBase64((secret ?? "").trim());
  } catch {
    return null;
  }
  if (bytes.length !== 32) return null;
  // One secret, two keys that say nothing about each other.
  const root = await crypto.subtle.importKey("raw", bytes, "HKDF", false, [
    "deriveKey",
  ]);
  const derive = (
    info: string,
    algorithm: AesKeyGenParams | HmacKeyGenParams,
    usages: KeyUsage[],
  ) =>
    crypto.subtle.deriveKey(
      {
        name: "HKDF",
        hash: "SHA-256",
        salt: new Uint8Array(),
        info: encoder.encode(info),
      },
      root,
      algorithm,
      false,
      usages,
    );
  const aes = await derive(
    "practice-lab cloud token",
    { name: "AES-GCM", length: 256 },
    ["encrypt", "decrypt"],
  );
  const hmac = await derive(
    "practice-lab cloud account",
    { name: "HMAC", hash: "SHA-256", length: 256 },
    ["sign"],
  );
  return {
    async seal(text, place) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const sealed = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: encoder.encode(place) },
        aes,
        encoder.encode(text),
      );
      return `${base64url(iv)}.${base64url(new Uint8Array(sealed))}`;
    },
    async open(sealed, place) {
      try {
        const [iv = "", body = ""] = sealed.split(".");
        const text = await crypto.subtle.decrypt(
          {
            name: "AES-GCM",
            iv: fromBase64(iv),
            additionalData: encoder.encode(place),
          },
          aes,
          fromBase64(body),
        );
        return new TextDecoder().decode(text);
      } catch {
        return null;
      }
    },
    async tag(text) {
      const mark = await crypto.subtle.sign("HMAC", hmac, encoder.encode(text));
      return base64url(new Uint8Array(mark));
    },
  };
}

const placeOf = (uid: string, service: string) => `${uid}|${service}`;

/**
 * The connection's name on devices: made from the two accounts, so connecting the same Google account again finds the
 * same files here. No secret in it, so changing CLOUD_TOKEN_KEY doesn't turn everyone's folder into someone else's.
 */
async function connectionId(uid: string, service: string, account: string) {
  return (await hashCode(`${uid}|${service}|${account}`)).slice(0, 32);
}

export interface ConnectionRow {
  uid: string;
  service: string;
  connection_id: string;
  account_tag: string;
  token: string | null;
  created_at: number;
}

const COLUMNS = "uid, service, connection_id, account_tag, token, created_at";

/** The cloud_starts and cloud_connections tables (migration 0026). */
export class CloudConnections {
  constructor(private readonly db: D1Database) {}

  /** Keeps a start, unless the account made too many: false then. One statement, so two at once can't pass. */
  async start(row: {
    stateHash: string;
    uid: string;
    service: string;
    platform: Platform;
    verifier: string;
    now: number;
  }): Promise<boolean> {
    await this.db
      .prepare("DELETE FROM cloud_starts WHERE created_at < ?")
      .bind(row.now - KEEP_STARTS_MS)
      .run();
    const made = await this.db
      .prepare(
        `INSERT INTO cloud_starts (state_hash, uid, service, platform, verifier, created_at, expires_at)
         SELECT ?, ?, ?, ?, ?, ?, ?
         WHERE (SELECT COUNT(*) FROM cloud_starts WHERE uid = ? AND created_at > ?) < ?`,
      )
      .bind(
        row.stateHash,
        row.uid,
        row.service,
        row.platform,
        row.verifier,
        row.now,
        row.now + START_TTL_MS,
        row.uid,
        row.now - START_WINDOW_MS,
        START_LIMIT,
      )
      .run();
    return made.meta.changes === 1;
  }

  /** Uses a state: only by the account and platform that started it, once, in time. Null otherwise. */
  async use(
    stateHash: string,
    uid: string,
    platform: Platform,
    now: number,
  ): Promise<{ service: string; verifier: string } | null> {
    const row = await this.db
      .prepare(
        "SELECT service, verifier FROM cloud_starts WHERE state_hash = ? AND uid = ? AND platform = ? AND used_at IS NULL AND expires_at > ?",
      )
      .bind(stateHash, uid, platform, now)
      .first<{ service: string; verifier: string }>();
    if (!row) return null;
    const used = await this.db
      .prepare(
        "UPDATE cloud_starts SET used_at = ?, verifier = '' WHERE state_hash = ? AND used_at IS NULL",
      )
      .bind(now, stateHash)
      .run();
    return used.meta.changes === 1 ? row : null;
  }

  async of(uid: string): Promise<ConnectionRow[]> {
    const { results } = await this.db
      .prepare(`SELECT ${COLUMNS} FROM cloud_connections WHERE uid = ?`)
      .bind(uid)
      .all<ConnectionRow>();
    return results;
  }

  async put(row: Omit<ConnectionRow, "created_at">, now: number) {
    await this.db
      .prepare(
        `INSERT INTO cloud_connections (uid, service, connection_id, account_tag, token, key_version, created_at, used_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (uid, service) DO UPDATE SET connection_id = excluded.connection_id,
           account_tag = excluded.account_tag, token = excluded.token, key_version = excluded.key_version,
           created_at = excluded.created_at, used_at = excluded.used_at`,
      )
      .bind(
        row.uid,
        row.service,
        row.connection_id,
        row.account_tag,
        row.token,
        KEY_VERSION,
        now,
        now,
      )
      .run();
  }

  /** Counts one access token towards the account's limit, and the connection as used. False past the limit. */
  async count(uid: string, service: string, now: number): Promise<boolean> {
    const counted = await this.db
      .prepare(
        `UPDATE cloud_connections SET used_at = ?,
           window_count = CASE WHEN window_start > ? THEN window_count + 1 ELSE 1 END,
           window_start = CASE WHEN window_start > ? THEN window_start ELSE ? END
         WHERE uid = ? AND service = ? AND (window_start <= ? OR window_count < ?)`,
      )
      .bind(
        now,
        now - TOKEN_WINDOW_MS,
        now - TOKEN_WINDOW_MS,
        now,
        uid,
        service,
        now - TOKEN_WINDOW_MS,
        TOKEN_LIMIT,
      )
      .run();
    return counted.meta.changes === 1;
  }

  /** Replaces the key only while it is still `was`: another device may have connected again meanwhile. */
  async changeToken(row: ConnectionRow, token: string | null) {
    await this.db
      .prepare(
        "UPDATE cloud_connections SET token = ? WHERE uid = ? AND service = ? AND token = ?",
      )
      .bind(token, row.uid, row.service, row.token)
      .run();
  }

  /** Deletes the account's connections (one service's, or all) and unfinished starts; returns what they were. */
  async remove(uid: string, service?: string): Promise<ConnectionRow[]> {
    const rows = (await this.of(uid)).filter(
      (row) => !service || row.service === service,
    );
    await this.db.batch([
      this.db.prepare("DELETE FROM cloud_starts WHERE uid = ?").bind(uid),
      ...rows.map((row) =>
        this.db
          .prepare(
            "DELETE FROM cloud_connections WHERE uid = ? AND service = ?",
          )
          .bind(row.uid, row.service),
      ),
    ]);
    return rows;
  }

  /** Whether any account's connection still uses this cloud account. */
  async shared(service: string, accountTag: string): Promise<boolean> {
    const row = await this.db
      .prepare(
        "SELECT COUNT(*) AS n FROM cloud_connections WHERE service = ? AND account_tag = ?",
      )
      .bind(service, accountTag)
      .first<{ n: number }>();
    return Number(row?.n ?? 0) > 0;
  }

  /** The keys nobody used for six months, deleted. Google has ended them by then. */
  async sweep(now: number): Promise<void> {
    await this.db.batch([
      this.db
        .prepare("DELETE FROM cloud_connections WHERE used_at < ?")
        .bind(now - UNUSED_MS),
      this.db
        .prepare("DELETE FROM cloud_starts WHERE created_at < ?")
        .bind(now - KEEP_STARTS_MS),
    ]);
  }
}

export interface GoogleClient {
  id: string;
  secret: string;
  /** The one page Google returns to, on the website, for every platform. */
  redirectUri: string;
}

/** Google said the key is over (taken back, unused, revoked), not that something went wrong. */
class KeyEnded extends Error {}

type Fetch = typeof fetch;

/** The four things we ask Google (docs/plans/my-files-sync.md has the pages). */
export function google(client: GoogleClient, send?: Fetch) {
  const post = (
    policy: RetryPolicyName,
    url: string,
    values: Record<string, string>,
  ) =>
    apiFetch(
      policy,
      url,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(values).toString(),
      },
      { fetch: send },
    );
  return {
    async allowUrl(state: string, verifier: string, hint: string | undefined) {
      const digest = await crypto.subtle.digest(
        "SHA-256",
        encoder.encode(verifier),
      );
      const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      url.search = new URLSearchParams({
        client_id: client.id,
        redirect_uri: client.redirectUri,
        response_type: "code",
        // Only this one: with a single permission Google shows no box to leave unticked.
        scope: DRIVE_SCOPE,
        state,
        code_challenge: base64url(new Uint8Array(digest)),
        code_challenge_method: "S256",
        access_type: "offline",
        // "consent" or a second connect gets no refresh token. With no Google account to go by, ask which.
        prompt: hint ? "consent" : "select_account consent",
        ...(hint ? { login_hint: hint } : {}),
      }).toString();
      return url.toString();
    },

    /** Never repeated: the code works once. */
    async exchange(code: string, verifier: string) {
      const response = await post(
        "never",
        "https://oauth2.googleapis.com/token",
        {
          grant_type: "authorization_code",
          code,
          code_verifier: verifier,
          client_id: client.id,
          client_secret: client.secret,
          redirect_uri: client.redirectUri,
        },
      );
      if (!response.ok) throw new Error(`code exchange ${response.status}`);
      return (await response.json()) as {
        access_token?: string;
        refresh_token?: string;
        scope?: string;
      };
    },

    async refresh(refreshToken: string) {
      const response = await post(
        "once",
        "https://oauth2.googleapis.com/token",
        {
          grant_type: "refresh_token",
          refresh_token: refreshToken,
          client_id: client.id,
          client_secret: client.secret,
        },
      );
      const body = (await response.json().catch(() => null)) as {
        access_token?: string;
        expires_in?: number;
        refresh_token?: string;
        error?: string;
      } | null;
      if (body?.error === "invalid_grant") throw new KeyEnded();
      if (!response.ok || !body?.access_token)
        throw new Error(`token refresh ${response.status}`);
      return { ...body, access_token: body.access_token };
    },

    /** Which Google account it is, as Drive's own id for it. No email address is asked for. */
    async account(accessToken: string): Promise<string> {
      const response = await apiFetch(
        "once",
        "https://www.googleapis.com/drive/v3/about?fields=user(permissionId)",
        { headers: { Authorization: `Bearer ${accessToken}` } },
        { fetch: send },
      );
      const body = (await response.json().catch(() => null)) as {
        user?: { permissionId?: unknown };
      } | null;
      const id = body?.user?.permissionId;
      if (!response.ok || typeof id !== "string" || !id)
        throw new Error(`about ${response.status}`);
      return id;
    },

    /** Google cancels everything this project was given for that account, so never while another connection uses it. */
    async revoke(refreshToken: string): Promise<boolean> {
      const response = await post(
        "once",
        "https://oauth2.googleapis.com/revoke",
        {
          token: refreshToken,
        },
      );
      return response.ok;
    },
  };
}

export interface CloudDeps {
  store: CloudConnections;
  verify: VerifyToken;
  /** APP_ORIGINS. */
  origins: readonly string[];
  /** CLOUD_SYNC: the platforms that may connect and sync. */
  platforms: readonly string[];
  /** CLOUD_SYNC_EVERYONE is "true"; until then only `staff` see it. */
  everyone: boolean;
  staff: readonly string[];
  /** Null until the client id and its secret are set. */
  client: GoogleClient | null;
  vault: () => Promise<Vault | null>;
  fetch?: Fetch;
  now?: () => number;
}

/** Where a request comes from, by its origin: never by what it says of itself. */
export function platformOf(origin: string): Platform {
  if (origin.startsWith("capacitor://")) return "ios";
  return origin === "https://localhost" ? "android" : "web";
}

/** Deletes an account's connections and cancels each at Google, unless another account still uses that Drive. */
export async function disconnect(
  deps: Pick<CloudDeps, "store" | "client" | "vault" | "fetch">,
  uid: string,
  service?: string,
): Promise<{ removed: number; cancelled: boolean }> {
  // Ours goes first: whatever Google answers, we no longer hold the key.
  const rows = await deps.store.remove(uid, service);
  let cancelled = true;
  for (const row of rows) cancelled = (await cancel(deps, row)) && cancelled;
  return { removed: rows.length, cancelled };
}

async function cancel(
  deps: Pick<CloudDeps, "store" | "client" | "vault" | "fetch">,
  row: ConnectionRow,
): Promise<boolean> {
  // Google ended it already.
  if (!row.token) return true;
  try {
    if (await deps.store.shared(row.service, row.account_tag)) return false;
    const vault = await deps.vault();
    const key = await vault?.open(row.token, placeOf(row.uid, row.service));
    if (!deps.client || !key) return false;
    return await google(deps.client, deps.fetch).revoke(key);
  } catch {
    return false;
  }
}

const OFF = { status: "off" } as const;

export function createCloudApp(deps: CloudDeps) {
  const now = deps.now ?? (() => Date.now());
  const app = new Hono<{
    Variables: { user: VerifiedUser; platform: Platform };
  }>();

  app.use(
    "/cloud/*",
    cors({
      origin: [...deps.origins],
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: ["Authorization", "Content-Type"],
      maxAge: 86_400,
    }),
  );
  app.use("/cloud/*", bodyLimit({ maxSize: 4096 }));
  app.use("/cloud/*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    const origin = c.req.header("origin");
    if (!origin || !deps.origins.includes(origin))
      return c.json({ status: "refused" }, 403);
    const token = /^Bearer (.+)$/.exec(
      c.req.header("authorization") ?? "",
    )?.[1];
    const user = token ? await deps.verify(token) : null;
    if (!user) return c.json({ status: "signed_out" }, 401);
    c.set("user", user);
    c.set("platform", platformOf(origin));
    await next();
  });

  /** What starting, finishing and tokens need; null while this account and platform can't. */
  const open = async (
    c: Context<{ Variables: { user: VerifiedUser; platform: Platform } }>,
  ) => {
    if (!deps.client || !deps.platforms.includes(c.get("platform")))
      return null;
    if (!deps.everyone && !deps.staff.includes(c.get("user").uid)) return null;
    const vault = await deps.vault();
    return vault && { vault, ask: google(deps.client, deps.fetch) };
  };
  const bodyOf = async (c: Context) =>
    ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;

  app.get("/cloud/connections", async (c) => {
    const { uid, googleId } = c.get("user");
    const rows = await deps.store.of(uid);
    return c.json({
      // Google needs only its Allow screen then, so the website may offer it by itself.
      googleAccount: Boolean(googleId),
      available: (await open(c)) ? [DRIVE] : [],
      connections: rows.map((row) => ({
        service: row.service,
        id: row.connection_id,
        connectedAt: row.created_at,
        // Google ended the key: Connect again.
        ended: row.token === null,
      })),
    });
  });

  app.post("/cloud/start", async (c) => {
    const on = await open(c);
    if (!on) return c.json(OFF, 503);
    // The website finishes on the redirect's own address, where the same sign-in is.
    const origin = c.req.header("origin")!;
    if (
      isSiteOrigin(origin) &&
      origin !== new URL(deps.client!.redirectUri).origin
    )
      return c.json({ status: "refused" }, 403);
    const { uid, googleId } = c.get("user");
    const state = newCode();
    const verifier = newCode();
    const kept = await deps.store.start({
      stateHash: await hashCode(state),
      uid,
      service: DRIVE,
      platform: c.get("platform"),
      verifier,
      now: now(),
    });
    if (!kept) return c.json({ status: "limited" }, 429);
    return c.json({ url: await on.ask.allowUrl(state, verifier, googleId) });
  });

  app.post("/cloud/finish", async (c) => {
    const on = await open(c);
    if (!on) return c.json(OFF, 503);
    const { state, code } = await bodyOf(c);
    if (
      typeof state !== "string" ||
      !STATE_PATTERN.test(state) ||
      typeof code !== "string" ||
      !code ||
      code.length > 2048
    )
      return c.json({ status: "invalid" }, 400);
    const { uid } = c.get("user");
    const at = now();
    // Unknown, used, too old and someone else's all get the same answer.
    const started = await deps.store.use(
      await hashCode(state),
      uid,
      c.get("platform"),
      at,
    );
    if (!started) return c.json({ status: "invalid" }, 400);
    let refreshToken: string;
    let account: string;
    try {
      const got = await on.ask.exchange(code, started.verifier);
      if (!(got.scope ?? "").split(" ").includes(DRIVE_SCOPE))
        return c.json({ status: "not_allowed" }, 400);
      // Without a key that lasts it would stop within the hour: not connected, rather than half connected.
      if (!got.access_token || !got.refresh_token)
        return c.json({ status: "failed" }, 502);
      refreshToken = got.refresh_token;
      account = await on.ask.account(got.access_token);
    } catch (error) {
      console.warn("cloud finish:", (error as Error).message);
      return c.json({ status: "failed" }, 502);
    }
    const service = started.service;
    const before = (await deps.store.of(uid)).find(
      (row) => row.service === service,
    );
    const row = {
      uid,
      service,
      connection_id: await connectionId(uid, service, account),
      account_tag: await on.vault.tag(`${service}|${account}`),
      token: await on.vault.seal(refreshToken, placeOf(uid, service)),
    };
    await deps.store.put(row, at);
    // Moved to another Google account: the first one's key is cancelled.
    if (before && before.account_tag !== row.account_tag)
      await cancel(deps, before);
    return c.json({ connection: { service, id: row.connection_id } });
  });

  app.post("/cloud/token", async (c) => {
    const on = await open(c);
    if (!on) return c.json(OFF, 503);
    const { uid } = c.get("user");
    const row = (await deps.store.of(uid)).find(
      (item) => item.service === DRIVE,
    );
    if (!row) return c.json({ status: "not_connected" }, 404);
    const place = placeOf(uid, DRIVE);
    const key = row.token && (await on.vault.open(row.token, place));
    if (!key) return c.json({ status: "ended" }, 409);
    if (!(await deps.store.count(uid, DRIVE, now())))
      return c.json({ status: "limited" }, 429);
    try {
      const got = await on.ask.refresh(key);
      if (got.refresh_token && got.refresh_token !== key)
        await deps.store.changeToken(
          row,
          await on.vault.seal(got.refresh_token, place),
        );
      return c.json({
        accessToken: got.access_token,
        expiresInMs: (got.expires_in ?? 3600) * 1000,
        // A device whose folder belongs to another connection stops before it calls Drive.
        connection: row.connection_id,
      });
    } catch (error) {
      if (error instanceof KeyEnded) {
        await deps.store.changeToken(row, null);
        return c.json({ status: "ended" }, 409);
      }
      console.warn("cloud token:", (error as Error).message);
      return c.json({ status: "failed" }, 502);
    }
  });

  app.post("/cloud/disconnect", async (c) =>
    c.json(await disconnect(deps, c.get("user").uid, DRIVE)),
  );

  app.all("/cloud/*", (c) => c.json({ error: "Not found." }, 404));
  return app;
}

/**
 * Every build, the first App Store one too, posts /free/credits/refund with `account_deleted` just before an account
 * goes. Its connections go then as well, before that route's own checks, which stop at most accounts.
 */
export async function forgetDeletedAccount(
  request: Request,
  deps: Pick<CloudDeps, "store" | "client" | "vault" | "fetch" | "verify">,
): Promise<void> {
  const text = await request.text();
  if (text.length > 4096 || !text.includes("account_deleted")) return;
  const input = JSON.parse(text) as { reason?: unknown } | null;
  if (input?.reason !== "account_deleted") return;
  const token = /^Bearer (.+)$/.exec(
    request.headers.get("authorization") ?? "",
  )?.[1];
  const user = token ? await deps.verify(token) : null;
  if (user) await disconnect(deps, user.uid);
}

const listOf = (value: unknown) =>
  String(value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

/** The settings (wrangler.toml, settings.ts) and secrets as this file needs them. */
export function cloudDeps(
  env: Record<string, unknown>,
  db: D1Database,
  verify: VerifyToken,
): CloudDeps {
  const origins = listOf(env.APP_ORIGINS);
  const id = String(env.GOOGLE_DRIVE_CLIENT_ID ?? "").trim();
  const secret = String(env.GOOGLE_DRIVE_CLIENT_SECRET ?? "").trim();
  const site = origins.find(isSiteOrigin);
  return {
    store: new CloudConnections(db),
    verify,
    origins,
    platforms: listOf(env.CLOUD_SYNC),
    everyone: env.CLOUD_SYNC_EVERYONE === "true",
    staff: listOf(env.STAFF_UIDS),
    client:
      id && secret && site
        ? { id, secret, redirectUri: `${site}/files/connect` }
        : null,
    vault: () => vaultFrom(String(env.CLOUD_TOKEN_KEY ?? "")),
  };
}
