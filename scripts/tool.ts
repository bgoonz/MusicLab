/**
 * Edit the owner's (staff) tools from a Claude Code session without AI credits: pull a tool's file,
 * change it by hand, push it back as a new version. How to use it: docs/features/operations/edit-tools-with-claude-code.md.
 *
 *   npm run tool -- list
 *   npm run tool -- pull <tool id, or part of its id or title>
 *   npm run tool -- diff <tool>
 *   npm run tool -- push <tool> -m "what changed" [--publish | --no-publish]
 *
 * Every push is a LIVE data change: it needs Bryan's OK naming the tool, each time.
 *
 * Credentials: the script signs in with the `firebase login` that `scripts/deploy.mjs` already uses.
 * firebase-tools' own modules load the stored login and attach the access token to each request, so
 * this script never reads, prints or stores a token. Requests made with Google account (IAM)
 * credentials don't go through firestore.rules, so the script enforces the rules that matter itself:
 * only tools owned by staff (the admins firestore.rules names: the owner's email plus
 * admin/config.adminEmails, looked up to their Firebase uids), never a changed manifest id, never over
 * a newer live version (the tool document's updateTime is a precondition of the write).
 *
 * A push saves the new version the way the app saves an AI change (useToolVersions, `review`): beside
 * the version it replaces, with `replaces` naming it, so the Workshop shows "Keep change / Undo". The
 * Community copy, when it is the version that was current, moves to the new version (title,
 * description, tool, version; the publisher's name, tags, picture and publish date stay). One entry
 * goes to the admin audit log (adminLog). The tool document, the new version, the Community copy and
 * the log entry are one atomic commit.
 *
 * With FIRESTORE_EMULATOR_HOST (and FIREBASE_AUTH_EMULATOR_HOST) set it talks to the emulators
 * instead, which is how scripts/tool.test.ts runs.
 */
import {
  parseToolFile,
  serializeToolFile,
  type Tool,
} from "@practice-lab/protocol";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const SITE = "https://practicelabmusic.com";

// ---------- Transport: the live APIs through firebase-tools' login, or the emulators ----------

export interface Response {
  status: number;
  body: any;
}

export interface Transport {
  /** Firestore REST v1, path from `/v1/projects/...`. */
  firestore(
    method: "GET" | "POST" | "PATCH",
    path: string,
    body?: unknown,
  ): Promise<Response>;
  /** Identity Toolkit (Firebase Auth admin) v1, path from `/v1/projects/...`. */
  auth(method: "POST", path: string, body?: unknown): Promise<Response>;
  /** Who is acting, for the audit log: the signed-in Google account's email. */
  who: string;
  /** "live" or "emulator", for messages. */
  where: string;
}

/** The emulators: `Bearer owner` is the emulator's admin, which also skips the rules. */
export function emulatorTransport(who = "emulator@example.test"): Transport {
  const fs = process.env.FIRESTORE_EMULATOR_HOST;
  const auth = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if (!fs) throw new Error("FIRESTORE_EMULATOR_HOST isn't set.");
  const call = async (
    url: string,
    method: string,
    body?: unknown,
  ): Promise<Response> => {
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: "Bearer owner",
        "Content-Type": "application/json",
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : {} };
  };
  return {
    firestore: (method, path, body) =>
      call(`http://${fs}${path}`, method, body),
    auth: (method, path, body) => {
      if (!auth) throw new Error("FIREBASE_AUTH_EMULATOR_HOST isn't set.");
      return call(
        `http://${auth}/identitytoolkit.googleapis.com${path}`,
        method,
        body,
      );
    },
    who,
    where: "emulator",
  };
}

/**
 * The live project, signed in with the stored `firebase login` (the account firebase-tools would use
 * in this folder). The token stays inside firebase-tools: its apiv2 client adds it to each request.
 */
