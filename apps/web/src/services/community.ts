import { isPublishedToolAvailable } from "../../../../templates/feature-flags";
import {
  apiFetch,
  CATEGORIES,
  ToolSchema,
  describeIssues,
  type Category,
  type Tool,
} from "@practice-lab/protocol";
import type { Firestore } from "firebase/firestore";
import { openDB, type IDBPDatabase } from "idb";
import type { AppUser } from "./auth";
import { z } from "zod";
import { afterStartup } from "./after-startup";
import { msg, t } from "../i18n";
import {
  DRAWING_MAX_CHARS,
  showableDrawing,
  showableImage,
  type ToolRecord,
  type ToolRepository,
  type ToolVersionRecord,
} from "./tools";

/**
 * The community: tools people chose to publish, and ratings out of 10 with short reviews for every
 * public tool (published ones and the built-in templates). Firestore when accounts exist
 * (community/{id}, reviews/{toolKey__uid}), or a catalog kept on this device otherwise.
 */

export interface PublishedTool {
  id: string;
  ownerId: string;
  /** The name the publisher chose to show. */
  ownerName: string;
  /** The publisher's own tool id, so republishing updates the same entry. */
  toolId: string;
  /** Which of the publisher's versions is public. */
  version: number;
  title: string;
  description: string;
  category: Category;
  /** Optional, chosen when publishing (phase 14): who it's for. */
  instrument?: string;
  level?: string;
  tool: Tool;
  /**
   * A picture of the tool (JPEG data: URL), from the publisher's card picture of this version: the
   * page's image in search results (served by the Worker at /community-image/{id}.jpg). Tools from
   * templates and older tools have none.
   */
  image?: string;
  /** The drawing on its Community card, as kept with the tool (ToolRecord.drawing); "" when its owner took it off. */
  drawing?: string;
  publishedAt: number;
  updatedAt: number;
}

/**
 * Instruments and levels a publisher can tag a tool with; empty means any. firestore.rules repeats
 * these lists (validPublished): change both.
 */
export const INSTRUMENTS = [
  "piano and keys",
  "guitar",
  "bass",
  "voice",
  "strings",
  "winds and brass",
  "drums and percussion",
] as const;
export const LEVELS = ["beginner", "intermediate", "advanced"] as const;

/** What the UI shows for a stored instrument or level (the stored value stays as it is). */
const TAG_LABELS: Record<string, string> = {
  "piano and keys": msg("piano and keys"),
  guitar: msg("guitar"),
  bass: msg("bass"),
  voice: msg("voice"),
  strings: msg("strings"),
  "winds and brass": msg("winds and brass"),
  "drums and percussion": msg("drums and percussion"),
  beginner: msg("beginner"),
  intermediate: msg("intermediate"),
  advanced: msg("advanced"),
};
export const tagLabel = (value: string): string => {
  const english = TAG_LABELS[value];
  return english ? t(english) : value;
};

/**
 * What a community entry must look like before the app shows it. Entries come from other people's
 * accounts, so one with the wrong shape (say `instrument: 7`) is dropped rather than crashing the
 * Community page for everyone (bug hunt AG).
 */
