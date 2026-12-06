import { isPublishedToolAvailable } from "../../../../templates/feature-flags";
import type { Category, Tool } from "@practice-lab/protocol";
import type { Firestore } from "firebase/firestore";
import { openDB, type IDBPDatabase } from "idb";
import type { AppUser } from "./auth";
import { showableImage, type ToolRecord, type ToolVersionRecord } from "./tools";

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
   * community card image, and the page's image in search results (served by the Worker at
   * /community-image/{id}.jpg). Tools from templates and older tools have none.
   */
  image?: string;
  publishedAt: number;
  updatedAt: number;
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
export const publishedId = (ownerId: string, toolId: string) => `${ownerId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10).toLowerCase()}-${toolId}`;
/** A short public name from an account name: the first name only. */
export const publicName = (user: AppUser) => (user.isGuest ? "Guest" : user.name.split(/\s+/)[0]!.slice(0, 40) || "Musician");

export interface CommunityRepository {
  /** Where published tools and reviews are kept, for the page to explain. */
  readonly scope: "everyone" | "device";
  /** Whether this user can publish and review (accounts need to be signed in). */
  canWrite(user: AppUser): boolean;
  list(): Promise<PublishedTool[]>;
  get(id: string): Promise<PublishedTool | null>;
  publish(entry: Omit<PublishedTool, "publishedAt" | "updatedAt">): Promise<PublishedTool>;
  unpublish(id: string): Promise<void>;
  summary(toolKey: string): Promise<RatingSummary>;
  reviews(toolKey: string, limit?: number): Promise<Review[]>;
  saveReview(review: Omit<Review, "id" | "createdAt" | "updatedAt">): Promise<Review>;
  removeReview(toolKey: string, uid: string): Promise<void>;
  report(input: { publishedId: string; reporterId: string; reason: string }): Promise<void>;
  /** Unpublish everything this person published and delete their reviews. */
  removeAllBy(uid: string): Promise<void>;
}

export function checkRating(rating: number) {
  if (!Number.isInteger(rating) || rating < 1 || rating > RATING_MAX) throw new Error(`Ratings are whole numbers from 1 to ${RATING_MAX}.`);
}

function summarize(reviews: Review[]): RatingSummary {
  if (!reviews.length) return { average: null, count: 0 };
  return { average: reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length, count: reviews.length };
}

/**
 * Where a published tool's picture is served as a real .jpg (the Worker reads it from the entry), for
 * og:image and structured data; undefined when this build has no Worker.
 */
export function communityImageUrl(id: string, api: string = (import.meta.env.VITE_FREE_API ?? "").replace(/\/$/, "")) {
  return api ? `${api}/community-image/${encodeURIComponent(id)}.jpg` : undefined;
}

/** Publishing the same version again without a picture keeps the one it had. */
function keepImage<T extends { version: number; image?: string }>(entry: T, existing: PublishedTool | null): T {
  return !entry.image && existing?.image && existing.version === entry.version ? { ...entry, image: existing.image } : entry;
}

// ---------- Firestore: shared with everyone ----------

export class FirestoreCommunity implements CommunityRepository {
  readonly scope = "everyone" as const;
  constructor(private readonly loadDb: () => Promise<Firestore>) {}

  canWrite(user: AppUser) {
    return !user.isGuest;
  }

  async list() {
    const [db, { getDocs, query, collection, orderBy, limit }] = await Promise.all([this.loadDb(), import("firebase/firestore")]);
    const snapshot = await getDocs(query(collection(db, "community"), orderBy("updatedAt", "desc"), limit(200)));
    return snapshot.docs.filter((doc) => isPublishedToolAvailable(doc.id)).map((doc) => doc.data() as PublishedTool);
  }

  async get(id: string) {
    if (!isPublishedToolAvailable(id)) return null;
    const [db, { getDoc, doc }] = await Promise.all([this.loadDb(), import("firebase/firestore")]);
    const snapshot = await getDoc(doc(db, "community", id));
    return snapshot.exists() ? (snapshot.data() as PublishedTool) : null;
  }

  async publish(entry: Omit<PublishedTool, "publishedAt" | "updatedAt">) {
    const [db, { setDoc, doc }] = await Promise.all([this.loadDb(), import("firebase/firestore")]);
    const existing = await this.get(entry.id);
    const now = Date.now();
    const saved: PublishedTool = { ...keepImage(entry, existing), publishedAt: existing?.publishedAt ?? now, updatedAt: now };
    await setDoc(doc(db, "community", entry.id), saved);
    return saved;
  }