export async function liveTransport(): Promise<Transport> {
  const require = createRequire(import.meta.url);
  // firebase-tools' debug log would echo request and response bodies; nothing here needs it.
  require("firebase-tools/lib/logger").logger.silent = true;
  const authLib = require("firebase-tools/lib/auth");
  const { requireAuth } = require("firebase-tools/lib/requireAuth");
  const { Client } = require("firebase-tools/lib/apiv2");
  const account = authLib.selectAccount(undefined, ROOT);
  if (!account?.user?.email)
    throw new Error(
      "Not signed in to Firebase. Bryan runs `npx firebase login` once in his own terminal.",
    );
  const options: Record<string, unknown> = { projectRoot: ROOT };
  authLib.setActiveAccount(options, account);
  await requireAuth(options);
  const client = (urlPrefix: string) =>
    new Client({ urlPrefix, apiVersion: "" });
  const firestore = client("https://firestore.googleapis.com");
  const identity = client("https://identitytoolkit.googleapis.com");
  const call = async (
    c: any,
    method: string,
    path: string,
    body?: unknown,
  ): Promise<Response> => {
    const res = await c.request({
      method,
      path,
      ...(body === undefined ? {} : { body }),
      resolveOnHTTPError: true,
    });
    return { status: res.status, body: res.body ?? {} };
  };
  return {
    firestore: (method, path, body) => call(firestore, method, path, body),
    auth: (method, path, body) => call(identity, method, path, body),
    who: String(account.user.email),
    where: "live",
  };
}

// ---------- Firestore REST values ----------

type Fields = Record<string, any>;

export function toValue(value: unknown): any {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number")
    // As the JS SDK stores numbers: safe integers as integers, the rest as doubles.
    return Number.isSafeInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  if (Array.isArray(value))
    return { arrayValue: { values: value.map(toValue) } };
  if (typeof value === "object")
    return { mapValue: { fields: toFields(value as object) } };
  throw new Error(`Can't store a ${typeof value}.`);
}

export function toFields(object: object): Fields {
  return Object.fromEntries(
    Object.entries(object)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, toValue(v)]),
  );
}

export function fromValue(value: any): unknown {
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("booleanValue" in value) return value.booleanValue;
  if ("nullValue" in value) return null;
  if ("timestampValue" in value) return Date.parse(value.timestampValue);
  if ("arrayValue" in value)
    return (value.arrayValue.values ?? []).map(fromValue);
  if ("mapValue" in value) return fromFields(value.mapValue.fields ?? {});
  return null;
}

export const fromFields = (fields: Fields): any =>
  Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fromValue(v)]));

// ---------- Records (see apps/web/src/services/tools/tools.ts and community.ts) ----------

interface ToolRecord {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: string;
  createdAt: number;
  updatedAt: number;
  currentVersionId: string;
  versionCount: number;
  deletedAt?: number;
}

interface ToolVersionRecord {
  id: string;
  toolId: string;
  number: number;
  label: string;
  kind: string;
  tool: Tool;
  createdAt: number;
  replaces?: string;
}

interface Doc<T> {
  data: T;
  name: string;
  updateTime: string;
}

/** Same as publishedId in apps/web/src/services/community/community.ts. */
export const publishedId = (ownerId: string, toolId: string) =>
  `${ownerId
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 10)
    .toLowerCase()}-${toolId}`;

/** Same as reviewBase in apps/web/src/services/tools/tools.ts: the version a waiting change would replace. */
export function reviewBase(
  versions: ToolVersionRecord[],
  current: ToolVersionRecord | null,
) {
  if (!current || versions.length < 2) return null;
  const named = current.replaces
    ? versions.find((v) => v.id === current.replaces)
    : undefined;
  if (named) return named;
  const others = versions.filter((v) => v.id !== current.id);
  return others.length
    ? others.reduce((a, b) => (b.number > a.number ? b : a))
    : null;
}

