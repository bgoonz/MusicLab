/**
 * What to tell someone when Google sign-in fails, in plain words. Firebase's own messages look like
 * "Firebase: Error (auth/popup-blocked)." and are never shown. Null means say nothing: the person
 * closed the window themselves.
 */
import { t } from "../../i18n";
import { isInAppBrowser } from "../banners/get-app";

export function explainSignInError(
  error: unknown,
  userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent,
): string | null {
  const code = (error as { code?: string } | null)?.code ?? "";
  if (
    code === "auth/popup-closed-by-user" ||
    code === "auth/cancelled-popup-request" ||
    code === "auth/user-cancelled"
  )
    return null;
  if (code !== "auth/network-request-failed" && isInAppBrowser(userAgent))
    return t(
      "Google can't sign you in inside another app. Open this page in Safari or Chrome, then press Sign in there.",
    );
  if (code === "auth/popup-blocked")
    return t(
      "Your browser blocked the sign-in window. Allow pop-ups for this site, then press Sign in again.",
    );
  if (code === "auth/network-request-failed")
    return t(
      "Couldn't reach Google to sign in. Check your connection and try again.",
    );
  if (
    code === "auth/operation-not-allowed" ||
    code === "auth/configuration-not-found"
  )
    return t("Google sign-in isn't enabled for this project yet.");
  // The app's sign-in plugin isn't on this platform yet (Android).
  if (code === "UNIMPLEMENTED")
    return t("Signing in isn't available in this version of the app yet.");
  if (code === "auth/unauthorized-domain")
    return t(
      "This address isn't allowed to sign in. Add it under Authentication → Settings → Authorized domains.",
    );
  return t("Sign-in didn't work. Please try again.");
}