  async unpublish(id: string) {
    const [db, { deleteDoc, doc }] = await Promise.all([this.loadDb(), import("firebase/firestore")]);
    await deleteDoc(doc(db, "community", id));
  }

  async summary(toolKey: string) {
    const [db, { getAggregateFromServer, query, collection, where, average, count }] = await Promise.all([this.loadDb(), import("firebase/firestore")]);
    const result = await getAggregateFromServer(query(collection(db, "reviews"), where("toolKey", "==", toolKey)), {
      average: average("rating"),
      count: count(),
    });
    const data = result.data();
    return { average: data.count ? data.average : null, count: data.count };
  }

  async reviews(toolKey: string, limit = 20) {
    const [db, { getDocs, query, collection, where, orderBy, limit: limitTo }] = await Promise.all([this.loadDb(), import("firebase/firestore")]);
    const snapshot = await getDocs(query(collection(db, "reviews"), where("toolKey", "==", toolKey), orderBy("updatedAt", "desc"), limitTo(limit)));
    return snapshot.docs.map((d) => d.data() as Review);
  }

  async saveReview(input: Omit<Review, "id" | "createdAt" | "updatedAt">) {
    const [db, { getDoc, doc, setDoc }] = await Promise.all([this.loadDb(), import("firebase/firestore")]);
    checkRating(input.rating);
    const id = reviewId(input.toolKey, input.uid);
    const existing = await getDoc(doc(db, "reviews", id));
    const now = Date.now();
    const review: Review = { ...input, text: input.text.trim().slice(0, REVIEW_MAX_CHARS), id, createdAt: existing.exists() ? (existing.data() as Review).createdAt : now, updatedAt: now };
    await setDoc(doc(db, "reviews", id), review);
    return review;
  }

  async removeReview(toolKey: string, uid: string) {
    const [db, { deleteDoc, doc }] = await Promise.all([this.loadDb(), import("firebase/firestore")]);
    await deleteDoc(doc(db, "reviews", reviewId(toolKey, uid)));
  }

  async report(input: { publishedId: string; reporterId: string; reason: string }) {
    const [db, { setDoc, doc, collection }] = await Promise.all([this.loadDb(), import("firebase/firestore")]);
    await setDoc(doc(collection(db, "reports")), { ...input, reason: input.reason.slice(0, 500), createdAt: Date.now(), status: "open" });
  }

