import {
  arrayRemove,
  arrayUnion,
  doc,
  getDoc,
  setDoc,
  type Firestore,
} from "firebase/firestore";

/**
 * The admins in admin/config.adminEmails. One email is added or taken out at a time, never the whole list
 * written from a page: that page may have been open since before another admin removed someone, and would put
 * them back. Each returns the list as it is after the change, with what others did meanwhile.
 */
const config = (db: Firestore) => doc(db, "admin", "config");

export async function readAdmins(db: Firestore): Promise<string[]> {
  const emails: unknown = (await getDoc(config(db))).data()?.adminEmails;
  return Array.isArray(emails)
    ? emails.filter((email) => typeof email === "string")
    : [];
}

export async function addAdmin(
  db: Firestore,
  email: string,
): Promise<string[]> {
  await setDoc(config(db), { adminEmails: arrayUnion(email) }, { merge: true });
  return readAdmins(db);
}

export async function removeAdmin(
  db: Firestore,
  email: string,
): Promise<string[]> {
  await setDoc(
    config(db),
    { adminEmails: arrayRemove(email) },
    { merge: true },
  );
  return readAdmins(db);
}
