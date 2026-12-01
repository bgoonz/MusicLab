import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc, type Firestore } from "firebase/firestore";

/**
 * Publisher moderation and site announcements (phase 11).
 *
 * - moderation/{uid}: a warning or a ban for one publisher, written by admins. The publisher can
 *   read their own record (so the app can tell them); firestore.rules stop banned accounts from
 *   publishing or reviewing.
 * - announcements/current: one optional banner for everyone, written by admins.
 */

export type ModerationStatus = "warned" | "banned";

export interface ModerationRecord {
  uid: string;
  status: ModerationStatus;
  /** Shown to the publisher. */
  note: string;
  /** For admins: the publisher's display name when the record was made. */
  name: string;
  at: number;
  by: string;
}

export interface Announcement {
  text: string;
  tone: "info" | "warning";
  /** Hide after this time (ms since 1970); null to show until removed. */
  until: number | null;
  updatedAt: number;
}

export const MODERATION_LIMITS = { note: 500, announcement: 300 } as const;

export async function setModeration(db: Firestore, record: ModerationRecord) {
  await setDoc(doc(db, "moderation", record.uid), { ...record, note: record.note.slice(0, MODERATION_LIMITS.note) });
}

export async function liftModeration(db: Firestore, uid: string) {
  await deleteDoc(doc(db, "moderation", uid));
}

export async function listModeration(db: Firestore): Promise<ModerationRecord[]> {
  const snapshot = await getDocs(collection(db, "moderation"));
  return snapshot.docs.map((d) => d.data() as ModerationRecord).sort((a, b) => b.at - a.at);
}

/** The signed-in user's own warning or ban, if any. */
export async function myModeration(db: Firestore, uid: string): Promise<ModerationRecord | null> {
  const snapshot = await getDoc(doc(db, "moderation", uid));
  return snapshot.exists() ? (snapshot.data() as ModerationRecord) : null;
}

export async function setAnnouncement(db: Firestore, announcement: Announcement | null) {
  const ref = doc(db, "announcements", "current");
  if (!announcement) await deleteDoc(ref);
  else await setDoc(ref, { ...announcement, text: announcement.text.trim().slice(0, MODERATION_LIMITS.announcement) });
}

export function watchAnnouncement(db: Firestore, onChange: (announcement: Announcement | null) => void) {
  return onSnapshot(doc(db, "announcements", "current"), (snapshot) => onChange(snapshot.exists() ? (snapshot.data() as Announcement) : null), () => onChange(null));
}

/** Whether an announcement should show now. */
export function announcementLive(announcement: Announcement | null, now = Date.now()): announcement is Announcement {
  return Boolean(announcement && announcement.text.trim() && (announcement.until === null || announcement.until > now));
}