const PublishedToolSchema = z.object({
  id: z.string().min(1).max(200),
  ownerId: z.string().min(1).max(200),
  ownerName: z.string().max(40),
  toolId: z.string().min(1).max(100),
  version: z.number().int().min(1),
  title: z.string().max(80),
  description: z.string().max(300),
  category: z.enum(CATEGORIES),
  instrument: z.enum(INSTRUMENTS).optional(),
  level: z.enum(LEVELS).optional(),
  tool: ToolSchema,
  image: z.string().max(400_000).optional(),
  drawing: z.string().max(DRAWING_MAX_CHARS).optional(),
  publishedAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

/** The entry can't be published: its tool isn't a valid tool file, or something in it is too big. */
export class InvalidPublishError extends Error {
  constructor(readonly problem: string) {
    super(
      t(
        "This tool can't be published: its file isn't valid or is too big. Open it in the workshop, fix it and try again.",
      ),
    );
  }
}

/**
 * The check every publish passes before it's written, with or without the AI check (E2, Bryan 20 December
 * 2026): a valid tool file within the size limits. firestore.rules (validPublished, validTool) checks the
 * same for a write that didn't come through here.
 */
function checkedEntry(entry: PublishedTool): PublishedTool {
  const parsed = PublishedToolSchema.safeParse(entry);
  if (!parsed.success)
    throw new InvalidPublishError(describeIssues(parsed.error, "entry"));
  if (!parsed.data.tool.html.trim())
    throw new InvalidPublishError("tool.html: empty");
  return parsed.data;
}

/** How far ahead of this device's clock an entry's updatedAt may be before it's ignored. */
const FUTURE_SLACK_MS = 24 * 60 * 60 * 1000;

/**
 * A stored community entry, checked: null when it isn't a valid entry, its id doesn't match the
 * document's, or it claims to be updated in the future (which would pin it to the top of the list).
 */
export function parsePublished(
  id: string,
  data: unknown,
  now = Date.now(),
): PublishedTool | null {
  const parsed = PublishedToolSchema.safeParse(data);
  if (
    !parsed.success ||
    parsed.data.id !== id ||
    parsed.data.updatedAt > now + FUTURE_SLACK_MS
  )
    return null;
  return parsed.data;
}

/** Valid entries of a list, in order; bad ones are left out. */
export function validPublished(
  entries: { id: string; data: unknown }[],
  now = Date.now(),
): PublishedTool[] {
  return entries.flatMap(({ id, data }) => parsePublished(id, data, now) ?? []);
}

/**
 * What the Community list shows of an entry: everything but the tool itself and its picture. A whole
 * entry carries the tool's HTML (often 20 to 40 KB) and a picture (up to 400 KB); the list reads only
 * these fields, and the pictures of the cards on screen (pass 3, C2 and S-4).
 */
export type CommunityCard = Omit<PublishedTool, "tool" | "image" | "drawing">;

/** The fields a card is read with (Firestore field paths). */
export const CARD_FIELDS = [
  "id",
  "ownerId",
  "ownerName",
  "toolId",
  "version",
  "title",
  "description",
  "category",
  "instrument",
  "level",
  "publishedAt",
  "updatedAt",
] as const satisfies readonly (keyof CommunityCard)[];

const CardSchema = PublishedToolSchema.omit({
  tool: true,
  image: true,
  drawing: true,
});

/** A card, checked as parsePublished checks a whole entry; null when it isn't a valid one. */
export function parseCard(
  id: string,
  data: unknown,
  now = Date.now(),
): CommunityCard | null {
  const parsed = CardSchema.safeParse(data);
  if (
    !parsed.success ||
    parsed.data.id !== id ||
    parsed.data.updatedAt > now + FUTURE_SLACK_MS
  )
    return null;
  return parsed.data;
}

/** An entry as a card: without its tool and picture. */
export function asCard({
  tool: _tool,
  image: _image,
  drawing: _drawing,
  ...card
}: PublishedTool): CommunityCard {
  return card;
}

/** The most entries the list reads (newest first). */
export const LIST_LIMIT = 200;

/** A value from Firestore's REST API (https://firebase.google.com/docs/firestore/reference/rest/v1/Value) as plain data. */
export function fromRestValue(value: unknown): unknown {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) {
    const values = (v.arrayValue as { values?: unknown[] } | undefined)?.values;
    return (values ?? []).map(fromRestValue);
  }
  if ("mapValue" in v)
    return fromRestFields(
      (v.mapValue as { fields?: Record<string, unknown> } | undefined)?.fields,
    );
  return undefined;
}

export function fromRestFields(
  fields: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields ?? {})) {
    const plain = fromRestValue(value);
    if (plain !== undefined) out[key] = plain;
  }
  return out;
}

/** The document id at the end of a REST document name (".../documents/community/{id}"). */
const restDocId = (name: unknown) =>
  typeof name === "string" ? (name.split("/").pop() ?? "") : "";

/**
 * Where Firestore's REST API is, for reading public community data without the Firestore client (no
 * cache, no queue shared with the rest of the app). The Worker reads pictures the same way
 * (apps/worker/src/community/community-image.ts). `emulatorHost` is the live-lesson tests' emulators.
 */
export interface CommunityRest {
  projectId: string;
  emulatorHost?: string | null;
  fetch?: typeof fetch;
}

function restBase({ projectId, emulatorHost }: CommunityRest) {
  const origin = emulatorHost
    ? `http://${emulatorHost}:8080`
    : "https://firestore.googleapis.com";
  return `${origin}/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents`;
}

/** The newest entries' cards, by the REST API with a field mask: card fields only. */
export async function fetchCards(
  rest: CommunityRest,
  now = Date.now(),
): Promise<CommunityCard[]> {
  const answer = await apiFetch(
    "once",
    `${restBase(rest)}:runQuery`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "community" }],
          select: { fields: CARD_FIELDS.map((fieldPath) => ({ fieldPath })) },
          orderBy: [
            { field: { fieldPath: "updatedAt" }, direction: "DESCENDING" },
          ],
          limit: LIST_LIMIT,
        },
      }),
    },
    { fetch: rest.fetch, timeoutMs: 15_000 },
  );
  if (!answer.ok)
    throw new Error(`The community list answered ${answer.status}.`);
  const rows = (await answer.json()) as {
    document?: { name?: string; fields?: Record<string, unknown> };
  }[];
  return rows.flatMap(({ document }) => {
    if (!document) return [];
    const id = restDocId(document.name);
    if (!isPublishedToolAvailable(id)) return [];
    return parseCard(id, fromRestFields(document.fields), now) ?? [];
  });
}

