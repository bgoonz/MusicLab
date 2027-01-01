import { intlLocale, t } from "../../i18n";
import { isPublishedToolAvailable } from "../../../../../templates/feature-flags";
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
  where,
  writeBatch,
  type Firestore,
  type Transaction,
} from "firebase/firestore";
import { youtubeVideoId } from "@practice-lab/protocol";
import { known, needConnection } from "../firestore/queued-write";
import { explainedWrite, sendPublic } from "./public-write";
import { deleteInBatches, inBatches } from "../firestore/batch-writes";
import {
  FORMER_OWNER_ID,
  validPublished,
  type PublishedTool,
} from "./community";

/**
 * Public musician profiles (phase 15), separate from the private account record in users/{uid}.
 *
 * - publicProfiles/{uid}: what the musician chose to show.
 * - usernames/{username}: { uid }, so a username belongs to one account. Claiming a new name and
 *   releasing the old one happen in one transaction.
 * - usernameStamps/{uid}: { at, free }, when the account last took a name; it stays when the profile is
 *   deleted, so making the profile again waits like a rename (B-3). The rules check all three agree.
 *
 * Practice statistics are never part of a profile.
 */

export const LEVELS = [
  "beginner",
  "intermediate",
  "advanced",
  "professional",
] as const;
export type Level = (typeof LEVELS)[number];

export interface PublicProfile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  instruments: string[];
  level: Level | null;
  city: string;
  links: string[];
  /** When the username last changed (not set by the first one): renames wait USERNAME_COOLDOWN_DAYS. */
  usernameChangedAt?: number;
  createdAt: number;
  updatedAt: number;
}

/** Days between username changes, so a name people link to doesn't keep moving. */
export const USERNAME_COOLDOWN_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

/** When a name taken at `at` may change again, as a date ("January 15, 2027"). */
function cooldownEnd(at: number): string {
  return new Date(at + USERNAME_COOLDOWN_DAYS * DAY).toLocaleDateString(
    intlLocale(),
    { month: "long", day: "numeric", year: "numeric" },
  );
}

/** Why the username can't change from `previous` yet, or null when it can (or isn't changing). */
export function renameProblem(
  previous: Pick<PublicProfile, "username" | "usernameChangedAt"> | null,
  username: string,
  now = Date.now(),
): string | null {
  if (
    !previous ||
    previous.username === username ||
    !previous.usernameChangedAt
  )
    return null;
  if (now >= previous.usernameChangedAt + USERNAME_COOLDOWN_DAYS * DAY)
    return null;
  return `You changed your username recently. You can change it again on ${cooldownEnd(previous.usernameChangedAt)}.`;
}

/**
 * B-3 (16 December 2026): usernameStamps/{uid}, when the account last took a username (`at`) and
 * whether its one free change is unused (`free`, true only for a first profile). It outlives the
 * profile, so deleting a profile and making it again doesn't skip the 30-day wait.
 */
export interface UsernameStamp {
  at: number;
  free: boolean;
}

/** Why the account can't take a new name yet by its stamp (`making`: a profile made again), or null. */
export function stampProblem(
  stamp: UsernameStamp | null,
  making: boolean,
  now = Date.now(),
): string | null {
  if (!stamp || stamp.free || now >= stamp.at + USERNAME_COOLDOWN_DAYS * DAY)
    return null;
  return making
    ? `You changed your username recently. You can make your profile again on ${cooldownEnd(stamp.at)}.`
    : `You changed your username recently. You can change it again on ${cooldownEnd(stamp.at)}.`;
}

export const PROFILE_LIMITS = {
  displayName: 60,
  bio: 600,
  instrument: 30,
  instruments: 6,
  city: 60,
  link: 200,
  links: 4,
} as const;

/**
 * At least three lowercase letters or digits with single dashes or underscores between them, 24 characters in
 * all: as firestore.rules' validUsername counts them ("a-b" is two).
 */