/** A Firestore-style auto id (20 letters and digits). */
function autoId() {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(randomBytes(20), (b) => chars[b % chars.length]).join("");
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * A tool file with its manifest keys in the schema's order. Firestore hands map keys back in any
 * order, so without this two reads of the same version would differ.
 */
export function toolFile(tool: Tool): string {
  try {
    return serializeToolFile(parseToolFile(serializeToolFile(tool)));
  } catch {
    return serializeToolFile(tool);
  }
}

const sha = (text: string) => createHash("sha256").update(text).digest("hex");

export class ToolEditError extends Error {}

// ---------- The store: what list, pull, diff and push do ----------

export interface Pulled {
  project: string;
  uid: string;
  toolId: string;
  title: string;
  versionId: string;
  versionNumber: number;
  pulledAt: number;
  /** Hash of the file as pulled, to tell whether it was edited. */
  sha: string;
}

export interface ListedTool {
  uid: string;
  id: string;
  title: string;
  versionNumber: number | null;
  updatedAt: number;
  published: number | null;
  deleted: boolean;
}

export class ToolStore {
  readonly base: string;
  #staff: Promise<string[]> | null = null;

  constructor(
    readonly t: Transport,
    readonly project: string,
    /** Where pulled files go (git-ignored). */
    readonly dir = join(ROOT, ".tool-edits"),
    /** firestore.rules, for the owner's email. */
    readonly rulesPath = join(ROOT, "firestore.rules"),
  ) {
    this.base = `/v1/projects/${project}/databases/(default)/documents`;
  }

  async #get<T>(path: string): Promise<Doc<T> | null> {
    const res = await this.t.firestore("GET", `${this.base}/${path}`);
    if (res.status === 404) return null;
    if (res.status >= 400)
      throw new ToolEditError(`Reading ${path}: ${message(res)}`);
    return {
      data: fromFields(res.body.fields ?? {}) as T,
      name: res.body.name,
      updateTime: res.body.updateTime,
    };
  }

  async #list<T>(path: string): Promise<Doc<T>[]> {
    const out: Doc<T>[] = [];
    let token = "";
    do {
      const res = await this.t.firestore(
        "GET",
        `${this.base}/${path}?pageSize=300${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`,
      );
      if (res.status >= 400)
        throw new ToolEditError(`Listing ${path}: ${message(res)}`);
      for (const d of res.body.documents ?? [])
        out.push({
          data: fromFields(d.fields ?? {}) as T,
          name: d.name,
          updateTime: d.updateTime,
        });
      token = res.body.nextPageToken ?? "";
    } while (token);
    return out;
  }

  /** Staff: the admins firestore.rules lets in (the owner's email, admin/config.adminEmails), as uids. */
  staffUids(): Promise<string[]> {
    this.#staff ??= (async () => {
      const rules = readFileSync(this.rulesPath, "utf8");
      const owner = /request\.auth\.token\.email == '([^']+)'/.exec(rules)?.[1];
      const config = await this.#get<{ adminEmails?: string[] }>(
        "admin/config",
      );
      const emails = [
        ...new Set(
          [owner, ...(config?.data.adminEmails ?? [])].filter(Boolean),
        ),
      ] as string[];
      if (!emails.length)
        throw new ToolEditError(
          "No admin emails found in firestore.rules or admin/config.",
        );
      const res = await this.t.auth(
        "POST",
        `/v1/projects/${this.project}/accounts:lookup`,
        { email: emails },
      );
      if (res.status >= 400)
        throw new ToolEditError(
          `Looking up the staff accounts: ${message(res)}`,
        );
      const uids = (res.body.users ?? []).map(
        (u: { localId: string }) => u.localId,
      );
      if (!uids.length)
        throw new ToolEditError("None of the admin emails has an account.");
      return uids;
    })();
    return this.#staff;
  }

  /** Every staff tool, deleted ones too (marked), newest first. */
  async list(): Promise<ListedTool[]> {
    const out: ListedTool[] = [];
    for (const uid of await this.staffUids()) {
      for (const { data } of await this.#list<ToolRecord>(
        `users/${uid}/tools`,
      )) {
        const [published, version] = await Promise.all([
          this.#get<{ version: number; ownerId: string }>(
            `community/${publishedId(uid, data.id)}`,
          ),
          this.#get<ToolVersionRecord>(
            `users/${uid}/tools/${data.id}/versions/${data.currentVersionId}`,
          ),
        ]);
        out.push({
          uid,
          id: data.id,
          title: data.title,
          versionNumber: version?.data.number ?? null,
          updatedAt: data.updatedAt,
          published:
            published && published.data.ownerId === uid
              ? published.data.version
              : null,
          deleted: data.deletedAt !== undefined,
        });
      }
    }
    return out.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  /** One staff tool, by exact id, or a unique match on its id or title. */
  async find(query: string): Promise<ListedTool> {
    return pick(await this.list(), query, (t) => [t.id, t.title], "staff tool");
  }

  #paths(toolId: string) {
    return {
      html: join(this.dir, `${toolId}.html`),
      meta: join(this.dir, `${toolId}.json`),
    };
  }

  /** What has been pulled into the folder. */
  pulled(): Pulled[] {
    if (!existsSync(this.dir)) return [];
    return readdirSync(this.dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => JSON.parse(readFileSync(join(this.dir, f), "utf8")) as Pulled)
      .filter((p) => p.project === this.project);
  }

  /** A pulled tool, by id or a unique match on its id or title. */
  local(query: string): Pulled {
    return pick(
      this.pulled(),
      query,
      (p) => [p.toolId, p.title],
      "pulled tool (run pull first)",
    );
  }

  async #current(uid: string, toolId: string) {
    const record = await this.#get<ToolRecord>(`users/${uid}/tools/${toolId}`);
    if (!record) throw new ToolEditError(`Tool ${toolId} doesn't exist.`);
    const version = await this.#get<ToolVersionRecord>(
      `users/${uid}/tools/${toolId}/versions/${record.data.currentVersionId}`,
    );
    if (!version)
      throw new ToolEditError(`Tool ${toolId} has no current version.`);
    return { record, version };
  }

  /** Write the current version to <dir>/<id>.html (and what was pulled to <id>.json). */
  async pull(query: string, { force = false } = {}) {
    const found = await this.find(query);
    if (found.deleted)
      throw new ToolEditError(
        `${found.title} is in Recently deleted; restore it in the app first.`,
      );
    const paths = this.#paths(found.id);
    if (!force && existsSync(paths.html) && existsSync(paths.meta)) {
      const before = JSON.parse(readFileSync(paths.meta, "utf8")) as Pulled;
      if (sha(readFileSync(paths.html, "utf8")) !== before.sha)
        throw new ToolEditError(
          `${paths.html} has edits that weren't pushed. Push them, or pull with --force to throw them away.`,
        );
    }
    const { record, version } = await this.#current(found.uid, found.id);
    const file = toolFile(version.data.tool);
    const pulled: Pulled = {
      project: this.project,
      uid: found.uid,
      toolId: found.id,
      title: record.data.title,
      versionId: version.data.id,
      versionNumber: version.data.number,
      pulledAt: Date.now(),
      sha: sha(file),
    };
    mkdirSync(this.dir, { recursive: true });
    writeFileSync(paths.html, file);
    writeFileSync(paths.meta, `${JSON.stringify(pulled, null, 2)}\n`);
    return { file: paths.html, pulled };
  }

  /** The live current version and the local file, and whether the live one moved on since the pull. */
  async compare(query: string) {
    const pulled = this.local(query);
    const { version } = await this.#current(pulled.uid, pulled.toolId);
    const paths = this.#paths(pulled.toolId);
    return {
      pulled,
      path: paths.html,
      live: toolFile(version.data.tool),
      liveVersion: version.data.number,
      local: readFileSync(paths.html, "utf8"),
      liveChanged: version.data.id !== pulled.versionId,
    };
  }

  /**
   * Save the edited file as a new version (see the header). `publish`: undefined moves the Community
   * copy only when it was the current version; true moves it anyway; false leaves it.
   */
  async push(
    query: string,
    note: string,
    { publish }: { publish?: boolean } = {},
  ) {
    note = note.trim();
    if (!note) throw new ToolEditError('Say what changed: -m "…".');
    const pulled = this.local(query);
    const paths = this.#paths(pulled.toolId);
    const source = readFileSync(paths.html, "utf8");
    if (sha(source) === pulled.sha)
      throw new ToolEditError("Nothing to push: the file is as it was pulled.");
    let edited: Tool;
    try {
      edited = parseToolFile(source);
    } catch (e) {
      throw new ToolEditError(
        `The file isn't a valid tool: ${(e as Error).message}`,
      );
    }
    if (edited.manifest.id !== pulled.toolId)
      throw new ToolEditError(
        `The manifest id changed (${pulled.toolId} → ${edited.manifest.id}); put it back.`,
      );
    if (!(await this.staffUids()).includes(pulled.uid))
      throw new ToolEditError("That tool isn't owned by a staff account.");

    const uid = pulled.uid;
    const toolPath = `users/${uid}/tools/${pulled.toolId}`;
    const record = await this.#get<ToolRecord>(toolPath);
    if (!record)
      throw new ToolEditError(`Tool ${pulled.toolId} doesn't exist any more.`);
    if (record.data.ownerId !== uid)
      throw new ToolEditError("The tool's owner doesn't match.");
    if (record.data.deletedAt !== undefined)
      throw new ToolEditError(
        `${record.data.title} is in Recently deleted; restore it in the app first.`,
      );
    if (record.data.currentVersionId !== pulled.versionId)
      throw new ToolEditError(
        `${record.data.title} changed in the app since the pull (it's on another version now). Pull again and redo the edit.`,
      );

    const versions = (
      await this.#list<ToolVersionRecord>(`${toolPath}/versions`)
    ).map((d) => d.data);
    const current =
      versions.find((v) => v.id === record.data.currentVersionId) ?? null;
    // As the app saves an AI change: beside the version it replaces, or joining a change already waiting.
    const replaces =
      reviewBase(versions, current)?.id ?? record.data.currentVersionId;

    const now = Date.now();
    const number = (record.data.versionCount ?? 0) + 1;
    const tool: Tool = {
      ...edited,
      manifest: { ...edited.manifest, version: number },
    };
    const versionId = autoId();
    const version: ToolVersionRecord = {
      id: versionId,
      toolId: pulled.toolId,
      number,
      label: `Edited with Claude Code: ${note}`.slice(0, 500),
      kind: "edited",
      tool,
      createdAt: now,
      replaces,
    };
    const recordUpdate = {
      title: tool.manifest.title,
      description: tool.manifest.description,
      category: tool.manifest.category,
      updatedAt: now,
      currentVersionId: versionId,
      versionCount: number,
    };

    const docName = (path: string) =>
      `projects/${this.project}/databases/(default)/documents/${path}`;
    const writes: unknown[] = [
      {
        update: {
          name: docName(`${toolPath}/versions/${versionId}`),
          fields: toFields(version),
        },
        currentDocument: { exists: false },
      },
      {
        update: { name: docName(toolPath), fields: toFields(recordUpdate) },
        updateMask: { fieldPaths: Object.keys(recordUpdate) },
        // Refuses the whole commit if the tool changed after it was read just now.
        currentDocument: { updateTime: record.updateTime },
      },
    ];

    const entry = await this.#get<{ ownerId: string; version: number }>(
      `community/${publishedId(uid, pulled.toolId)}`,
    );
    const ours = entry && entry.data.ownerId === uid ? entry : null;
    const movePublished =
      ours !== null && (publish ?? ours.data.version === current?.number);
    if (movePublished) {
      const update = {
        version: number,
        title: tool.manifest.title,
        description: tool.manifest.description,
        tool,
        updatedAt: now,
      };
      writes.push({
        update: { name: ours!.name, fields: toFields(update) },
        updateMask: { fieldPaths: Object.keys(update) },
        currentDocument: { updateTime: ours!.updateTime },
      });
    }

    const log = {
      action: "Edited a tool with Claude Code",
      target: tool.manifest.title.slice(0, 200),
      detail:
        `${note} (version ${number}${movePublished ? ", Community copy updated" : ""})`.slice(
          0,
          300,
        ),
      by: this.t.who,
      at: now,
    };
    writes.push({
      update: { name: docName(`adminLog/${autoId()}`), fields: toFields(log) },
      currentDocument: { exists: false },
    });

    const res = await this.t.firestore("POST", `${this.base}:commit`, {
      writes,
    });
    if (res.status >= 400) {
      if (
        res.status === 409 ||
        /FAILED_PRECONDITION|ABORTED/.test(JSON.stringify(res.body))
      )
        throw new ToolEditError(
          `${tool.manifest.title} changed while saving. Pull again and redo the edit.`,
        );
      throw new ToolEditError(`Saving: ${message(res)}`);
    }

    // The local copy now matches the new version.
    const file = toolFile(tool);
    writeFileSync(paths.html, file);
    const next: Pulled = {
      ...pulled,
      title: tool.manifest.title,
      versionId,
      versionNumber: number,
      pulledAt: now,
      sha: sha(file),
    };
    writeFileSync(paths.meta, `${JSON.stringify(next, null, 2)}\n`);
    return {
      versionId,
      number,
      replaces,
      published: ours ? (movePublished ? number : ours.data.version) : null,
      publishedMoved: movePublished,
    };
  }

  /**
   * Move the Community copy to the tool's current version, as the app's "Publish version N instead"
   * does, without a new edit. Only for a tool that is already published, by its staff owner.
   */
  async publish(query: string) {
    const pulled = this.local(query);
    if (!(await this.staffUids()).includes(pulled.uid))
      throw new ToolEditError("That tool isn't owned by a staff account.");
    const uid = pulled.uid;
    const toolPath = `users/${uid}/tools/${pulled.toolId}`;
    const record = await this.#get<ToolRecord>(toolPath);
    if (!record || record.data.ownerId !== uid)
      throw new ToolEditError(`Tool ${pulled.toolId} isn't there any more.`);
    if (record.data.deletedAt !== undefined)
      throw new ToolEditError(
        `${record.data.title} is in Recently deleted; restore it in the app first.`,
      );
    const versions = (
      await this.#list<ToolVersionRecord>(`${toolPath}/versions`)
    ).map((d) => d.data);
    const current = versions.find((v) => v.id === record.data.currentVersionId);
    if (!current)
      throw new ToolEditError(`${record.data.title} has no current version.`);
    const entry = await this.#get<{ ownerId: string; version: number }>(
      `community/${publishedId(uid, pulled.toolId)}`,
    );
    if (!entry || entry.data.ownerId !== uid)
      throw new ToolEditError(
        `${record.data.title} isn't published; publish it from the app first.`,
      );
    if (entry.data.version === current.number)
      return { number: current.number, moved: false };

    const now = Date.now();
    const tool = current.tool;
    const update = {
      version: current.number,
      title: tool.manifest.title,
      description: tool.manifest.description,
      tool,
      updatedAt: now,
    };
    const docName = (path: string) =>
      `projects/${this.project}/databases/(default)/documents/${path}`;
    const log = {
      action: "Published a tool version with Claude Code",
      target: tool.manifest.title.slice(0, 200),
      detail: `Community copy moved from version ${entry.data.version} to ${current.number}`,
      by: this.t.who,
      at: now,
    };
    const writes: unknown[] = [
      {
        update: { name: entry.name, fields: toFields(update) },
        updateMask: { fieldPaths: Object.keys(update) },
        currentDocument: { updateTime: entry.updateTime },
      },
      {
        update: {
          name: docName(`adminLog/${autoId()}`),
          fields: toFields(log),
        },
        currentDocument: { exists: false },
      },
    ];
    const res = await this.t.firestore("POST", `${this.base}:commit`, {
      writes,
    });
    if (res.status >= 400)
      throw new ToolEditError(`Publishing: ${message(res)}`);
    return { number: current.number, moved: true, from: entry.data.version };
  }
}

