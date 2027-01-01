import { apiFetch, type RetryPolicyName } from "@practice-lab/protocol";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import type { VerifiedUser, VerifyToken } from "../accounts/auth";
import { hashCode, isSiteOrigin, newCode } from "../accounts/handoff";
import type { D1Database } from "../ai/store";
import { DROPBOX, dropbox } from "./dropbox";
import {
  KeyEnded,
  base64url,
  codeChallenge,
  type CloudClient,
  type CloudProvider,
} from "./provider";

/**
 * My files sync: the connection to the musician's own Google Drive or Dropbox
 * (docs/plans/product/my-files-sync.md#signing-in-and-the-key-we-keep). `service` is "google-drive" when left out, but for
 * disconnecting.
 *
 *   GET  /cloud/connections → what this account may connect here, what it has connected, and which of those is in use
 *   POST /cloud/start       { service? } → { url } the service's Allow screen, for the signed-in account
 *   POST /cloud/finish      { state, code } → the connection; only the account that started it
 *   POST /cloud/token       { service? } → { accessToken } good for an hour or more, for one device's memory
 *   POST /cloud/use         { service } → from now on My files uses this one, on every device of the account
 *   POST /cloud/disconnect  { service? } → the key is deleted here and cancelled at the service; every key when no
 *                                          service is named, as when the account is deleted
 *
 * The files never pass through here: only the key does. It is stored encrypted, reaches only files Practice Lab made
 * (drive.file) or Practice Lab's own Dropbox folder, and never leaves the Worker. Nothing here logs a code, a state or
 * a token. Off unless CLOUD_SYNC, or for Dropbox CLOUD_SYNC_DROPBOX, names the platform; disconnecting, account
 * deletion and the sweep work whatever it says. CLOUD_MOVE (settings.ts) only offers the move between the two
 * (docs/plans/product/move-between-clouds.md): off never stops a moved copy from being used.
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
/** Google ends a key nobody uses for six months; ours goes then too, and so does Dropbox's, which never runs out. */
export const UNUSED_MS = 183 * 24 * 60 * 60_000;
/** Unused keys cancelled at their service in one day's sweep: a Worker may make only so many requests. */
export const SWEEP_CANCELS = 15;
const KEEP_STARTS_MS = 24 * 60 * 60_000;
const KEY_VERSION = 1;
/**
 * A start from an app says so in front ("ios."), for the page the service returns to: it hands the answer to the app
 * (apps/web/src/files/connect/drive-return.ts). It proves nothing: what counts is the platform kept with the start.
 */
const STATE_PATTERN = /^(?:(?:ios|android)\.)?([A-Za-z0-9_-]{43})$/;

export type Platform = "web" | "ios" | "android";

const encoder = new TextEncoder();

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
  /** When this service was first connected; connecting it again keeps it. */
  created_at: number;
  /** When the musician said to use this one; null if they never did. */
  chosen_at: number | null;
}

const COLUMNS =
  "uid, service, connection_id, account_tag, token, created_at, chosen_at";

/**
 * The one My files uses: the one chosen last, else the one connected longest, so a second one connected on another
 * device never takes over by itself.
 */
export function inUse(rows: readonly ConnectionRow[]): ConnectionRow | null {
  const chosen = (row: ConnectionRow) => row.chosen_at ?? 0;
  return (
    [...rows].sort(
      (a, b) =>
        chosen(b) - chosen(a) ||
        a.created_at - b.created_at ||
        (a.service < b.service ? -1 : 1),
    )[0] ?? null
  );
}