/** The drawings of these entries, by the REST API with a field mask; entries with none are left out. */
export async function fetchDrawings(
  rest: CommunityRest,
  ids: readonly string[],
): Promise<Record<string, string>> {
  if (!ids.length) return {};
  const base = restBase(rest);
  const prefix = base.replace(/^https?:\/\/[^/]+\/v1\//, "");
  const answer = await apiFetch(
    "once",
    `${base}:batchGet`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        documents: ids.map((id) => `${prefix}/community/${id}`),
        mask: { fieldPaths: ["drawing"] },
      }),
    },
    { fetch: rest.fetch, timeoutMs: 15_000 },
  );
  if (!answer.ok) throw new Error(`The pictures answered ${answer.status}.`);
  const rows = (await answer.json()) as {
    found?: { name?: string; fields?: Record<string, unknown> };
  }[];
  const images: Record<string, string> = {};
  for (const { found } of rows) {
    if (!found) continue;
    const image = fromRestFields(found.fields).drawing;
    if (showableDrawing(image)) images[restDocId(found.name)] = image;
  }
  return images;
}

/**
 * For the admin's moderation lists: a valid entry as it is, or a bad one as a safe stand-in that
 * shows its id, so an admin can still find and unpublish it.
 */
export function forModeration(id: string, data: unknown): PublishedTool {
  const valid = parsePublished(id, data, Number.POSITIVE_INFINITY);
  if (valid) return valid;
  const raw = (data && typeof data === "object" ? data : {}) as Record<
    string,
    unknown
  >;
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const time = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value) ? value : 0;
  return {
    id,
    ownerId: text(raw.ownerId),
    ownerName: text(raw.ownerName).slice(0, 40) || "(unknown)",
    toolId: text(raw.toolId),
    version:
      typeof raw.version === "number" && Number.isFinite(raw.version)
        ? raw.version
        : 0,
    title: `(invalid entry) ${text(raw.title).slice(0, 80) || id}`,
    description: "",
    category: CATEGORIES[0],
    tool: {
      manifest: {
        id: "invalid",
        version: 1,
        sdkVersion: "0",
        title: "Invalid entry",
        description: "",
        category: CATEGORIES[0],
        permissions: [],
      },
      html: "",
    },
    publishedAt: time(raw.publishedAt),
    updatedAt: time(raw.updatedAt),
  };
}

export interface Review {
  id: string;
  /** "community:{publishedId}" or "template:{file}". */
  toolKey: string;
  uid: string;
  name: string;
  /** 1 to 10. */
  rating: number;
  text: string;
  createdAt: number;
  updatedAt: number;
}

export interface RatingSummary {
  average: number | null;
  count: number;
}

export const RATING_MAX = 10;
export const REVIEW_MAX_CHARS = 1000;
export const communityKey = (publishedId: string) => `community:${publishedId}`;
export const templateKey = (file: string) => `template:${file}`;
/** Posts are rated out of 10 like tools, in the same reviews collection. */
export const postKey = (postId: string) => `post:${postId}`;
export const reviewId = (toolKey: string, uid: string) => `${toolKey}__${uid}`;
/** One entry per publisher and tool, so publishing again updates it. */
/** Fewest words of its own (title, description and practice instructions) a tool needs to be offered to search engines. */
export const INDEXABLE_MIN_WORDS = 30;

/**
 * Whether a published tool's page may be indexed by search engines. A page with almost nothing written
 * about the tool (a bare title, a one-line description and no instructions) is thin content: it stays
 * public for people but is marked noindex and left out of the sitemap and llms.txt.
 */
export function searchIndexable(
  entry: Pick<PublishedTool, "title" | "description" | "tool">,
): boolean {
  const words = (text: string | undefined) =>
    (text ?? "").split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word))
      .length;
  if (words(entry.description) < 8) return false;
  return (
    words(entry.title) +
      words(entry.description) +
      words(entry.tool.manifest.instructions) >=
    INDEXABLE_MIN_WORDS
  );
}

/**
 * Who a Community entry belongs to once its publisher deleted their account: the entry stays up
 * (Bryan, 9 December) under this owner and name, and only admins can change or remove it.
 * firestore.rules repeats both values: change both.
 */
export const FORMER_OWNER_ID = "former-member";
export const FORMER_OWNER_NAME = "Former member";
export const isFormerMember = (entry: Pick<PublishedTool, "ownerId">) =>
  entry.ownerId === FORMER_OWNER_ID;

/** One card per creator and title. Former members can be different people. */
export function latestPublication(
  tool: CommunityCard,
  _index: number,
  all: CommunityCard[],
) {
  if (isFormerMember(tool)) return true;
  const title = tool.title.trim().toLowerCase();
  return !all.some(
    (other) =>
      other.updatedAt > tool.updatedAt &&
      other.ownerId === tool.ownerId &&
      other.title.trim().toLowerCase() === title,
  );
}

/** The version label of a copy added from the community, without "by (unknown)" when there's no name. */
export function addedFromCommunityLabel(
  entry: Pick<PublishedTool, "title" | "ownerId" | "ownerName">,
): string {
  const name = entry.ownerName?.trim();
  const by = isFormerMember(entry)
    ? " by a former member"
    : name && name !== "(unknown)"
      ? ` by ${name}`
      : "";
  return `Added from the community (${entry.title}${by})`;
}

