import { pause, withRetry } from "@practice-lab/protocol";
import { msg, t } from "../../i18n";
import { AppleAccountError } from "../sign-in/sign-in-method";

/**
 * Deleting an account, in an order that can't leave an empty account behind: a fresh sign-in first
 * (Firebase refuses to delete an account signed in more than about 5 minutes ago), and only then the
 * data, the profile, the refund request and the account itself.
 */
export interface AccountDeletionSteps {
  /** A recent sign-in, asking again (a popup) when needed. Throws when cancelled or blocked. */
  confirmSignIn(): Promise<void>;
  /**
   * Everything stored for the account, its shares and its profiles, in order. Each one can be run again:
   * it is tried a few times, and pressing Delete again starts over from the first.
   */
  deleteData: (() => Promise<void>)[];
  /**
   * Refunds unused credit; needs the ID token, so it runs before the account goes. Throws when it couldn't, and
   * the account is kept: once it's gone, nobody can ask for that credit.
   */
  requestRefund(): Promise<void>;
  deleteUser(): Promise<void>;
}

/** Shown when the sign-in wasn't confirmed: nothing has been deleted. */
export const SIGN_IN_NOT_CONFIRMED = msg(
  "Nothing was deleted. Google needs you to sign in again before your account can be deleted. Try again and finish signing in; if no sign-in window opened, allow pop-ups for this site.",
);

/** The same for an account made with Apple in the iPhone app, which only the app can ask to sign in again. */
export const DELETE_IN_THE_APP = msg(
  "Nothing was deleted. You sign in with Apple, and only the iPhone app can confirm that. Delete your account there, in Settings.",
);

export class SignInNotConfirmedError extends Error {
  constructor(readonly reason: unknown) {
    super(
      t(
        reason instanceof AppleAccountError
          ? DELETE_IN_THE_APP
          : SIGN_IN_NOT_CONFIRMED,
      ),
    );
  }
}

/** Whether Firebase refused because the sign-in is more than about 5 minutes old. */
const signInTooOld = (reason: unknown) =>
  (reason as { code?: unknown } | null)?.code === "auth/requires-recent-login";

/** The refund step's failure: everything before it is already removed. */
class RefundNotMadeError extends Error {
  constructor(readonly reason: unknown) {
    super("The unused credit couldn't be refunded.");
  }
}

/** What stopped the deletion, in words. */
function whyNotDeleted(reason: unknown): string {
  if (reason instanceof RefundNotMadeError)
    return t(
      "Your account isn't deleted yet: what was in it is gone, but we couldn't refund any unused credit, so the account was kept. Delete your account again to finish. If it keeps failing, use the contact form on the About page.",
    );
  if (signInTooOld(reason))
    return t(
      "Your account isn't deleted yet: it took so long that you need to sign in again. Delete your account again to finish.",
    );
  return t(
    "Your account isn't deleted yet: some of what's in it couldn't be removed. Check your connection and delete your account again to finish.",
  );
}

/** Not everything could be finished, so the account was kept: pressing Delete again carries on. */
export class AccountNotDeletedError extends Error {
  constructor(readonly reason: unknown) {
    super(whyNotDeleted(reason));
  }
}

/** Each step can be done twice with the same result, so any failure is tried again. */
const withRetries = (
  step: () => Promise<void>,
  sleep: (ms: number) => Promise<void>,
) => withRetry("save", step, { temporary: () => true, sleep });

/**
 * Call from the click that confirms the deletion, with no await before it, so the sign-in popup can
 * still open on phones and Safari.
 */
export async function deleteAccountInOrder(
  steps: AccountDeletionSteps,
  wait = pause,
): Promise<void> {
  try {
    await steps.confirmSignIn();
  } catch (error) {
    throw new SignInNotConfirmedError(error);
  }
  try {
    for (const step of steps.deleteData) await withRetries(step, wait);
    await withRetries(() => steps.requestRefund(), wait).catch((error) => {
      throw new RefundNotMadeError(error);
    });
    await steps.deleteUser();
  } catch (error) {
    throw new AccountNotDeletedError(error);
  }
}
