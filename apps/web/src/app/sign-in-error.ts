/**
 * What to tell someone when Google sign-in fails, in plain words. Firebase's own messages look like
 * "Firebase: Error (auth/popup-blocked)." and are never shown. Null means say nothing: the person
 * closed the window themselves.
 */
export function explainSignInError(error: unknown): string | null {
  const code = (error as { code?: string } | null)?.code ?? "";
  if (
    code === "auth/popup-closed-by-user" ||
    code === "auth/cancelled-popup-request" ||
    code === "auth/user-cancelled"
  )
    return null;
  if (code === "auth/popup-blocked")
    return "Your browser blocked the sign-in window. Allow pop-ups for this site, then press Sign in again.";
  if (code === "auth/network-request-failed")
    return "Couldn't reach Google to sign in. Check your connection and try again.";
  if (
    code === "auth/operation-not-allowed" ||
    code === "auth/configuration-not-found"
  )
    return "Google sign-in isn't enabled for this project yet.";
  // The app's sign-in plugin isn't on this platform yet (Android).
  if (code === "UNIMPLEMENTED")
    return "Signing in isn't available in this version of the app yet.";
  if (code === "auth/unauthorized-domain")
    return "This address isn't allowed to sign in. Add it under Authentication → Settings → Authorized domains.";
  return "Sign-in didn't work. Please try again.";
}