/** The same entry without its publisher's name or uid (its id, and so its link, stays as it was). */
export function anonymized<T extends PublishedTool>(entry: T): T {
  return { ...entry, ownerId: FORMER_OWNER_ID, ownerName: FORMER_OWNER_NAME };
}

export const publishedId = (ownerId: string, toolId: string) =>
  `${ownerId
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 10)
    .toLowerCase()}-${toolId}`;
/** A short public name from an account name: the first name only. */
export const publicName = (user: AppUser) =>
  user.isGuest
    ? "Guest"
    : user.name.split(/\s+/)[0]!.slice(0, 40) || "Musician";

export interface CommunityRepository {
  /** Where published tools and reviews are kept, for the page to explain. */
  readonly scope: "everyone" | "device";
  /** Whether this user can publish and review (accounts need to be signed in). */
  canWrite(user: AppUser): boolean;
  list(): Promise<PublishedTool[]>;
  /** The Community list: the newest entries' cards (no tool, no picture), newest first. */
  cards(): Promise<CommunityCard[]>;
  /** The drawings of these entries (JPEG data: URLs); entries with none are left out. */
  drawings(ids: readonly string[]): Promise<Record<string, string>>;
  /** Every entry one person published (for the clean-up of entries whose tool is gone). */
  listBy(uid: string): Promise<PublishedTool[]>;
  get(id: string): Promise<PublishedTool | null>;
  publish(
    entry: Omit<PublishedTool, "publishedAt" | "updatedAt">,
  ): Promise<PublishedTool>;
  /** Put a drawing on an entry: your own, or any as an admin. Nothing else about it changes. */
  setDrawing(id: string, drawing: string): Promise<void>;
  unpublish(id: string): Promise<void>;
  summary(toolKey: string): Promise<RatingSummary>;
  reviews(toolKey: string, limit?: number): Promise<Review[]>;
  saveReview(
    review: Omit<Review, "id" | "createdAt" | "updatedAt">,
  ): Promise<Review>;
  removeReview(toolKey: string, uid: string): Promise<void>;
  /** Sends a report; the tool is then under review (out of search) until an admin dismisses it or unpublishes. */
  report(input: {
    publishedId: string;
    reporterId: string;
    reason: string;
  }): Promise<void>;
  /** Whether a report is waiting for an admin's review. */
  underReview(id: string): Promise<boolean>;
  /**
   * When an account is deleted: everything this person published stays up, anonymized (Former
   * member, no uid; ratings, tags and picture kept), and the reviews they wrote are deleted.
   */
  removeAllBy(uid: string): Promise<void>;
}

export function checkRating(rating: number) {
  if (!Number.isInteger(rating) || rating < 1 || rating > RATING_MAX)
    throw new Error(`Ratings are whole numbers from 1 to ${RATING_MAX}.`);
}

function summarize(reviews: Review[]): RatingSummary {
  if (!reviews.length) return { average: null, count: 0 };
  return {
    average: reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length,
    count: reviews.length,
  };
}

/**
 * Where a published tool's picture is served as a real .jpg (the Worker reads it from the entry), for
 * og:image and structured data; undefined when this build has no Worker.
 */
export function communityImageUrl(
  id: string,
  api: string = (import.meta.env.VITE_FREE_API ?? "").replace(/\/$/, ""),
) {
  return api
    ? `${api}/community-image/${encodeURIComponent(id)}.jpg`
    : undefined;
}

/** Publishing the same version again without a picture keeps the one it had; a drawing is kept for every version. */
function keepImage<
  T extends { version: number; image?: string; drawing?: string },
>(entry: T, existing: PublishedTool | null): T {
  return {
    ...entry,
    ...(!entry.image && existing?.image && existing.version === entry.version
      ? { image: existing.image }
      : {}),
    ...(entry.drawing === undefined && existing?.drawing !== undefined
      ? { drawing: existing.drawing }
      : {}),
  };
}

/** The showable drawings of these entries, by id. */
function picturesOf(entries: (PublishedTool | null)[]): Record<string, string> {
  const images: Record<string, string> = {};
  for (const entry of entries)
    if (entry && showableDrawing(entry.drawing))
      images[entry.id] = entry.drawing;
  return images;
}

// ---------- Firestore: shared with everyone ----------

export class FirestoreCommunity implements CommunityRepository {
  readonly scope = "everyone" as const;
  constructor(
    private readonly loadDb: () => Promise<Firestore>,
    /** Where the list reads cards and pictures without the Firestore client; without it, whole entries. */
    private readonly rest: CommunityRest | null = null,
  ) {}

  async cards() {
    if (this.rest) {
      try {
        return await fetchCards(this.rest);
      } catch {
        // The REST API refused or timed out: read whole entries through the client, as before.
      }
    }
    return (await this.list()).map(asCard);
  }

