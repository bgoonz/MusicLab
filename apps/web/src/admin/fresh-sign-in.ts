import { useCallback, useEffect } from "react";
import { useServices } from "../app/services";
import type { AuthService } from "../services/sign-in/auth";

/**
 * A fresh sign-in before a sensitive admin action (E2, Bryan 20 December 2026): marking a refund done, awarding
 * credits, adding or removing an admin, warning or banning someone, taking down their tool. firestore.rules
 * (freshAdmin) and the Worker (freshStaffOnly) refuse these without a sign-in from the last 10 minutes.
 */
export class NotSignedInAgainError extends Error {
  constructor() {
    super(
      "Nothing was changed. This needs you to sign in again: try once more and finish signing in. If no window opened, allow pop-ups for this site.",
    );
  }
}

export async function confirmFreshSignIn(
  auth: Pick<AuthService, "confirmRecentSignIn">,
): Promise<void> {
  try {
    await auth.confirmRecentSignIn();
  } catch {
    throw new NotSignedInAgainError();
  }
}

/**
 * Call what this returns straight after the click (or the dialog's answer), before any other await: phones and
 * Safari only open the sign-in window then. It asks nothing when the sign-in is a few minutes old.
 */
export function useFreshSignIn(): () => Promise<void> {
  const { auth } = useServices();
  useEffect(() => auth.preparePopup(), [auth]);
  return useCallback(() => confirmFreshSignIn(auth), [auth]);
}
