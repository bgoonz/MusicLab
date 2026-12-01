import { collection, doc, getDoc, getDocs, limit, orderBy, query, runTransaction, where, type Firestore } from "firebase/firestore";
import type { PublishedTool } from "./community";

/**
 * Public musician profiles (phase 15), separate from the private account record in users/{uid}.
 *
 * - publicProfiles/{uid}: what the musician chose to show.
 * - usernames/{username}: { uid }, so a username belongs to one account. Claiming a new name and
 *   releasing the old one happen in one transaction.
 *
 * Practice statistics are never part of a profile.
 */

export const LEVELS = ["beginner", "intermediate", "advanced", "professional"] as const;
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
  createdAt: number;
  updatedAt: number;
}

export const PROFILE_LIMITS = { displayName: 60, bio: 600, instrument: 30, instruments: 6, city: 60, link: 200, links: 4 } as const;

/** 3–24 characters: lowercase letters, digits, and single dashes or underscores inside. */
export const USERNAME = /^[a-z0-9](?:[a-z0-9]|[-_](?=[a-z0-9])){2,23}$/;
const RESERVED = new Set(["admin", "settings", "community", "discover", "practice", "templates", "lessons", "calendar", "about", "support", "help", "practicelab", "practice-lab", "me", "new"]);

export function usernameProblem(name: string): string | null {
  if (!USERNAME.test(name)) return "Use 3–24 lowercase letters or digits; dashes and underscores are fine in the middle.";
  if (RESERVED.has(name)) return "That name is reserved.";
  return null;
}

/** Tidy what the musician typed into a profile that fits the limits. */
export function cleanProfile(input: Omit<PublicProfile, "createdAt" | "updatedAt">): Omit<PublicProfile, "createdAt" | "updatedAt"> {
  const trim = (text: string, max: number) => text.trim().slice(0, max);
  return {
    uid: input.uid,
    username: input.username.trim().toLowerCase(),
    displayName: trim(input.displayName, PROFILE_LIMITS.displayName),
    bio: trim(input.bio, PROFILE_LIMITS.bio),
    instruments: [...new Set(input.instruments.map((i) => trim(i, PROFILE_LIMITS.instrument).toLowerCase()).filter(Boolean))].slice(0, PROFILE_LIMITS.instruments),
    level: input.level && (LEVELS as readonly string[]).includes(input.level) ? input.level : null,
    city: trim(input.city, PROFILE_LIMITS.city),
    links: input.links.map((l) => trim(l, PROFILE_LIMITS.link)).filter((l) => /^https:\/\/[^\s]+$/.test(l)).slice(0, PROFILE_LIMITS.links),
  };
}

export async function getProfileByUid(db: Firestore, uid: string): Promise<PublicProfile | null> {
  const snapshot = await getDoc(doc(db, "publicProfiles", uid));
  return snapshot.exists() ? (snapshot.data() as PublicProfile) : null;
}

export async function getProfileByUsername(db: Firestore, username: string): Promise<PublicProfile | null> {
  const owner = await getDoc(doc(db, "usernames", username.toLowerCase()));
  if (!owner.exists()) return null;
  return getProfileByUid(db, (owner.data() as { uid: string }).uid);
}

/** Save the profile, claiming its username (and releasing the previous one) atomically. */
export async function saveProfile(db: Firestore, input: Omit<PublicProfile, "createdAt" | "updatedAt">): Promise<PublicProfile> {
  const clean = cleanProfile(input);
  const problem = usernameProblem(clean.username);
  if (problem) throw new Error(problem);
  return runTransaction(db, async (tx) => {
    const profileRef = doc(db, "publicProfiles", clean.uid);
    const nameRef = doc(db, "usernames", clean.username);
    const [current, claimed] = await Promise.all([tx.get(profileRef), tx.get(nameRef)]);
    if (claimed.exists() && (claimed.data() as { uid: string }).uid !== clean.uid) throw new Error(`@${clean.username} is taken. Try another.`);
    const previous = current.exists() ? (current.data() as PublicProfile) : null;
    const now = Date.now();
    const profile: PublicProfile = { ...clean, createdAt: previous?.createdAt ?? now, updatedAt: now };
    if (previous && previous.username !== clean.username) tx.delete(doc(db, "usernames", previous.username));
    if (!claimed.exists()) tx.set(nameRef, { uid: clean.uid });
    tx.set(profileRef, profile);
    return profile;
  });
}

/** Tools this musician published, newest first: the shelf on their profile. */
export async function publishedBy(db: Firestore, uid: string): Promise<PublishedTool[]> {
  const snapshot = await getDocs(query(collection(db, "community"), where("ownerId", "==", uid)));
  return snapshot.docs.map((d) => d.data() as PublishedTool).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Recently updated profiles for Discover. */
export async function recentProfiles(db: Firestore, count = 48): Promise<PublicProfile[]> {
  const snapshot = await getDocs(query(collection(db, "publicProfiles"), orderBy("updatedAt", "desc"), limit(count)));
  return snapshot.docs.map((d) => d.data() as PublicProfile);
}

/** Simple Discover filter: words matched against name, username, bio, instruments and city. */
export function matchesProfile(profile: PublicProfile, search: string, instrument: string): boolean {
  if (instrument && !profile.instruments.includes(instrument)) return false;
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = [profile.displayName, profile.username, profile.bio, profile.city, ...profile.instruments].join(" ").toLowerCase();
  return words.every((word) => haystack.includes(word));
}
