import { deleteDoc, doc, getDoc, setDoc, type Firestore } from "firebase/firestore";
import type { AppUser } from "./auth";

/**
 * A small profile per signed-in account (users/{uid}): the name to show the owner in the admin
 * dashboard, when the account was first seen, and when it was last active or practiced. Nothing
 * else: no email, no content. Guests have none.
 */
export interface Profile {
  uid: string;
  name: string;
  createdAt: number;
  lastActiveAt: number;
  lastPracticedAt: number | null;
}

export interface ProfileRepository {
  /** Note that the account is active (at most once an hour per device). */
  touch(user: AppUser): Promise<void>;
  /** Note a finished practice session. */
  practiced(user: AppUser): Promise<void>;
  remove(uid: string): Promise<void>;
}

const HOUR = 3_600_000;
const touchedKey = (uid: string) => `practice-lab:profile-touched:${uid}`;

export class FirestoreProfiles implements ProfileRepository {
  constructor(private readonly db: Firestore) {}

  async #write(user: AppUser, change: Partial<Profile>) {
    const ref = doc(this.db, "users", user.id);
    const existing = await getDoc(ref);
    const now = Date.now();
    const base: Profile = existing.exists()
      ? (existing.data() as Profile)
      : { uid: user.id, name: user.name.slice(0, 80), createdAt: now, lastActiveAt: now, lastPracticedAt: null };
    await setDoc(ref, { ...base, name: user.name.slice(0, 80), lastActiveAt: now, ...change });
  }

  async touch(user: AppUser) {
    if (user.isGuest) return;
    const last = Number(localStorage.getItem(touchedKey(user.id)) ?? 0);
    if (Date.now() - last < HOUR) return;
    localStorage.setItem(touchedKey(user.id), String(Date.now()));
    await this.#write(user, {});
  }

  async practiced(user: AppUser) {
    if (user.isGuest) return;
    await this.#write(user, { lastPracticedAt: Date.now() });
  }

  async remove(uid: string) {
    await deleteDoc(doc(this.db, "users", uid));
    localStorage.removeItem(touchedKey(uid));
  }
}

/** No accounts: nothing to record. */
export class NoProfiles implements ProfileRepository {
  async touch() {}
  async practiced() {}
  async remove() {}
}
