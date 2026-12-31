import { LocalAuthService, type AuthService } from "../services/sign-in/auth";

/**
 * Browser tests set `test:hold-start` in localStorage to keep the app waiting as it starts: "sign-in" (Firebase
 * never says who is signed in) or "account" (signed in, and the account's storage never comes). Only in the
 * dev server (import.meta.env.DEV in services.tsx); a built site never reads it.
 */
export const HOLD_START_KEY = "test:hold-start";

const never = () => new Promise<never>(() => {});

export interface HeldStart {
  auth: AuthService;
  account: { current: () => null; load: () => Promise<never> };
}

export function heldStart(
  hold = globalThis.localStorage?.getItem(HOLD_START_KEY),
): HeldStart | null {
  if (hold !== "sign-in" && hold !== "account") return null;
  const local = new LocalAuthService();
  const auth: AuthService =
    hold === "sign-in"
      ? Object.assign(local, { ready: never(), isReady: () => false })
      : Object.assign(local, {
          currentUser: () => ({
            id: "held",
            name: "Held",
            isGuest: false,
          }),
        });
  return { auth, account: { current: () => null, load: never } };
}