  async removeAllBy(uid: string) {
    const [db, { getDocs, query, collection, where, deleteDoc }] = await Promise.all([this.loadDb(), import("firebase/firestore")]);
    const [published, reviews] = await Promise.all([
      getDocs(query(collection(db, "community"), where("ownerId", "==", uid))),
      getDocs(query(collection(db, "reviews"), where("uid", "==", uid))),
    ]);
    for (const d of [...published.docs, ...reviews.docs]) await deleteDoc(d.ref);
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
        db.createObjectStore("reviews", { keyPath: "id" }).createIndex("byTool", "toolKey");
        db.createObjectStore("reports", { autoIncrement: true });
      },
    });
  }

  canWrite() {
    return true;
  }

  async list() {
    return ((await (await this.#db).getAll("community")) as PublishedTool[])
      .filter(({ id }) => isPublishedToolAvailable(id))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async get(id: string) {
    if (!isPublishedToolAvailable(id)) return null;
    return ((await (await this.#db).get("community", id)) as PublishedTool | undefined) ?? null;
  }

  async publish(entry: Omit<PublishedTool, "publishedAt" | "updatedAt">) {
    const existing = await this.get(entry.id);
    const now = Date.now();
    const saved: PublishedTool = { ...keepImage(entry, existing), publishedAt: existing?.publishedAt ?? now, updatedAt: now };
    await (await this.#db).put("community", saved);
    return saved;
  }

  async unpublish(id: string) {
    await (await this.#db).delete("community", id);
  }

  async #all(toolKey: string) {
    return (await (await this.#db).getAllFromIndex("reviews", "byTool", toolKey)) as Review[];
  }

  async summary(toolKey: string) {
    return summarize(await this.#all(toolKey));
  }

  async reviews(toolKey: string, limit = 20) {
    return (await this.#all(toolKey)).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, limit);
  }

  async saveReview(input: Omit<Review, "id" | "createdAt" | "updatedAt">) {
    checkRating(input.rating);
    const id = reviewId(input.toolKey, input.uid);
    const existing = (await (await this.#db).get("reviews", id)) as Review | undefined;
    const now = Date.now();
    const review: Review = { ...input, text: input.text.trim().slice(0, REVIEW_MAX_CHARS), id, createdAt: existing?.createdAt ?? now, updatedAt: now };
    await (await this.#db).put("reviews", review);
    return review;
  }

  async removeReview(toolKey: string, uid: string) {
    await (await this.#db).delete("reviews", reviewId(toolKey, uid));
  }

  async report(input: { publishedId: string; reporterId: string; reason: string }) {
    await (await this.#db).add("reports", { ...input, createdAt: Date.now() });
  }

  async removeAllBy(uid: string) {
    const db = await this.#db;
    for (const entry of (await db.getAll("community")) as PublishedTool[]) if (entry.ownerId === uid) await db.delete("community", entry.id);
    for (const review of (await db.getAll("reviews")) as Review[]) if (review.uid === uid) await db.delete("reviews", review.id);
  }
}

/** Ratings shown as "8.4". */
export const formatRating = (value: number | null) => (value === null ? "–" : (Math.round(value * 10) / 10).toFixed(1));

/** Publish (or republish) one version of a tool the user built, under the name they chose. */
/** Instruments and levels a publisher can tag a tool with; empty means any. */
export const INSTRUMENTS = ["piano and keys", "guitar", "bass", "voice", "strings", "winds and brass", "drums and percussion"] as const;
export const LEVELS = ["beginner", "intermediate", "advanced"] as const;

/**
 * Published tools that look like what someone is about to build: each word of the request found in
 * a tool's title, description or category scores, title words twice. Best first, at most `limit`.
 */
export function suggestPublished(tools: PublishedTool[], request: string, limit = 3): PublishedTool[] {
  const STOP = new Set(["a", "an", "the", "for", "with", "and", "or", "to", "of", "in", "on", "my", "me", "i", "that", "it", "is", "tool", "practice", "app", "make", "build", "want"]);
  const words = [...new Set(request.toLowerCase().split(/[^a-z0-9#♭♯]+/).filter((w) => w.length > 1 && !STOP.has(w)))];
  if (!words.length) return [];
  const scored = tools.map((tool) => {
    const title = tool.title.toLowerCase();
    const rest = `${tool.description} ${tool.category} ${tool.instrument ?? ""}`.toLowerCase();
    const score = words.reduce((sum, word) => sum + (title.includes(word) ? 2 : rest.includes(word) ? 1 : 0), 0);
    return { tool, score };
  });
  const needed = Math.max(2, Math.ceil(words.length / 2));
  return scored.filter((s) => s.score >= needed).sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.tool);
}

export function publishVersion(community: CommunityRepository, user: AppUser, record: ToolRecord, version: ToolVersionRecord, name = publicName(user), tags: { category?: Category; instrument?: string; level?: string } = {}) {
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
    ...(record.thumbnail?.versionId === version.id && showableImage(record.thumbnail.image) ? { image: record.thumbnail.image } : {}),
    tool: version.tool,
  });
}

/**
 * A picture just taken of your tool also goes to its community entry, if that entry is the same
 * version and has none yet (it was published before the picture was taken).
 */
export async function addPublishedImage(community: CommunityRepository, user: AppUser, toolId: string, versionNumber: number, image: string) {
  if (!community.canWrite(user) || !showableImage(image)) return;
  const entry = await community.get(publishedId(user.id, toolId));
  if (!entry || entry.ownerId !== user.id || entry.version !== versionNumber || entry.image) return;
  const { publishedAt: _publishedAt, updatedAt: _updatedAt, ...rest } = entry;
  await community.publish({ ...rest, image });
}

/**
 * The score "Top rated" sorts by: the average pulled towards a middling 6/10 by three imaginary
 * ratings, so one 10/10 doesn't outrank many 9s. Unrated tools come last.
 */
export function rankScore(summary: RatingSummary | undefined) {
  if (!summary?.count || summary.average === null) return -1;
  const PRIOR = 6;
  const WEIGHT = 3;
  return (summary.average * summary.count + PRIOR * WEIGHT) / (summary.count + WEIGHT);
}
