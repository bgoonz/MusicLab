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
