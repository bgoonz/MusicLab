import type { AppUser } from "../sign-in/auth";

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

/** No accounts: nothing to record. */
export class NoProfiles implements ProfileRepository {
  async touch() {}
  async practiced() {}
  async remove() {}
}
