import {
  DeferredAuthService,
  type AppUser,
  type HandoffResult,
  type LoadedAuth,
} from "./auth";

/**
 * F-5 (Bryan, 16 December 2026): signing out or deleting the account clears that account's data from
 * the browser. Firestore keeps an offline copy of what the account read and wrote (IndexedDB), and the
 * app keeps a copy of each tool's progress (offline-progress.ts); before this, both stayed behind for
 * the next person at the same computer.
 *
 * Sign-out first waits a few seconds for the account's last writes to reach the server. A write still
 * waiting (offline) lives in those copies, so they stay: it is sent the next time this account signs in
 * here, as before. Deleting an account always clears them. Firestore can only clear its copy before it
 * starts, so the page starts again (firebase.ts clears it first thing).
 *
 * An account that goes any other way (signed out in another tab, or by Firebase) takes only the progress the server
 * has. Whether Firestore's copy still holds something unsent can't be known by then, so that copy stays.
 */
export interface AccountCacheSteps {
  /** Whether everything the account wrote has reached the server (firebase.ts, accountWritesSettled). */
  settled(): Promise<boolean>;
  /** The app's own copies of the account's progress: all of them, or only what the account has. */
  forgetProgress(uid: string, all: boolean): void;
  /** Firestore's copy goes at the next start (firebase.ts, markAccountCacheForClearing). */
  markForClearing(): void;
  /** My files in this browser (files/sync/drive-files.ts). Neither may fail or take long. */
  files?: {
    /** The last ones get a moment to go up. */
    send(): Promise<void>;
    /** What is safely in the musician's Drive goes from here; all of it when the account is gone. */
    leave(deleted: string | null): Promise<void>;
    /** Says what stayed, where the page doesn't start again: then the start does it (files/FilesSync.tsx). */
    say?(): Promise<void>;
  };
  /** Start the page again (at `to`, or where it is). */
  restart(to?: string): void;
}

/** Sign out, clearing the account's data here when nothing of it is still waiting to be sent. */
export async function signOutAndClear(
  uid: string,
  signOut: () => Promise<void>,
  steps: AccountCacheSteps,
): Promise<"cleared" | "kept"> {
  const [settled] = await Promise.all([
    steps.settled().catch(() => false),
    steps.files?.send().catch(() => {}),
  ]);
  await signOut();
  await steps.files?.leave(null).catch(() => {});
  // What the account already has goes; a progress save still waiting to be sent stays.
  steps.forgetProgress(uid, false);
  // A write still waiting lives in Firestore's copy too: keep it, so it is sent at the next sign-in.
  if (!settled) {
    await steps.files?.say?.().catch(() => {});
    return "kept";
  }
  steps.markForClearing();
  steps.restart();
  return "cleared";
}

/** After the account is deleted: nothing of it stays here. */
export async function deleteAccountAndClear(
  uid: string,
  deleteAccount: () => Promise<void>,
  steps: AccountCacheSteps,
): Promise<void> {
  await deleteAccount();
  await steps.files?.leave(uid).catch(() => {});
  steps.forgetProgress(uid, true);
  steps.markForClearing();
  steps.restart("/");
}

/**
 * After a sign-in link put another account in the place of one: as signing out, when nothing of either still waits to
 * be sent (the new one may have left something here before). `settled`: whether all of the first one's was sent.
 */
export async function switchAndClear(
  settled: boolean,
  steps: AccountCacheSteps,
): Promise<"cleared" | "kept"> {
  const sent = () => steps.settled().catch(() => false);
  // Asked again: the change of account itself can cut the first answer short.
  if (!settled || !((await sent()) || (await sent()))) return "kept";
  steps.markForClearing();
  steps.restart();
  return "cleared";
}

/** The app's Auth (DeferredAuthService) with sign-out and deletion clearing the account's data here. */
export class AccountCacheAuth extends DeferredAuthService {
  constructor(
    loader: () => Promise<LoadedAuth>,
    private readonly steps: AccountCacheSteps,
  ) {
    super(loader);
    let last = this.currentUser();
    this.onChange((user) => {
      if (!last.isGuest) this.steps.forgetProgress(last.id, false);
      last = user;
    });
  }

  override async signInWithHandoff(
    customToken: string,
    ask: (current: AppUser) => boolean | Promise<boolean>,
  ): Promise<HandoffResult> {
    let settled: boolean | null = null;
    const result = await super.signInWithHandoff(customToken, ask, async () => {
      [settled] = await Promise.all([
        this.steps.settled().catch(() => false),
        this.steps.files?.send().catch(() => {}),
      ]);
    });
    // Null: nobody was signed in before, so there is nothing to clear.
    if (settled !== null) await switchAndClear(settled, this.steps);
    return result;
  }

  override async signOut() {
    const user = this.currentUser();
    if (user.isGuest) return super.signOut();
    await signOutAndClear(user.id, () => super.signOut(), this.steps);
  }

  override async deleteAccount() {
    const uid = this.currentUser().id;
    await deleteAccountAndClear(uid, () => super.deleteAccount(), this.steps);
  }
}
