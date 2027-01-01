import {
  DeferredAuthService,
  type AppUser,
  type HandoffResult,
  type LoadedAuth,
} from "../sign-in/auth";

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
 */
export interface AccountCacheSteps {
  /** Whether everything the account wrote has reached the server (firebase.ts, accountWritesSettled). */
  settled(): Promise<boolean>;
  /**
   * The app's own copies of the account's progress: all of them, or only what the account has. With all of them, what
   * it returns is waited for, and never fails or takes long.
   */
  forgetProgress(uid: string, all: boolean): void | Promise<void>;
  /** Firestore's copy goes at the next start (firebase.ts, markAccountCacheForClearing). */
  markForClearing(): void;
  /** My files in this browser (files/sync/drive-files.ts). Neither may fail or take long. */
  files?: {
    /** The last ones get a moment to go up. */
    send(): Promise<void>;
    /** What is safely in the musician's Drive goes from here; all of it when the account is gone. */
    leave(deleted: string | null): Promise<void>;
    /** Says what stayed, where the page doesn't start again: then the start does it (files/connect/FilesSync.tsx). */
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
  void steps.forgetProgress(uid, false);
  // A write still waiting lives in Firestore's copy too: keep it, so it is sent at the next sign-in.
  if (!settled) {
    await steps.files?.say?.().catch(() => {});
    return "kept";
  }
  steps.markForClearing();
  steps.restart();
  return "cleared";
}

/**
 * Another account takes this one's place (a sign-in link from the app, after a yes): the same goes as at sign-out.
 * `switchTo` signs the other one in; it calls `leaving` with the account here once the person said yes, while that
 * one is still signed in. The page always starts again, so nothing of the first account stays on it either.
 */
export async function switchAndClear(
  switchTo: (leaving: (uid: string) => Promise<void>) => Promise<HandoffResult>,
  steps: AccountCacheSteps,
): Promise<HandoffResult> {
  const left: { uid?: string; settled?: boolean } = {};
  const result = await switchTo(async (uid) => {
    const [settled] = await Promise.all([
      steps.settled().catch(() => false),
      steps.files?.send().catch(() => {}),
    ]);
    left.uid = uid;
    left.settled = settled;
  });
  if (result !== "signed_in" || left.uid === undefined) return result;
  await steps.files?.leave(null).catch(() => {});
  void steps.forgetProgress(left.uid, false);
  // Firestore clears its whole copy: not while a write of the first account still waits in it, nor one the
  // second made as it came in.
  if (left.settled && (await steps.settled().catch(() => false)))
    steps.markForClearing();
  steps.restart();
  return result;
}

/** After the account is deleted: nothing of it stays here. */
export async function deleteAccountAndClear(
  uid: string,
  deleteAccount: () => Promise<void>,
  steps: AccountCacheSteps,
): Promise<void> {
  await deleteAccount();
  await steps.files?.leave(uid).catch(() => {});
  await steps.forgetProgress(uid, true);
  steps.markForClearing();
  steps.restart("/");
}

/** The app's Auth (DeferredAuthService) with sign-out and deletion clearing the account's data here. */
export class AccountCacheAuth extends DeferredAuthService {
  constructor(
    loader: () => Promise<LoadedAuth>,
    private readonly steps: AccountCacheSteps,
  ) {
    super(loader);
    // An account that ends by itself (signed out in another tab, or by Firebase): the practice progress the server
    // already has goes. Whether Firestore's copy still holds something unsent can't be known by then, so it stays.
    let last = this.currentUser();
    this.onChange((user) => {
      // The same account with a new name hasn't ended.
      if (!last.isGuest && last.id !== user.id)
        void this.steps.forgetProgress(last.id, false);
      last = user;
    });
  }

  override async signOut() {
    const user = this.currentUser();
    if (user.isGuest) return super.signOut();
    await signOutAndClear(user.id, () => super.signOut(), this.steps);
  }

  override signInWithHandoff(
    customToken: string,
    ask: (current: AppUser) => boolean | Promise<boolean>,
  ) {
    return switchAndClear(
      (leaving) =>
        super.signInWithHandoff(customToken, async (current) => {
          if (!(await ask(current))) return false;
          await leaving(current.id);
          return true;
        }),
      this.steps,
    );
  }

  override async deleteAccount() {
    const uid = this.currentUser().id;
    await deleteAccountAndClear(uid, () => super.deleteAccount(), this.steps);
  }
}
