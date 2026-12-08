import { isPublishedToolAvailable } from "../../../../templates/feature-flags";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import { youtubeVideoId } from "@practice-lab/protocol";
import { validPublished, type PublishedTool } from "./community";

/**
 * Public musician profiles (phase 15), separate from the private account record in users/{uid}.
 *
 * - publicProfiles/{uid}: what the musician chose to show.
 * - usernames/{username}: { uid }, so a username belongs to one account. Claiming a new name and
 *   releasing the old one happen in one transaction.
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
  const allowed = previous.usernameChangedAt + USERNAME_COOLDOWN_DAYS * DAY;
  if (now >= allowed) return null;
  const date = new Date(allowed).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  return `You changed your username recently. You can change it again on ${date}.`;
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

/** 3–24 characters: lowercase letters, digits, and single dashes or underscores inside. */
export const USERNAME = /^[a-z0-9](?:[a-z0-9]|[-_](?=[a-z0-9])){2,23}$/;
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
    instruments: [
      ...new Set(
        input.instruments
          .map((i) => trim(i, PROFILE_LIMITS.instrument).toLowerCase())
          .filter(Boolean),
      ),
    ].slice(0, PROFILE_LIMITS.instruments),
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

/** Save the profile, claiming its username (and releasing the previous one) atomically. */
export async function saveProfile(
  db: Firestore,
  input: Omit<PublicProfile, "createdAt" | "updatedAt">,
): Promise<PublicProfile> {
  const clean = cleanProfile(input);
  const problem = usernameProblem(clean.username);
  if (problem) throw new Error(problem);
  return runTransaction(db, async (tx) => {
    const profileRef = doc(db, "publicProfiles", clean.uid);
    const nameRef = doc(db, "usernames", clean.username);
    const [current, claimed] = await Promise.all([
      tx.get(profileRef),
      tx.get(nameRef),
    ]);
    if (
      claimed.exists() &&
      (claimed.data() as { uid: string }).uid !== clean.uid
    )
      throw new Error(`@${clean.username} is taken. Try another.`);
    const previous = current.exists()
      ? (current.data() as PublicProfile)
      : null;
    const now = Date.now();
    const renamed = Boolean(previous && previous.username !== clean.username);
    const wait = renameProblem(previous, clean.username, now);
    if (wait) throw new Error(wait);
    const changedAt = renamed ? now : previous?.usernameChangedAt;
    const profile: PublicProfile = {
      ...clean,
      ...(changedAt ? { usernameChangedAt: changedAt } : {}),
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    };
    if (previous && previous.username !== clean.username)
      tx.delete(doc(db, "usernames", previous.username));
    if (!claimed.exists()) tx.set(nameRef, { uid: clean.uid });
    tx.set(profileRef, profile);
    return profile;
  });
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
    snapshot.docs
      .filter((doc) => isPublishedToolAvailable(doc.id))
      .map((doc) => ({ id: doc.id, data: doc.data() })),
  ).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Recently updated profiles for Discover. */
export async function recentProfiles(
  db: Firestore,
  count = 48,
): Promise<PublicProfile[]> {
  const snapshot = await getDocs(
    query(
      collection(db, "publicProfiles"),
      orderBy("updatedAt", "desc"),
      limit(count),
    ),
  );
  return snapshot.docs.map((d) => d.data() as PublicProfile);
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

/** Comments with their replies under them, oldest first (replies to a missing parent go top level). */
export function threadComments(
  comments: PostComment[],
): { comment: PostComment; replies: PostComment[] }[] {
  const sorted = [...comments].sort((a, b) => a.createdAt - b.createdAt);
  const ids = new Set(sorted.map((c) => c.id));
  const top = sorted.filter((c) => !c.parentId || !ids.has(c.parentId));
  return top.map((comment) => ({
    comment,
    replies: sorted.filter((r) => r.parentId === comment.id),
  }));
}

export async function savePost(db: Firestore, post: Post): Promise<Post> {
  const clean: Post = {
    ...post,
    title: post.title.trim().slice(0, POST_LIMITS.title) || "Untitled",
    body: post.body.slice(0, POST_LIMITS.body),
    toolIds: [...new Set(post.toolIds)].slice(0, POST_LIMITS.tools),
    youtube: youtubeId(post.youtube) ? post.youtube.trim() : "",
    updatedAt: Date.now(),
  };
  await setDoc(doc(postsCol(db), clean.id), clean);
  return clean;
}

export const newPostId = () => `post-${crypto.randomUUID().slice(0, 12)}`;

export async function getPost(db: Firestore, id: string): Promise<Post | null> {
  const snapshot = await getDoc(doc(postsCol(db), id));
  return snapshot.exists() ? (snapshot.data() as Post) : null;
}

export async function deletePost(db: Firestore, id: string) {
  await deleteDoc(doc(postsCol(db), id));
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
  return (await getDocs(q)).docs
    .map((d) => d.data() as Post)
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
  return snapshot.docs.map((d) => d.data() as Post);
}

export async function listComments(
  db: Firestore,
  postId: string,
): Promise<PostComment[]> {
  return (await getDocs(collection(db, "posts", postId, "comments"))).docs.map(
    (d) => d.data() as PostComment,
  );
}

export async function addComment(
  db: Firestore,
  postId: string,
  comment: Omit<PostComment, "id" | "createdAt">,
): Promise<PostComment> {
  const full: PostComment = {
    ...comment,
    text: comment.text.trim().slice(0, POST_LIMITS.comment),
    id: crypto.randomUUID().slice(0, 12),
    createdAt: Date.now(),
  };
  await setDoc(doc(db, "posts", postId, "comments", full.id), full);
  return full;
}

export async function deleteComment(
  db: Firestore,
  postId: string,
  commentId: string,
) {
  await deleteDoc(doc(db, "posts", postId, "comments", commentId));
}

/** Remove the public profile, its username and posts (when the account is deleted). */
export async function deletePublicProfile(db: Firestore, uid: string) {
  const profile = await getProfileByUid(db, uid);
  for (const post of await postsBy(db, uid, true))
    await deletePost(db, post.id);
  if (profile) await deleteDoc(doc(db, "usernames", profile.username));
  await deleteDoc(doc(db, "publicProfiles", uid));
}