function message(res: Response) {
  return `${res.status} ${res.body?.error?.message ?? JSON.stringify(res.body).slice(0, 300)}`;
}

function pick<T>(
  items: T[],
  query: string,
  keys: (item: T) => string[],
  what: string,
): T {
  const q = query.trim().toLowerCase();
  if (!q) throw new ToolEditError(`Name a ${what}.`);
  const exact = items.filter((i) =>
    keys(i).some((k) => k.toLowerCase() === q || slug(k) === slug(q)),
  );
  if (exact.length === 1) return exact[0]!;
  const partial = exact.length
    ? exact
    : items.filter((i) => keys(i).some((k) => slug(k).includes(slug(q))));
  if (partial.length === 1) return partial[0]!;
  if (!partial.length)
    throw new ToolEditError(`No ${what} matches "${query}".`);
  throw new ToolEditError(
    `"${query}" matches ${partial.length}: ${partial.map((i) => keys(i)[0]).join(", ")}. Use the id.`,
  );
}

// ---------- Command line ----------

const USAGE = `Usage:
  npm run tool -- list
  npm run tool -- pull <tool> [--force]
  npm run tool -- diff <tool>
  npm run tool -- push <tool> -m "what changed" [--publish | --no-publish]
  npm run tool -- publish <tool>   (Community copy to the current version)
<tool> is a tool id, or a unique part of its id or title.`;

