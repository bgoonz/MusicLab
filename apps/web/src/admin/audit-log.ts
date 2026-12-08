import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  type Firestore,
} from "firebase/firestore";

/**
 * The admin audit log (adminLog in Firestore): one entry per admin action, written by the admin page
 * after the action succeeds. firestore.rules lets admins add entries signed with their own email and
 * read them, and nobody change or delete them. Best effort: a failed log write never undoes the action.
 */

export interface AdminLogEntry {
  id?: string;
  /** Short verb phrase: "Turned a flag on", "Banned a publisher". */
  action: string;
  /** What it was done to: a flag name, an account's name, a tool's title. */
  target: string;
  /** Extra words (a note, the new banner text), at most 300 characters. */
  detail?: string;
  /** The admin's email (the rules require their own). */
  by: string;
  at: number;
}

export const ADMIN_LOG_LIMITS = {
  action: 80,
  target: 200,
  detail: 300,
} as const;

export async function logAdminAction(
  db: Firestore,
  by: string | null | undefined,
  entry: { action: string; target: string; detail?: string },
): Promise<void> {
  if (!by) return;
  const record: AdminLogEntry = {
    action: entry.action.slice(0, ADMIN_LOG_LIMITS.action),
    target: entry.target.slice(0, ADMIN_LOG_LIMITS.target),
    by,
    at: Date.now(),
    ...(entry.detail
      ? { detail: entry.detail.slice(0, ADMIN_LOG_LIMITS.detail) }
      : {}),
  };
  await addDoc(collection(db, "adminLog"), record).catch((e: unknown) =>
    console.warn("Admin log not written:", (e as Error).message),
  );
}

export async function recentAdminLog(
  db: Firestore,
  count = 10,
): Promise<AdminLogEntry[]> {
  const snapshot = await getDocs(
    query(collection(db, "adminLog"), orderBy("at", "desc"), limit(count)),
  );
  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as AdminLogEntry),
  }));
}
