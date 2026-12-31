import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  type Firestore,
} from "firebase/firestore";
import {
  PROMOTION_LIMITS,
  type Announcement,
  type Promotion,
} from "./announcement";

/**
 * Publisher moderation and site announcements (phase 11).
 *
 * - moderation/{uid}: a warning or a ban for one publisher, written by admins. The publisher can
 *   read their own record (so the app can tell them); firestore.rules stop banned accounts from
 *   publishing or reviewing.
 * - announcements/current: one optional banner for everyone, written by admins.
 * - announcements/promotion: the feedback-for-credits banner, written by admins.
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

export const MODERATION_LIMITS = { note: 500, announcement: 300 } as const;

export async function setModeration(db: Firestore, record: ModerationRecord) {
  // One record per publisher, so a warning would quietly lift their ban.
  if (
    record.status === "warned" &&
    (await myModeration(db, record.uid))?.status === "banned"
  )
    throw new Error(`${record.name} is banned. Lift the ban first.`);
  await setDoc(doc(db, "moderation", record.uid), {
    ...record,
    note: record.note.slice(0, MODERATION_LIMITS.note),
  });
}

export async function liftModeration(db: Firestore, uid: string) {
  await deleteDoc(doc(db, "moderation", uid));
}

export async function listModeration(
  db: Firestore,
): Promise<ModerationRecord[]> {
  const snapshot = await getDocs(collection(db, "moderation"));
  return snapshot.docs
    .map((d) => d.data() as ModerationRecord)
    .sort((a, b) => b.at - a.at);
}

/** The signed-in user's own warning or ban, if any. */
export async function myModeration(
  db: Firestore,
  uid: string,
): Promise<ModerationRecord | null> {
  const snapshot = await getDoc(doc(db, "moderation", uid));
  return snapshot.exists() ? (snapshot.data() as ModerationRecord) : null;
}

/**
 * A banner document's snapshot. "Missing" from the local cache alone isn't believed: before the
 * server answers, an empty cache says every document is missing, which would hide a banner the
 * page already shows. Read errors (offline, blocked) are ignored by the callers for the same reason.
 */
function bannerSnapshot<T>(
  snapshot: import("firebase/firestore").DocumentSnapshot,
  onChange: (value: T | null) => void,
) {
  if (snapshot.exists()) onChange(snapshot.data() as T);
  else if (!snapshot.metadata.fromCache) onChange(null);
}

export async function setAnnouncement(
  db: Firestore,
  announcement: Announcement | null,
) {
  const ref = doc(db, "announcements", "current");
  if (!announcement) await deleteDoc(ref);
  else {
    const { linkText, link, ...rest } = announcement;
    const button =
      linkText?.trim() && link?.trim()
        ? {
            linkText: linkText.trim().slice(0, PROMOTION_LIMITS.linkText),
            link: link.trim(),
          }
        : {};
    await setDoc(ref, {
      ...rest,
      text: announcement.text.trim().slice(0, MODERATION_LIMITS.announcement),
      ...button,
    });
  }
}

export function watchAnnouncement(
  db: Firestore,
  onChange: (announcement: Announcement | null) => void,
  onUnread: () => void = () => {},
) {
  return onSnapshot(
    doc(db, "announcements", "current"),
    (snapshot) => bannerSnapshot<Announcement>(snapshot, onChange),
    onUnread,
  );
}

export async function setPromotion(db: Firestore, promotion: Promotion) {
  await setDoc(doc(db, "announcements", "promotion"), {
    text: promotion.text.trim().slice(0, PROMOTION_LIMITS.text),
    linkText: promotion.linkText.trim().slice(0, PROMOTION_LIMITS.linkText),
    active: promotion.active,
    updatedAt: promotion.updatedAt,
  });
}

export function watchPromotion(
  db: Firestore,
  onChange: (promotion: Promotion | null) => void,
  onUnread: () => void = () => {},
) {
  return onSnapshot(
    doc(db, "announcements", "promotion"),
    (snapshot) => bannerSnapshot<Promotion>(snapshot, onChange),
    onUnread,
  );
}

// ---------- feature flags ----------

/** On/off switches admins flip without a deploy (flags/public). Unknown flags read as their default. */
export type Flags = Record<string, boolean>;
export const FLAG_NAME = /^[a-z][a-zA-Z0-9-]{1,39}$/;

export async function setFlags(db: Firestore, flags: Flags) {
  // Refused aloud: left out quietly, a flag looked switched on and wasn't.
  const refused = Object.keys(flags).find((name) => !FLAG_NAME.test(name));
  if (refused !== undefined)
    throw new Error(`"${refused}" can't be a flag's name.`);
  const clean = Object.fromEntries(
    Object.entries(flags)
      .filter(([, value]) => typeof value === "boolean")
      .slice(0, 50),
  );
  await setDoc(doc(db, "flags", "public"), {
    flags: clean,
    updatedAt: Date.now(),
  });
}

/**
 * Follow the flags. Not being able to read them isn't "everything is off": `onChange` hears only what was
 * read (bannerSnapshot), and `onError` that the listening has stopped, so the caller keeps what it had.
 */
export function watchFlags(
  db: Firestore,
  onChange: (flags: Flags) => void,
  onError: (error: unknown) => void = () => {},
) {
  return onSnapshot(
    doc(db, "flags", "public"),
    (snapshot) =>
      bannerSnapshot<{ flags?: Flags }>(snapshot, (data) =>
        onChange(data?.flags ?? {}),
      ),
    onError,
  );
}

/** Free-AI budget alert level: past 80% of the period's cap is a warning, past 95% urgent. */
export function budgetLevel(
  spentMicro: number,
  reservedMicro: number,
  capMicro: number,
): "ok" | "warning" | "urgent" {
  if (capMicro <= 0) return "urgent";
  const used = (spentMicro + reservedMicro) / capMicro;
  return used >= 0.95 ? "urgent" : used >= 0.8 ? "warning" : "ok";
}
