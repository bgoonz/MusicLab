/**
 * "Your account was deleted." Deleting ends on home, and the live site starts the page again on the way there
 * (services/account/account-cache.ts), so the words wait in this tab until home says them.
 */
const KEY = "practice-lab:account-deleted";

/** The page may start again just after home first said it: until then the words stay to be said once more. */
const SETTLED_MS = 3_000;

export function noteAccountDeleted() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // Storage blocked: the account is deleted all the same.
  }
}

/** Runs `say` when an account was just deleted in this tab. */
export function sayAccountDeleted(say: () => void) {
  try {
    if (sessionStorage.getItem(KEY) === null) return;
    setTimeout(() => sessionStorage.removeItem(KEY), SETTLED_MS);
  } catch {
    return;
  }
  say();
}
