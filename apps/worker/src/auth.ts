import { createRemoteJWKSet, jwtVerify } from "jose";

/** Google's public keys for Firebase ID tokens (cached by jose between requests). */
const KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

export type VerifyToken = (token: string) => Promise<{ uid: string } | null>;

/**
 * Checks a Firebase Auth ID token the way the Admin SDK does: signed by Google, issued for this
 * project, not expired, and for a real (not anonymous) account. Returns the user's uid, or null.
 */
export function firebaseVerifier(projectId: string): VerifyToken {
  return async (token) => {
    try {
      const { payload } = await jwtVerify(token, KEYS, {
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
        algorithms: ["RS256"],
      });
      const firebase = payload.firebase as { sign_in_provider?: string } | undefined;
      if (typeof payload.sub !== "string" || !payload.sub || firebase?.sign_in_provider === "anonymous") return null;
      return { uid: payload.sub };
    } catch {
      return null;
    }
  };
}

/** Firebase App Check's public keys. */
const APP_CHECK_KEYS = createRemoteJWKSet(new URL("https://firebaseappcheck.googleapis.com/v1/jwks"));

export type VerifyAppCheck = (token: string) => Promise<boolean>;

/**
 * Checks a Firebase App Check token (the X-Firebase-AppCheck header): signed by App Check, for this
 * project (by number), not expired. Used for paid requests once APP_CHECK is "true".
 */
export function appCheckVerifier(projectNumber: string): VerifyAppCheck {
  return async (token) => {
    try {
      await jwtVerify(token, APP_CHECK_KEYS, {
        issuer: `https://firebaseappcheck.googleapis.com/${projectNumber}`,
        audience: `projects/${projectNumber}`,
        algorithms: ["RS256"],
      });
      return true;
    } catch {
      return false;
    }
  };
}