  async drawings(ids: readonly string[]) {
    if (this.rest) {
      try {
        return await fetchDrawings(this.rest, ids);
      } catch {
        // As above.
      }
    }
    const entries = await Promise.all(ids.map((id) => this.get(id)));
    return picturesOf(entries);
  }

  canWrite(user: AppUser) {
    return !user.isGuest;
  }

  async list() {
    const [db, { getDocs, query, collection, orderBy, limit }] =
      await Promise.all([this.loadDb(), import("firebase/firestore")]);
    const snapshot = await getDocs(
      query(
        collection(db, "community"),
        orderBy("updatedAt", "desc"),
        limit(LIST_LIMIT),
      ),
    );
    return validPublished(
      snapshot.docs
        .filter((doc) => isPublishedToolAvailable(doc.id))
        .map((doc) => ({ id: doc.id, data: doc.data() })),
    );
  }

  async listBy(uid: string) {
    const [db, { getDocs, query, collection, where }] = await Promise.all([
      this.loadDb(),
      import("firebase/firestore"),
    ]);
    const snapshot = await getDocs(
      query(collection(db, "community"), where("ownerId", "==", uid)),
    );
    return validPublished(
      snapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() })),
    );
  }

  async get(id: string) {
    if (!isPublishedToolAvailable(id)) return null;
    const [db, { getDoc, doc }] = await Promise.all([
      this.loadDb(),
      import("firebase/firestore"),
    ]);
    const snapshot = await getDoc(doc(db, "community", id));
    return snapshot.exists() ? parsePublished(id, snapshot.data()) : null;
  }

  async publish(entry: Omit<PublishedTool, "publishedAt" | "updatedAt">) {
    const [db, { setDoc, doc }] = await Promise.all([
      this.loadDb(),
      import("firebase/firestore"),
    ]);
    const existing = await this.get(entry.id);
    const now = Date.now();
    const saved = checkedEntry({
      ...keepImage(entry, existing),
      publishedAt: existing?.publishedAt ?? now,
      updatedAt: now,
    });
    await setDoc(doc(db, "community", entry.id), saved);
    return saved;
  }

  async unpublish(id: string) {
    const [db, { deleteDoc, doc }] = await Promise.all([
      this.loadDb(),
      import("firebase/firestore"),
    ]);
    await deleteDoc(doc(db, "community", id));
  }

  async setDrawing(id: string, drawing: string) {
    const [db, { updateDoc, doc }] = await Promise.all([
      this.loadDb(),
      import("firebase/firestore"),
    ]);
    await updateDoc(doc(db, "community", id), { drawing });
  }

  async summary(toolKey: string) {
    const [
      db,
      { getAggregateFromServer, query, collection, where, average, count },
    ] = await Promise.all([this.loadDb(), import("firebase/firestore")]);
    const result = await getAggregateFromServer(
      query(collection(db, "reviews"), where("toolKey", "==", toolKey)),
      {
        average: average("rating"),
        count: count(),
      },
    );
    const data = result.data();
    return { average: data.count ? data.average : null, count: data.count };
  }

  async reviews(toolKey: string, limit = 20) {
    const [db, { getDocs, query, collection, where, orderBy, limit: limitTo }] =
      await Promise.all([this.loadDb(), import("firebase/firestore")]);
    const snapshot = await getDocs(
      query(
        collection(db, "reviews"),
        where("toolKey", "==", toolKey),
        orderBy("updatedAt", "desc"),
        limitTo(limit),
      ),
    );
    return snapshot.docs.map((d) => d.data() as Review);
  }

  async saveReview(input: Omit<Review, "id" | "createdAt" | "updatedAt">) {
    const [db, { getDoc, doc, setDoc }] = await Promise.all([
      this.loadDb(),
      import("firebase/firestore"),
    ]);
    checkRating(input.rating);
    const id = reviewId(input.toolKey, input.uid);
    const existing = await getDoc(doc(db, "reviews", id));
    const now = Date.now();
    const review: Review = {
      ...input,
      text: input.text.trim().slice(0, REVIEW_MAX_CHARS),
      id,
      createdAt: existing.exists()
        ? (existing.data() as Review).createdAt
        : now,
      updatedAt: now,
    };
    await setDoc(doc(db, "reviews", id), review);
    return review;
  }

  async removeReview(toolKey: string, uid: string) {
    const [db, { deleteDoc, doc }] = await Promise.all([
      this.loadDb(),
      import("firebase/firestore"),
    ]);
    await deleteDoc(doc(db, "reviews", reviewId(toolKey, uid)));
  }

  async report(input: {
    publishedId: string;
    reporterId: string;
    reason: string;
  }) {
    const [db, { setDoc, doc, collection }] = await Promise.all([
      this.loadDb(),
      import("firebase/firestore"),
    ]);
    await setDoc(doc(collection(db, "reports")), {
      ...input,
      reason: input.reason.slice(0, 500),
      createdAt: Date.now(),
      status: "open",
    });
    // The first report marks the tool; for later ones the mark is already there and the rules refuse the write.
    await setDoc(doc(db, "underReview", input.publishedId), {
      publishedId: input.publishedId,
      since: Date.now(),
    }).catch(() => {});
  }

  async underReview(id: string) {
    const [db, { getDoc, doc }] = await Promise.all([
      this.loadDb(),
      import("firebase/firestore"),
    ]);
    return (await getDoc(doc(db, "underReview", id))).exists();
  }

  async removeAllBy(uid: string) {
    const [db, { getDocs, query, collection, where, deleteDoc, updateDoc }] =
      await Promise.all([this.loadDb(), import("firebase/firestore")]);
    const [published, reviews] = await Promise.all([
      getDocs(query(collection(db, "community"), where("ownerId", "==", uid))),
      getDocs(query(collection(db, "reviews"), where("uid", "==", uid))),
    ]);
    // Only these two fields change (firestore.rules allows exactly that): updatedAt stays, so the
    // tool keeps its place in the list.
    for (const d of published.docs)
      await updateDoc(d.ref, {
        ownerId: FORMER_OWNER_ID,
        ownerName: FORMER_OWNER_NAME,
      });
    // A review's id holds its writer's uid, so it can't be kept anonymously: it goes.
    for (const d of reviews.docs) await deleteDoc(d.ref);
  }
}

