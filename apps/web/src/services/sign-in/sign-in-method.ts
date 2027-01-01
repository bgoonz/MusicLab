import { IS_NATIVE } from "../../platform";

/**
 * How someone signs in. The website offers Google; the app offers Sign in with Apple and Google, as
 * Apple requires of an app with Google sign-in (guideline 4.8, docs/plans/phone-apps/capacitor-app.md#sign-in).
 */
export type SignInMethod = "google" | "apple";

/** The sign-in button's words: the app's button opens a choice of Apple or Google. */
export const SIGN_IN_LABEL = IS_NATIVE ? "Sign in" : "Sign in with Google";

/** The website can't ask an account made with Apple to sign in again: only the iPhone app can. */
export class AppleAccountError extends Error {}

type Chooser = () => Promise<SignInMethod | null>;
let chooser: Chooser | null = null;
let waiting: ((next: Chooser) => void)[] = [];

/** The app's choice sheet (app/account/SignInChooser.tsx) registers itself here while it's mounted. */
export function setSignInChooser(next: Chooser | null): void {
  chooser = next;
  if (!next) return;
  const ready = waiting;
  waiting = [];
  for (const resolve of ready) resolve(next);
}

/**
 * Ask how to sign in: null when the person closes the choice. The website has nothing to ask (Google).
 * In the app a Sign in pressed before the sheet's code has loaded waits for it.
 */
export function chooseSignInMethod(
  native = IS_NATIVE,
): Promise<SignInMethod | null> {
  if (chooser) return chooser();
  if (!native) return Promise.resolve("google");
  return new Promise<Chooser>((resolve) => waiting.push(resolve)).then((next) =>
    next(),
  );
}

/** Thrown when someone closes the choice or the sign-in sheet: app/account/sign-in-error.ts says nothing. */
export function signInCancelled(): Error {
  return Object.assign(new Error("Sign-in was cancelled."), {
    code: "auth/user-cancelled",
  });
}