export const USERNAME = /^(?=.{3,24}$)[a-z0-9](?:[a-z0-9]|[-_][a-z0-9]){2,23}$/;
const RESERVED = new Set([
  "admin",
  "settings",
  "community",
  "discover",
  "practice",
  "templates",
  "lessons",
  "calendar",
  "about",
  "support",
  "help",
  "practicelab",
  "practice-lab",
  "me",
  "new",
]);

export function usernameProblem(name: string): string | null {
  if (!USERNAME.test(name))
    return "Use 3–24 lowercase letters or digits; dashes and underscores are fine in the middle.";
  if (RESERVED.has(name)) return "That name is reserved.";
  return null;
}

/** A hostname safe to show for a public profile link, or null when the value is not an https URL. */
export function publicLinkHost(link: string): string | null {
  try {
    const url = new URL(link);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      !url.hostname
    )
      return null;
    return url.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** Something the musician can put right themselves, in words shown as they are (explainError has none for it). */
export class ProfileProblem extends Error {}

/** The links typed, one per word; an address typed without its "https://" gets it. */
export function typedLinks(text: string): string[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((link) =>
      /^[\p{L}\d-]+(\.[\p{L}\d-]+)+(?=[/?#]|$)/u.test(link)
        ? `https://${link}`
        : link.replace(/^https:/i, "https:"),
    );
}

/** Why these links can't all be shown, or null: cleanProfile would leave some out without a word. */
export function linksProblem(links: readonly string[]): string | null {
  const refused = links.find(
    (link) =>
      !link.startsWith("https://") ||
      !publicLinkHost(link) ||
      link.length > PROFILE_LIMITS.link,
  );
  if (refused !== undefined)
    return refused.length > PROFILE_LIMITS.link
      ? `A link can be up to ${PROFILE_LIMITS.link} characters long.`
      : `"${refused}" can't be shown. A link looks like https://youtube.com/@you.`;
  return links.length > PROFILE_LIMITS.links
    ? `Up to ${PROFILE_LIMITS.links} links can be shown. Take ${links.length - PROFILE_LIMITS.links} out.`
    : null;
}

/** The instruments as a profile keeps them, each once. */
const tidyInstruments = (instruments: readonly string[]) => [
  ...new Set(
    instruments
      .map((i) => i.trim().slice(0, PROFILE_LIMITS.instrument).toLowerCase())
      .filter(Boolean),
  ),
];

/** Why these instruments can't all be shown, or null. */
export function instrumentsProblem(
  instruments: readonly string[],
): string | null {
  const over = tidyInstruments(instruments).length - PROFILE_LIMITS.instruments;
  return over > 0
    ? `Up to ${PROFILE_LIMITS.instruments} instruments can be shown. Take ${over} out.`
    : null;
}

/** Tidy what the musician typed into a profile that fits the limits. */
export function cleanProfile(
  input: Omit<PublicProfile, "createdAt" | "updatedAt">,
): Omit<PublicProfile, "createdAt" | "updatedAt"> {
  const trim = (text: string, max: number) => text.trim().slice(0, max);
  return {
    uid: input.uid,
    username: input.username.trim().toLowerCase(),
    displayName: trim(input.displayName, PROFILE_LIMITS.displayName),
    bio: trim(input.bio, PROFILE_LIMITS.bio),
    instruments: tidyInstruments(input.instruments).slice(
      0,
      PROFILE_LIMITS.instruments,
    ),
    level:
      input.level && (LEVELS as readonly string[]).includes(input.level)
        ? input.level
        : null,
    city: trim(input.city, PROFILE_LIMITS.city),
    links: input.links
      .map((l) => trim(l, PROFILE_LIMITS.link))
      .filter((l) => /^https:\/\/[^\s]+$/.test(l))
      .slice(0, PROFILE_LIMITS.links),
  };
}

export async function getProfileByUid(
  db: Firestore,
  uid: string,
): Promise<PublicProfile | null> {
  const snapshot = await getDoc(doc(db, "publicProfiles", uid));
  return snapshot.exists() ? (snapshot.data() as PublicProfile) : null;
}

export async function getProfileByUsername(
  db: Firestore,
  username: string,
): Promise<PublicProfile | null> {
  const owner = await getDoc(doc(db, "usernames", username.toLowerCase()));
  if (!owner.exists()) return null;
  return getProfileByUid(db, (owner.data() as { uid: string }).uid);
}

type ProfileFields = Omit<PublicProfile, "createdAt" | "updatedAt">;

/** The profile was deleted since the page read it: saving the form would make it again. */
export class ProfileGoneError extends ProfileProblem {
  constructor() {
    super(
      t(
        "Your profile was deleted in another tab or on another device, so nothing was saved. Reload the page to make a new one.",
      ),
    );
  }
}

/** What was changed since `opened`, over the profile as it is stored now. */
function overStored(
  stored: PublicProfile,
  opened: ProfileFields,
  edited: ProfileFields,
): ProfileFields {
  const was = cleanProfile(opened);
  const now = cleanProfile(stored);
  return Object.fromEntries(
    Object.entries(edited).map(([key, value]) => {
      const field = key as keyof ProfileFields;
      const same = JSON.stringify(value) === JSON.stringify(was[field]);
      return [key, same ? now[field] : value];
    }),
  ) as unknown as ProfileFields;
}

/**
 * Save the profile, claiming its username (and releasing the previous one) atomically, then put its names on
 * the musician's posts. With `opened`, the profile the form was filled from, only what differs from it is changed.
 */
export async function saveProfile(
  db: Firestore,
  input: ProfileFields,
  opened?: ProfileFields | null,
): Promise<PublicProfile> {
  const typed = cleanProfile(input);
  const problem = usernameProblem(typed.username);
  if (problem) throw new ProfileProblem(problem);
  const save = async (tx: Transaction) => {
    const profileRef = doc(db, "publicProfiles", typed.uid);
    const current = await tx.get(profileRef);
    if (opened && !current.exists()) throw new ProfileGoneError();
    const clean = opened
      ? overStored(current.data() as PublicProfile, opened, typed)
      : typed;
    const nameRef = doc(db, "usernames", clean.username);
    const stampRef = doc(db, "usernameStamps", clean.uid);
    const [claimed, stamped] = await Promise.all([
      tx.get(nameRef),
      tx.get(stampRef),
    ]);
    if (
      claimed.exists() &&
      (claimed.data() as { uid: string }).uid !== clean.uid
    )
      throw new ProfileProblem(`@${clean.username} is taken. Try another.`);
    const previous = current.exists()
      ? (current.data() as PublicProfile)
      : null;
    const stamp = stamped.exists() ? (stamped.data() as UsernameStamp) : null;
    const now = Date.now();
    const renamed = Boolean(previous && previous.username !== clean.username);
    // A new name: a rename, or a profile made again after one was deleted (B-3).
    const remade = !previous && stamp !== null;
    const wait =
      renameProblem(previous, clean.username, now) ??
      (renamed || remade ? stampProblem(stamp, remade, now) : null);
    if (wait) throw new ProfileProblem(wait);
    const changedAt = renamed || remade ? now : previous?.usernameChangedAt;
    const profile: PublicProfile = {
      ...clean,
      ...(changedAt ? { usernameChangedAt: changedAt } : {}),
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    };
    if (previous && previous.username !== clean.username)
      tx.delete(doc(db, "usernames", previous.username));
    if (!claimed.exists()) tx.set(nameRef, { uid: clean.uid });
    if (!previous || renamed)
      tx.set(stampRef, { at: now, free: !previous && !stamp });
    tx.set(profileRef, profile);
    return profile;
  };
  const saved = await explainedWrite({ db, uid: typed.uid }, () =>
    runTransaction(db, save),
  );
  // The profile is saved either way: posts missed now are found again at its next save.
  await signPosts(db, saved).catch(() => {});
  return saved;
}

/**
 * A post carries its writer's names from when it was saved. After a change they would lead to nobody, or to
 * whoever takes the old username, so every post whose names aren't the profile's gets them.
 */
async function signPosts(
  db: Firestore,
  { uid, username, displayName }: PublicProfile,
) {
  const posts = await postsBy(db, uid, true);
  await inBatches(
    db,
    posts
      .filter((p) => p.username !== username || p.displayName !== displayName)
      .map((p) => doc(postsCol(db), p.id)),
    (batch, ref) => batch.update(ref, { username, displayName }),
  );
}

/** Tools this musician published, newest first: the shelf on their profile. */
export async function publishedBy(
  db: Firestore,
  uid: string,
): Promise<PublishedTool[]> {
  const snapshot = await getDocs(
    query(collection(db, "community"), where("ownerId", "==", uid)),
  );
  return validPublished(
    known(snapshot)
      .docs.filter((doc) => isPublishedToolAvailable(doc.id))
      .map((doc) => ({ id: doc.id, data: doc.data() })),
  ).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** How many profiles Discover reads, and so searches. */
export const RECENT_PROFILES = 48;

/** Recently updated profiles for Discover. */
export async function recentProfiles(
  db: Firestore,
  count = RECENT_PROFILES,
): Promise<PublicProfile[]> {
  const snapshot = await getDocs(
    query(
      collection(db, "publicProfiles"),
      orderBy("updatedAt", "desc"),
      limit(count),
    ),
  );
  return known(snapshot).docs.map((d) => d.data() as PublicProfile);
}

/** Simple Discover filter: words matched against name, username, bio, instruments and city. */
export function matchesProfile(
  profile: PublicProfile,
  search: string,
  instrument: string,
): boolean {
  if (instrument && !profile.instruments.includes(instrument)) return false;
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = [
    profile.displayName,
    profile.username,
    profile.bio,
    profile.city,
    ...profile.instruments,
  ]
    .join(" ")
    .toLowerCase();
  return words.every((word) => haystack.includes(word));
}

// ---------- posts (phase 15) ----------

export interface Post {
  id: string;
  uid: string;
  username: string;
  displayName: string;
  title: string;
  /** Plain text; blank lines separate paragraphs. */
  body: string;
  /** Published community tools shown as cards under the post. */
  toolIds: string[];
  /** One optional YouTube link. */
  youtube: string;
  status: "draft" | "published";
  createdAt: number;
  updatedAt: number;
}

export interface PostComment {
  id: string;
  uid: string;
  name: string;
  text: string;
  /** null for a top-level comment, or the comment it replies to (one level only). */
  parentId: string | null;
  createdAt: number;
}

export const POST_LIMITS = {
  title: 120,
  body: 10_000,
  tools: 6,
  comment: 1000,
} as const;

const postsCol = (db: Firestore) => collection(db, "posts");

/** A YouTube link (any form the video library accepts) as its video id, or null. A bare id isn't a link. */
export function youtubeId(link: string): string | null {
  const id = youtubeVideoId(link);
  return id && id !== link.trim() ? id : null;
}

/**
 * Comments with their replies under them, oldest first. A reply whose comment isn't there goes top level, and a reply
 * to a reply (written where the comment above it was out of sight) goes with the rest under the topmost one.
 */
export function threadComments(
  comments: PostComment[],
): { comment: PostComment; replies: PostComment[] }[] {
  const sorted = [...comments].sort((a, b) => a.createdAt - b.createdAt);
  const byId = new Map(sorted.map((c) => [c.id, c]));
  const topOf = (comment: PostComment) => {
    const way = new Set([comment]);
    let top = comment;
    for (;;) {
      const parent = byId.get(top.parentId ?? "");
      if (!parent) return top;
      // Ids that lead back to themselves: the oldest of them stands on top.
      if (way.has(parent)) {
        const all = [...way];
        const ring = all.slice(all.indexOf(parent));
        return sorted.find((c) => ring.includes(c))!;
      }
      way.add(parent);
      top = parent;
    }
  };
  const tops = new Map(sorted.map((c) => [c, topOf(c)]));
  return sorted
    .filter((c) => tops.get(c) === c)
    .map((comment) => ({
      comment,
      replies: sorted.filter((r) => r !== comment && tops.get(r) === comment),
    }));
}

/** Someone wrote without a public profile, which is where the name on a post or a comment comes from. */
export class NoProfileError extends ProfileProblem {
  constructor() {
    super("Make a public profile first: its name goes on what you write.");
  }
}

/** The writer's profile, read now: the rules refuse any other name (E2, 20 December 2026). */
async function writerProfile(db: Firestore, uid: string) {
  const profile = await getProfileByUid(db, uid);
  if (!profile) throw new NoProfileError();
  return profile;
}

/** The parts of a post its writer decides. */
const writtenIn = ({ title, body, youtube, toolIds, status }: Post) =>
  JSON.stringify([title, body, youtube, toolIds, status]);

/**
 * Save a post under the names its writer's public profile has now, whatever names it came with. With `opened`, the
 * saved post it was written over: one deleted since stays deleted, and one changed since isn't replaced.
 */
export async function savePost(
  db: Firestore,
  post: Post,
  opened?: Post,
): Promise<Post> {
  const writer = await writerProfile(db, post.uid);
  const clean: Post = {
    ...post,
    username: writer.username,
    displayName: writer.displayName,
    title: post.title.trim().slice(0, POST_LIMITS.title) || "Untitled",
    body: post.body.slice(0, POST_LIMITS.body),
    toolIds: [...new Set(post.toolIds)].slice(0, POST_LIMITS.tools),
    youtube: youtubeId(post.youtube) ? post.youtube.trim() : "",
    updatedAt: Date.now(),
  };
  const ref = doc(postsCol(db), clean.id);
  if (!opened)
    await sendPublic({ db, uid: clean.uid }, () => setDoc(ref, clean));
  else
    await explainedWrite({ db, uid: clean.uid }, () =>
      runTransaction(db, async (tx) => {
        // The rules look at the post to say who may read it, so a deleted one is refused rather than missing.
        const stored = await tx.get(ref).catch((error: unknown) => {
          if ((error as { code?: unknown }).code === "permission-denied")
            return null;
          throw error;
        });
        if (!stored?.exists())
          throw new ProfileProblem(
            t("This post was deleted, so nothing was saved."),
          );
        const now = stored.data() as Post;
        if (
          now.updatedAt !== opened.updatedAt &&
          writtenIn(now) !== writtenIn(clean)
        )
          throw new ProfileProblem(
            t(
              "This post was changed in another tab or on another device since you opened it. Copy what you wrote here, then reload the page.",
            ),
          );
        tx.set(ref, clean);
      }),
    );
  return clean;
}

export const newPostId = () => `post-${crypto.randomUUID().slice(0, 12)}`;

/**
 * A post, or null when there's none to show. The rules look at the post itself to say who may read it, so a
 * deleted one (and someone else's draft) is refused rather than missing.
 */
export async function getPost(db: Firestore, id: string): Promise<Post | null> {
  try {
    const snapshot = await getDoc(doc(postsCol(db), id));
    return snapshot.exists() ? (snapshot.data() as Post) : null;
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === "permission-denied")
      return null;
    throw error;
  }
}

/** Delete a post with its comments and likes (F-4, 16 December 2026: they used to stay). */
export async function deletePost(db: Firestore, id: string) {
  needConnection();
  const post = doc(postsCol(db), id);
  const [comments, likes] = await Promise.all([
    getDocs(collection(post, "comments")),
    getDocs(collection(post, "likes")),
  ]);
  await deleteInBatches(
    db,
    [...comments.docs, ...likes.docs].map((d) => d.ref),
    post,
  );
}

/** A musician's posts: published ones for everyone, drafts too for their owner. */
export async function postsBy(
  db: Firestore,
  uid: string,
  includeDrafts: boolean,
): Promise<Post[]> {
  const q = includeDrafts
    ? query(postsCol(db), where("uid", "==", uid))
    : query(
        postsCol(db),
        where("uid", "==", uid),
        where("status", "==", "published"),
      );
  return known(await getDocs(q))
    .docs.map((d) => d.data() as Post)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function recentPosts(db: Firestore, count = 24): Promise<Post[]> {
  const snapshot = await getDocs(
    query(
      postsCol(db),
      where("status", "==", "published"),
      orderBy("createdAt", "desc"),
      limit(count),
    ),
  );
  return known(snapshot).docs.map((d) => d.data() as Post);
}

export async function listComments(
  db: Firestore,
  postId: string,
): Promise<PostComment[]> {
  return known(
    await getDocs(collection(db, "posts", postId, "comments")),
  ).docs.map((d) => d.data() as PostComment);
}

/** Add a comment under the name on the writer's public profile. */
export async function addComment(
  db: Firestore,
  postId: string,
  comment: Omit<PostComment, "id" | "createdAt" | "name">,
): Promise<PostComment> {
  const writer = await writerProfile(db, comment.uid);
  const full: PostComment = {
    ...comment,
    name: writer.displayName,
    text: comment.text.trim().slice(0, POST_LIMITS.comment),
    id: crypto.randomUUID().slice(0, 12),
    createdAt: Date.now(),
  };
  await sendPublic({ db, uid: full.uid }, () =>
    setDoc(doc(db, "posts", postId, "comments", full.id), full),
  );
  return full;
}

/** Delete a comment with the replies to it (F-4: they used to come back as comments of their own). */
export async function deleteComment(
  db: Firestore,
  postId: string,
  commentId: string,
) {
  needConnection();
  const comments = collection(db, "posts", postId, "comments");
  const replies = await getDocs(
    query(comments, where("parentId", "==", commentId)),
  );
  await deleteInBatches(
    db,
    replies.docs.map((d) => d.ref),
    doc(comments, commentId),
  );
}

/**
 * Remove the public profile, its username and posts (when the account is deleted). The name goes back
 * in the same write as the profile (B-2); the account's usernameStamps entry stays (B-3).
 */
export async function deletePublicProfile(db: Firestore, uid: string) {
  const profile = await getProfileByUid(db, uid);
  for (const post of await postsBy(db, uid, true))
    await deletePost(db, post.id);
  const batch = writeBatch(db);
  // iOS 1.0 gives the name back in a write of its own, so it may be gone already (the rules refuse
  // deleting a name that isn't there).
  const name = profile && doc(db, "usernames", profile.username);
  if (name && (await getDoc(name)).exists()) batch.delete(name);
  batch.delete(doc(db, "publicProfiles", uid));
  await batch.commit();
}

/** The name on a comment whose writer deleted their account (its uid is FORMER_OWNER_ID). */
export const DELETED_USER_NAME = "Deleted user";

/**
 * Take someone's name and account off the comments they wrote on other people's posts, when their account
 * is deleted: the words stay (Bryan, 20 December 2026). Run it after deletePublicProfile, which deletes
 * their own posts with every comment there.
 */
export async function anonymizeComments(db: Firestore, uid: string) {
  const mine = await getDocs(
    query(collectionGroup(db, "comments"), where("uid", "==", uid)),
  );
  await inBatches(
    db,
    mine.docs.map((d) => d.ref),
    (batch, ref) =>
      batch.update(ref, { uid: FORMER_OWNER_ID, name: DELETED_USER_NAME }),
  );
}