// ---------- this device only (no accounts configured, and tests) ----------

export class DeviceCommunity implements CommunityRepository {
  readonly scope = "device" as const;
  #db: Promise<IDBPDatabase>;

  constructor(name = "practice-lab-community") {
    this.#db = openDB(name, 1, {
      upgrade(db) {
        db.createObjectStore("community", { keyPath: "id" });
        db.createObjectStore("reviews", { keyPath: "id" }).createIndex(
          "byTool",
          "toolKey",
        );
        db.createObjectStore("reports", { autoIncrement: true });
      },
    });
  }

  canWrite() {
    return true;
  }

  async list() {
    const all = (await (await this.#db).getAll("community")) as {
      id: string;
    }[];
    return validPublished(
      all
        .filter(({ id }) => isPublishedToolAvailable(id))
        .map((data) => ({ id: data.id, data })),
    ).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async cards() {
    return (await this.list()).map(asCard);
  }

  async drawings(ids: readonly string[]) {
    return picturesOf(await Promise.all(ids.map((id) => this.get(id))));
  }

  async listBy(uid: string) {
    const all = (await (await this.#db).getAll("community")) as {
      id: string;
      ownerId?: unknown;
    }[];
    return validPublished(
      all
        .filter((data) => data.ownerId === uid)
        .map((data) => ({ id: data.id, data })),
    );
  }

  async get(id: string) {
    if (!isPublishedToolAvailable(id)) return null;
    const data: unknown = await (await this.#db).get("community", id);
    return data === undefined ? null : parsePublished(id, data);
  }

  async publish(entry: Omit<PublishedTool, "publishedAt" | "updatedAt">) {
    const existing = await this.get(entry.id);
    const now = Date.now();
    const saved = checkedEntry({
      ...keepImage(entry, existing),
      publishedAt: existing?.publishedAt ?? now,
      updatedAt: now,
    });
    await (await this.#db).put("community", saved);
    return saved;
  }

  async unpublish(id: string) {
    await (await this.#db).delete("community", id);
  }

  async setDrawing(id: string, drawing: string) {
    const entry = await this.get(id);
    if (entry) await (await this.#db).put("community", { ...entry, drawing });
  }

  async #all(toolKey: string) {
    return (await (
      await this.#db
    ).getAllFromIndex("reviews", "byTool", toolKey)) as Review[];
  }

  async summary(toolKey: string) {
    return summarize(await this.#all(toolKey));
  }

  async reviews(toolKey: string, limit = 20) {
    return (await this.#all(toolKey))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, limit);
  }

  async saveReview(input: Omit<Review, "id" | "createdAt" | "updatedAt">) {
    checkRating(input.rating);
    const id = reviewId(input.toolKey, input.uid);
    const existing = (await (await this.#db).get("reviews", id)) as
      | Review
      | undefined;
    const now = Date.now();
    const review: Review = {
      ...input,
      text: input.text.trim().slice(0, REVIEW_MAX_CHARS),
      id,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await (await this.#db).put("reviews", review);
    return review;
  }

  async removeReview(toolKey: string, uid: string) {
    await (await this.#db).delete("reviews", reviewId(toolKey, uid));
  }

  async report(input: {
    publishedId: string;
    reporterId: string;
    reason: string;
  }) {
    await (await this.#db).add("reports", { ...input, createdAt: Date.now() });
  }

  async underReview(id: string) {
    // Nobody reviews reports kept on this device, so a reported tool stays under review here.
    return (
      (await (await this.#db).getAll("reports")) as { publishedId: string }[]
    ).some((r) => r.publishedId === id);
  }

  async removeAllBy(uid: string) {
    const db = await this.#db;
    for (const entry of (await db.getAll("community")) as PublishedTool[])
      if (entry.ownerId === uid) await db.put("community", anonymized(entry));
    for (const review of (await db.getAll("reviews")) as Review[])
      if (review.uid === uid) await db.delete("reviews", review.id);
  }
}

/** Ratings shown as "8.4". */
export const formatRating = (value: number | null) =>
  value === null ? "–" : (Math.round(value * 10) / 10).toFixed(1);

/**
 * Published tools that look like what someone is about to build: each word of the request found in
 * a tool's title, description or category scores, title words twice. Best first, at most `limit`.
 */
export function suggestPublished(
  tools: PublishedTool[],
  request: string,
  limit = 3,
): PublishedTool[] {
  const STOP = new Set([
    "a",
    "an",
    "the",
    "for",
    "with",
    "and",
    "or",
    "to",
    "of",
    "in",
    "on",
    "my",
    "me",
    "i",
    "that",
    "it",
    "is",
    "tool",
    "practice",
    "app",
    "make",
    "build",
    "want",
  ]);
  const words = [
    ...new Set(
      request
        .toLowerCase()
        .split(/[^a-z0-9#♭♯]+/)
        .filter((w) => w.length > 1 && !STOP.has(w)),
    ),
  ];
  if (!words.length) return [];
  const scored = tools.map((tool) => {
    const title = tool.title.toLowerCase();
    const rest =
      `${tool.description} ${tool.category} ${tool.instrument ?? ""}`.toLowerCase();
    const score = words.reduce(
      (sum, word) =>
        sum + (title.includes(word) ? 2 : rest.includes(word) ? 1 : 0),
      0,
    );
    return { tool, score };
  });
  const needed = Math.max(2, Math.ceil(words.length / 2));
  return scored
    .filter((s) => s.score >= needed)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.tool);
}

/** Publish (or republish) one version of a tool the user built, under the name they chose. */
export function publishVersion(
  community: CommunityRepository,
  user: AppUser,
  record: ToolRecord,
  version: ToolVersionRecord,
  name = publicName(user),
  tags: { category?: Category; instrument?: string; level?: string } = {},
) {
  return community.publish({
    id: publishedId(user.id, record.id),
    ownerId: user.id,
    ownerName: name.trim().slice(0, 40) || publicName(user),
    toolId: record.id,
    version: version.number,
    title: version.tool.manifest.title,
    description: version.tool.manifest.description,
    category: tags.category ?? version.tool.manifest.category,
    ...(tags.instrument ? { instrument: tags.instrument } : {}),
    ...(tags.level ? { level: tags.level } : {}),
    // The card picture, if the tool has one of this very version.
    ...(record.thumbnail?.versionId === version.id &&
    showableImage(record.thumbnail.image)
      ? { image: record.thumbnail.image }
      : {}),
    ...(record.drawing === "" || showableDrawing(record.drawing)
      ? { drawing: record.drawing }
      : {}),
    tool: version.tool,
  });
}

/**
 * A picture just taken of your tool also goes to its community entry, if that entry is the same
 * version and has none yet (it was published before the picture was taken).
 */
export async function addPublishedImage(
  community: CommunityRepository,
  user: AppUser,
  toolId: string,
  versionNumber: number,
  image: string,
) {
  if (!community.canWrite(user) || !showableImage(image)) return;
  const entry = await community.get(publishedId(user.id, toolId));
  if (
    !entry ||
    entry.ownerId !== user.id ||
    entry.version !== versionNumber ||
    entry.image
  )
    return;
  const { publishedAt: _publishedAt, updatedAt: _updatedAt, ...rest } = entry;
  await community.publish({ ...rest, image });
}

/**
 * Deleting one of your tools takes its community entry off too: its card, its /community/<id> page,
 * search and the sitemap (the next build's prerender lists only entries that exist). Ratings stay in
 * reviews/ and copies people added to their libraries stay theirs. True when there was one to remove.
 */
export async function unpublishTool(
  community: CommunityRepository,
  uid: string,
  toolId: string,
): Promise<boolean> {
  const id = publishedId(uid, toolId);
  const entry = await community.get(id);
  if (!entry || entry.ownerId !== uid) return false;
  await community.unpublish(id);
  return true;
}

/**
 * Your community entries whose tool isn't in your library any more (deleted for good, or waiting in
 * Recently deleted). Only the owner can tell, since a library is private.
 */
export function orphanedEntries(
  published: readonly PublishedTool[],
  uid: string,
  libraryToolIds: Iterable<string>,
): PublishedTool[] {
  const have = new Set(libraryToolIds);
  return published.filter(
    (entry) => entry.ownerId === uid && !have.has(entry.toolId),
  );
}

/** What the orphan clean-up needs from a library: one tool by id, deleted ones included. */
export type ToolLookup = Pick<ToolRepository, "get" | "getFromServer">;

/**
 * Whether the tool behind one of your entries is gone: deleted for good, or waiting in Recently
 * deleted. A synced library is asked on the server (`getFromServer`, which rejects when it can't be
 * reached): Firestore answers from its cache offline, and a cache that hasn't got a new tool yet would
 * unpublish it (bug hunt P). A shared community is never cleaned up from a library kept on this device.
 * Null means "can't tell": leave the entry alone.
 */
async function toolIsGone(
  community: CommunityRepository,
  tools: ToolLookup,
  toolId: string,
): Promise<boolean | null> {
  let record: ToolRecord | null;
  if (tools.getFromServer) record = await tools.getFromServer(toolId);
  else if (community.scope === "device")
    record = await tools.get(toolId, { includeDeleted: true });
  else return null;
  return !record || record.deletedAt !== undefined;
}

/**
 * Take the signed-in owner's community entries whose tool is gone out of the community, without
 * asking: a tool you deleted must not stay public (Bryan, 8 December). Tools deleted before deleting
 * unpublished (before app 2200850d) left such entries behind. Returns the ids taken off.
 *
 * It reads only your own entries (most people have none, and then it stops there) and, for each, that
 * one tool. It used to read the whole library from the server, every tool with its picture of up to
 * 400 KB, on the way into Community: on a phone that held Firestore up for half a minute (pass 3, C2;
 * docs/plans/community-a1.md). Offline, or when the server can't be reached, it does nothing; an error
 * stops it with the rest left as they were.
 */
export async function unpublishOrphans(
  community: CommunityRepository,
  user: AppUser,
  tools: ToolLookup,
): Promise<string[]> {
  if (!community.canWrite(user)) return [];
  if (typeof navigator !== "undefined" && navigator.onLine === false) return [];
  const mine = (await community.listBy(user.id)).filter(
    (entry) => entry.ownerId === user.id,
  );
  const removed: string[] = [];
  for (const entry of mine) {
    if ((await toolIsGone(community, tools, entry.toolId)) !== true) continue;
    await community.unpublish(entry.id);
    removed.push(entry.id);
  }
  return removed;
}

/**
 * Your own entry, on its page, when its original isn't in your library: checked on the server and
 * taken out of the community if the tool is really gone. True when it was taken out.
 */
export async function unpublishIfGone(
  community: CommunityRepository,
  user: AppUser,
  tools: ToolLookup,
  entry: Pick<PublishedTool, "id" | "ownerId" | "toolId">,
): Promise<boolean> {
  if (!community.canWrite(user) || entry.ownerId !== user.id) return false;
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    return false;
  if ((await toolIsGone(community, tools, entry.toolId)) !== true) return false;
  await community.unpublish(entry.id);
  return true;
}

/** The clean-up runs at most once a day per person on a device: it only catches entries left behind. */
export const SWEEP_EVERY_MS = 24 * 60 * 60 * 1000;
const sweptKey = (key: string) => `practice-lab:orphan-sweep:${key}`;

type SweepStorage = Pick<Storage, "getItem" | "setItem">;

function localStore(): SweepStorage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

const sweeps = new Map<string, Promise<string[]>>();

/**
 * unpublishOrphans at most once a day per person (Community, the library and Your tools all ask),
 * started only once the page is on screen and the browser is idle, so it never holds up a page. A
 * failed sweep is tried again on the next page that asks.
 */
export function sweepOrphansOnce(
  community: CommunityRepository,
  user: AppUser,
  tools: ToolLookup,
  {
    storage = localStore(),
    now = Date.now,
    later = afterStartup,
  }: {
    storage?: SweepStorage | null;
    now?: () => number;
    later?: (task: () => void) => unknown;
  } = {},
): Promise<string[]> {
  if (!community.canWrite(user)) return Promise.resolve([]);
  const key = `${community.scope}:${user.id}`;
  let sweep = sweeps.get(key);
  if (sweep) return sweep;
  let last = 0;
  try {
    last = Number(storage?.getItem(sweptKey(key)) ?? 0) || 0;
  } catch {
    // No storage: sweep once per app load, as before.
  }
  if (now() - last < SWEEP_EVERY_MS) return Promise.resolve([]);
  sweep = new Promise<string[]>((resolve, reject) => {
    later(() => {
      unpublishOrphans(community, user, tools).then((removed) => {
        try {
          storage?.setItem(sweptKey(key), String(now()));
        } catch {
          // Best effort.
        }
        resolve(removed);
      }, reject);
    });
  }).catch((error: unknown) => {
    sweeps.delete(key);
    throw error;
  });
  sweeps.set(key, sweep);
  return sweep;
}

/**
 * The score "Top rated" sorts by: the average pulled towards a middling 6/10 by three imaginary
 * ratings, so one 10/10 doesn't outrank many 9s. Unrated tools come last.
 */
export function rankScore(summary: RatingSummary | undefined) {
  if (!summary?.count || summary.average === null) return -1;
  const PRIOR = 6;
  const WEIGHT = 3;
  return (
    (summary.average * summary.count + PRIOR * WEIGHT) /
    (summary.count + WEIGHT)
  );
}