/** The flags each command takes. */
const FLAGS: Record<string, string[]> = {
  list: [],
  pull: ["--force"],
  diff: [],
  push: ["--publish", "--no-publish"],
  publish: [],
};

/** The command line's parts. An unknown flag is an error: a push must never ignore a mistyped --no-publish. */
export function parseCommand(argv: string[]) {
  const [command = "", ...rest] = argv;
  const flags = new Set<string>();
  const words: string[] = [];
  let note = "";
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]!;
    if (arg === "-m" && command === "push") {
      note = rest[++i] ?? "";
      if (note.startsWith("--"))
        throw new ToolEditError(`-m needs what changed, not ${note}.`);
    } else if (/^-./.test(arg)) {
      if (command in FLAGS && !FLAGS[command]!.includes(arg))
        throw new ToolEditError(`${command} doesn't take ${arg}.\n${USAGE}`);
      flags.add(arg);
    } else words.push(arg);
  }
  return { command, query: words.join(" "), note, flags };
}

async function main(argv: string[]) {
  const { command, query, note, flags } = parseCommand(argv);
  if (!(command in FLAGS)) {
    console.log(USAGE);
    process.exit(command ? 1 : 0);
  }

  const emulated = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
  const project = emulated
    ? (process.env.GCLOUD_PROJECT ?? "demo-practice-lab")
    : JSON.parse(readFileSync(join(ROOT, "deploy.json"), "utf8"))
        .firebaseProject;
  const transport = emulated ? emulatorTransport() : await liveTransport();
  const store = new ToolStore(transport, project);

  if (command === "list") {
    const tools = await store.list();
    console.log(`${tools.length} staff tools (${transport.where}):`);
    for (const t of tools)
      console.log(
        `  ${t.id}  "${t.title}"  v${t.versionNumber ?? "?"}` +
          `${t.published !== null ? `  published v${t.published}` : ""}${t.deleted ? "  [Recently deleted]" : ""}`,
      );
    return;
  }
  if (command === "pull") {
    const { file, pulled } = await store.pull(query, {
      force: flags.has("--force"),
    });
    console.log(
      `Pulled "${pulled.title}" version ${pulled.versionNumber} to ${file}`,
    );
    return;
  }
  if (command === "diff") {
    const c = await store.compare(query);
    if (c.liveChanged)
      console.log(
        `Note: the live tool moved on to version ${c.liveVersion} since the pull (version ${c.pulled.versionNumber}); a push will be refused.`,
      );
    const livePath = join(tmpdir(), `live-${c.pulled.toolId}.html`);
    writeFileSync(livePath, c.live);
    try {
      execFileSync(
        "git",
        ["--no-pager", "diff", "--no-index", "--", livePath, c.path],
        { stdio: "inherit" },
      );
      console.log("No differences from the live version.");
    } catch {
      // git diff exits 1 when the files differ; it has printed the diff.
    }
    return;
  }
  if (command === "publish") {
    const pulled = store.local(query);
    const r = await store.publish(query);
    console.log(
      r.moved
        ? `Community copy of "${pulled.title}" moved from version ${r.from} to ${r.number} (${transport.where}).`
        : `Community copy of "${pulled.title}" already shows version ${r.number}.`,
    );
    return;
  }
  if (command === "push") {
    if (flags.has("--publish") && flags.has("--no-publish"))
      throw new ToolEditError("Pick --publish or --no-publish.");
    const publish = flags.has("--publish")
      ? true
      : flags.has("--no-publish")
        ? false
        : undefined;
    const pulled = store.local(query);
    const r = await store.push(query, note, { publish });
    console.log(
      `Saved "${pulled.title}" as version ${r.number} (${transport.where}).`,
    );
    console.log(
      r.published === null
        ? "Not published to the Community."
        : r.publishedMoved
          ? `Community copy now shows version ${r.number}.`
          : `Community copy left on version ${r.published} (it wasn't the current version; --publish moves it).`,
    );
    console.log(
      `Open it: ${SITE}/t/${pulled.toolId}/edit (Keep change / Undo is at the top of the Workshop).`,
    );
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(import.meta.filename)
) {
  main(process.argv.slice(2)).catch((e: unknown) => {
    console.error(e instanceof ToolEditError ? e.message : e);
    process.exit(1);
  });
}