/** The cloud_starts and cloud_connections tables (migrations 0026 and 0029). */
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

  /** Always in the same order. */
  async of(uid: string): Promise<ConnectionRow[]> {
    const { results } = await this.db
      .prepare(
        `SELECT ${COLUMNS} FROM cloud_connections WHERE uid = ? ORDER BY created_at, service`,
      )
      .bind(uid)
      .all<ConnectionRow>();
    return results;
  }

  /**
   * Connected, or connected again: that keeps its place, so another device doesn't change over because of it. Another
   * account of the same service was never chosen, unless that would put the other service in use.
   */
  async put(row: Omit<ConnectionRow, "created_at" | "chosen_at">, now: number) {
    await this.db
      .prepare(
        `INSERT INTO cloud_connections (uid, service, connection_id, account_tag, token, key_version, created_at, used_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (uid, service) DO UPDATE SET connection_id = excluded.connection_id,
           account_tag = excluded.account_tag, token = excluded.token, key_version = excluded.key_version,
           used_at = excluded.used_at,
           chosen_at = CASE WHEN cloud_connections.connection_id = excluded.connection_id
             OR EXISTS (SELECT 1 FROM cloud_connections AS other
                        WHERE other.uid = excluded.uid AND other.service <> excluded.service)
             THEN cloud_connections.chosen_at END`,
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

  /** My files uses this one from now on. Pressed twice, or sent again after no answer, it stays the first time. */
  async choose(uid: string, service: string, now: number): Promise<void> {
    await this.db
      .prepare(
        `UPDATE cloud_connections SET chosen_at = MAX(?, 1 + COALESCE(
           (SELECT MAX(chosen_at) FROM cloud_connections WHERE uid = ?), 0))
         WHERE uid = ? AND service = ? AND (chosen_at IS NULL OR chosen_at <
           (SELECT MAX(chosen_at) FROM cloud_connections WHERE uid = ?))`,
      )
      .bind(now, uid, uid, service, uid)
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

  /** Takes out up to `most` of a service's connections nobody used for six months, and returns them. */
  async takeUnused(
    service: string,
    now: number,
    most: number,
  ): Promise<ConnectionRow[]> {
    const { results } = await this.db
      .prepare(
        `SELECT ${COLUMNS} FROM cloud_connections WHERE service = ? AND used_at < ? LIMIT ?`,
      )
      .bind(service, now - UNUSED_MS, most)
      .all<ConnectionRow>();
    const taken: ConnectionRow[] = [];
    for (const row of results) {
      // Not when a device has used it in this very moment.
      const gone = await this.db
        .prepare(
          "DELETE FROM cloud_connections WHERE uid = ? AND service = ? AND used_at < ?",
        )
        .bind(row.uid, row.service, now - UNUSED_MS)
        .run();
      if (gone.meta.changes === 1) taken.push(row);
    }
    return taken;
  }

  /** The Google keys nobody used for six months, deleted. Google has ended them by then. */
  async sweep(now: number): Promise<void> {
    await this.db.batch([
      this.db
        .prepare(
          "DELETE FROM cloud_connections WHERE service = ? AND used_at < ?",
        )
        .bind(DRIVE, now - UNUSED_MS),
      this.db
        .prepare("DELETE FROM cloud_starts WHERE created_at < ?")
        .bind(now - KEEP_STARTS_MS),
    ]);
  }
}

type Fetch = typeof fetch;

/** The four things we ask Google (docs/plans/product/my-files-sync.md has the pages). */
export function google(client: CloudClient, send?: Fetch): CloudProvider {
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
  /** Which Google account it is, as Drive's own id for it. No email address is asked for. */
  const accountOf = async (accessToken: string): Promise<string> => {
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
  };
  return {
    async allowUrl(state, verifier, hint) {
      const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      url.search = new URLSearchParams({
        client_id: client.id,
        redirect_uri: client.redirectUri,
        response_type: "code",
        // Only this one: with a single permission Google shows no box to leave unticked.
        scope: DRIVE_SCOPE,
        state,
        code_challenge: await codeChallenge(verifier),
        code_challenge_method: "S256",
        access_type: "offline",
        // "consent" or a second connect gets no refresh token. With no Google account to go by, ask which.
        prompt: hint ? "consent" : "select_account consent",
        ...(hint ? { login_hint: hint } : {}),
      }).toString();
      return url.toString();
    },

    /** Never repeated: the code works once. */
    async connect(code, verifier) {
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
      const got = (await response.json()) as {
        access_token?: string;
        refresh_token?: string;
        scope?: string;
      };
      if (!(got.scope ?? "").split(" ").includes(DRIVE_SCOPE))
        return "not_allowed";
      // Without a key that lasts it would stop within the hour: not connected, rather than half connected.
      if (!got.access_token || !got.refresh_token)
        throw new Error("code exchange gave no lasting key");
      return {
        key: got.refresh_token,
        account: await accountOf(got.access_token),
      };
    },

    async refresh(refreshToken) {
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

    /** Google cancels everything this project was given for that account, so never while another connection uses it. */
    async revoke(refreshToken) {
      const response = await post(
        "once",
        "https://oauth2.googleapis.com/revoke",
        {
          token: refreshToken,
        },
      );
      return response.ok;
    },

    endsAll: true,
  };
}

/** One service's settings. */
export interface ServiceSettings {
  /** The platforms that may connect and sync. */
  platforms: readonly string[];
  /** Until this is true only `staff` see it. */
  everyone: boolean;
  /** Null until the client id and its secret are set. */
  client: CloudClient | null;
}

/** Google Drive's settings are these themselves: CLOUD_SYNC, CLOUD_SYNC_EVERYONE and its client. */
export interface CloudDeps extends ServiceSettings {
  store: CloudConnections;
  verify: VerifyToken;
  /** APP_ORIGINS. */
  origins: readonly string[];
  /** CLOUD_SYNC_DROPBOX, CLOUD_SYNC_DROPBOX_EVERYONE and its client. Left out: no Dropbox. */
  dropbox?: ServiceSettings;
  staff: readonly string[];
  /** CLOUD_MOVE: who is offered to move their files between the two services. Left out: nobody. */
  move?: "staff" | "everyone";
  vault: () => Promise<Vault | null>;
  fetch?: Fetch;
  now?: () => number;
}

type KeyDeps = Pick<
  CloudDeps,
  "store" | "client" | "dropbox" | "vault" | "fetch"
>;

const SERVICES = [DRIVE, DROPBOX] as const;
type Service = (typeof SERVICES)[number];
const isService = (value: unknown): value is Service =>
  SERVICES.includes(value as Service);

function providerOf(
  deps: Pick<KeyDeps, "client" | "dropbox" | "fetch">,
  service: string,
): CloudProvider | null {
  if (service === DRIVE) return deps.client && google(deps.client, deps.fetch);
  const client = service === DROPBOX ? deps.dropbox?.client : null;
  return client ? dropbox(client, deps.fetch) : null;
}

/** Where a request comes from, by its origin: never by what it says of itself. */
export function platformOf(origin: string): Platform {
  if (origin.startsWith("capacitor://")) return "ios";
  return origin === "https://localhost" ? "android" : "web";
}

/** Deletes an account's connections and cancels each at its service, unless another account still uses that Drive. */
export async function disconnect(
  deps: KeyDeps,
  uid: string,
  service?: string,
): Promise<{ removed: number; cancelled: boolean }> {
  // Ours goes first: whatever Google answers, we no longer hold the key.
  const rows = await deps.store.remove(uid, service);
  let cancelled = true;
  for (const row of rows) cancelled = (await cancel(deps, row)) && cancelled;
  return { removed: rows.length, cancelled };
}

async function cancel(deps: KeyDeps, row: ConnectionRow): Promise<boolean> {
  // The service ended it already.
  if (!row.token) return true;
  try {
    const provider = providerOf(deps, row.service);
    if (!provider) return false;
    if (
      provider.endsAll &&
      (await deps.store.shared(row.service, row.account_tag))
    )
      return false;
    const vault = await deps.vault();
    const key = await vault?.open(row.token, placeOf(row.uid, row.service));
    return key ? await provider.revoke(key) : false;
  } catch {
    return false;
  }
}

/** The daily sweep: connections nobody used for six months. Dropbox's keys never run out, so they are cancelled there. */
export async function sweepUnused(deps: KeyDeps, now: number): Promise<void> {
  await deps.store.sweep(now);
  for (const row of await deps.store.takeUnused(DROPBOX, now, SWEEP_CANCELS))
    await cancel(deps, row);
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

  /** What starting, finishing and tokens need; null while this account and platform can't use the service. */
  const open = async (
    c: Context<{ Variables: { user: VerifiedUser; platform: Platform } }>,
    service: Service,
  ) => {
    const settings = service === DRIVE ? deps : deps.dropbox;
    if (!settings?.client || !settings.platforms.includes(c.get("platform")))
      return null;
    if (!settings.everyone && !deps.staff.includes(c.get("user").uid))
      return null;
    const vault = await deps.vault();
    const ask = providerOf(deps, service);
    return vault && ask && { vault, ask, client: settings.client };
  };
  const openServices = async (c: Parameters<typeof open>[0]) => {
    const found: Service[] = [];
    for (const service of SERVICES)
      if (await open(c, service)) found.push(service);
    return found;
  };
  const bodyOf = async (c: Context) =>
    ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;

  /** Google Drive when it isn't said: the website before Dropbox doesn't. Null for one we don't know. */
  const serviceOf = async (c: Context): Promise<Service | null> => {
    const { service = DRIVE } = await bodyOf(c);
    return isService(service) ? service : null;
  };

  /** Moving files needs both services, and a page that stays open: only the website so far. */
  const mayMove = (
    c: Parameters<typeof open>[0],
    available: readonly Service[],
  ) =>
    c.get("platform") === "web" &&
    available.length === SERVICES.length &&
    (deps.move === "everyone" ||
      (deps.move === "staff" && deps.staff.includes(c.get("user").uid)));

  app.get("/cloud/connections", async (c) => {
    const { uid, googleId } = c.get("user");
    const rows = await deps.store.of(uid);
    const available = await openServices(c);
    const used = inUse(rows);
    return c.json({
      // Google needs only its Allow screen then, so the website may offer it by itself.
      googleAccount: Boolean(googleId),
      available,
      canMove: mayMove(c, available),
      connections: rows.map((row) => ({
        service: row.service,
        id: row.connection_id,
        connectedAt: row.created_at,
        // The service ended the key: Connect again.
        ended: row.token === null,
        inUse: row === used,
        chosenAt: row.chosen_at,
      })),
    });
  });

  app.post("/cloud/start", async (c) => {
    const service = await serviceOf(c);
    if (!service) return c.json({ status: "invalid" }, 400);
    const on = await open(c, service);
    if (!on) return c.json(OFF, 503);
    // The website finishes on the redirect's own address, where the same sign-in is.
    const origin = c.req.header("origin")!;
    if (
      isSiteOrigin(origin) &&
      origin !== new URL(on.client.redirectUri).origin
    )
      return c.json({ status: "refused" }, 403);
    const { uid, googleId } = c.get("user");
    const state = newCode();
    const verifier = newCode();
    const kept = await deps.store.start({
      stateHash: await hashCode(state),
      uid,
      service,
      platform: c.get("platform"),
      verifier,
      now: now(),
    });
    if (!kept) return c.json({ status: "limited" }, 429);
    const platform = c.get("platform");
    const marked = platform === "web" ? state : `${platform}.${state}`;
    return c.json({ url: await on.ask.allowUrl(marked, verifier, googleId) });
  });

  app.post("/cloud/finish", async (c) => {
    if (!(await openServices(c)).length) return c.json(OFF, 503);
    const { state, code } = await bodyOf(c);
    const secret =
      typeof state === "string" ? STATE_PATTERN.exec(state)?.[1] : undefined;
    if (!secret || typeof code !== "string" || !code || code.length > 2048)
      return c.json({ status: "invalid" }, 400);
    const { uid } = c.get("user");
    const at = now();
    // Unknown, used, too old and someone else's all get the same answer.
    const started = await deps.store.use(
      await hashCode(secret),
      uid,
      c.get("platform"),
      at,
    );
    if (!started) return c.json({ status: "invalid" }, 400);
    const service = started.service as Service;
    const on = await open(c, service);
    if (!on) return c.json(OFF, 503);
    let got: Awaited<ReturnType<CloudProvider["connect"]>>;
    try {
      got = await on.ask.connect(code, started.verifier);
    } catch (error) {
      console.warn("cloud finish:", (error as Error).message);
      return c.json({ status: "failed" }, 502);
    }
    if (got === "not_allowed") return c.json({ status: "not_allowed" }, 400);
    const { key, account } = got;
    const before = (await deps.store.of(uid)).find(
      (row) => row.service === service,
    );
    const row = {
      uid,
      service,
      connection_id: await connectionId(uid, service, account),
      account_tag: await on.vault.tag(`${service}|${account}`),
      token: await on.vault.seal(key, placeOf(uid, service)),
    };
    await deps.store.put(row, at);
    // The key it had is cancelled: always at Dropbox, but at Google that would end the new one of the same account too.
    if (before && (!on.ask.endsAll || before.account_tag !== row.account_tag))
      await cancel(deps, before);
    return c.json({ connection: { service, id: row.connection_id } });
  });

  app.post("/cloud/token", async (c) => {
    const service = await serviceOf(c);
    if (!service) return c.json({ status: "invalid" }, 400);
    const on = await open(c, service);
    if (!on) return c.json(OFF, 503);
    const { uid } = c.get("user");
    const row = (await deps.store.of(uid)).find(
      (item) => item.service === service,
    );
    if (!row) return c.json({ status: "not_connected" }, 404);
    const place = placeOf(uid, service);
    const key = row.token && (await on.vault.open(row.token, place));
    if (!key) return c.json({ status: "ended" }, 409);
    if (!(await deps.store.count(uid, service, now())))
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
        // A device whose folder belongs to another connection stops before it calls the service.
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

  app.post("/cloud/use", async (c) => {
    const { service } = await bodyOf(c);
    if (!isService(service)) return c.json({ status: "invalid" }, 400);
    if (!(await open(c, service))) return c.json(OFF, 503);
    const { uid } = c.get("user");
    const row = (await deps.store.of(uid)).find(
      (item) => item.service === service,
    );
    if (!row) return c.json({ status: "not_connected" }, 404);
    if (row.token === null) return c.json({ status: "ended" }, 409);
    await deps.store.choose(uid, service, now());
    return c.json({ status: "ok" });
  });

  app.post("/cloud/disconnect", async (c) => {
    const { service } = await bodyOf(c);
    if (service !== undefined && !isService(service))
      return c.json({ status: "invalid" }, 400);
    return c.json(await disconnect(deps, c.get("user").uid, service));
  });

  app.all("/cloud/*", (c) => c.json({ error: "Not found." }, 404));
  return app;
}

/**
 * Every build, the first App Store one too, posts /free/credits/refund with `account_deleted` just before an account
 * goes. Its connections go then as well, before that route's own checks, which stop at most accounts.
 */
export async function forgetDeletedAccount(
  request: Request,
  deps: KeyDeps & Pick<CloudDeps, "verify">,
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
  const site = origins.find(isSiteOrigin);
  const settings = (
    platforms: unknown,
    everyone: unknown,
    idValue: unknown,
    secretValue: unknown,
  ): ServiceSettings => {
    const id = String(idValue ?? "").trim();
    const secret = String(secretValue ?? "").trim();
    return {
      platforms: listOf(platforms),
      everyone: everyone === "true",
      client:
        id && secret && site
          ? { id, secret, redirectUri: `${site}/files/connect` }
          : null,
    };
  };
  return {
    store: new CloudConnections(db),
    verify,
    origins,
    staff: listOf(env.STAFF_UIDS),
    move:
      env.CLOUD_MOVE === "everyone" || env.CLOUD_MOVE === "staff"
        ? env.CLOUD_MOVE
        : undefined,
    ...settings(
      env.CLOUD_SYNC,
      env.CLOUD_SYNC_EVERYONE,
      env.GOOGLE_DRIVE_CLIENT_ID,
      env.GOOGLE_DRIVE_CLIENT_SECRET,
    ),
    dropbox: settings(
      env.CLOUD_SYNC_DROPBOX,
      env.CLOUD_SYNC_DROPBOX_EVERYONE,
      env.DROPBOX_APP_KEY,
      env.DROPBOX_APP_SECRET,
    ),
    vault: () => vaultFrom(String(env.CLOUD_TOKEN_KEY ?? "")),
  };
}
