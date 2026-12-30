/** One service's own app, as registered there. */
export interface CloudClient {
  /** Not secret: it is in the Allow screen's address. */
  id: string;
  secret: string;
  /** The one page the service returns to, on the website, for every platform and both services. */
  redirectUri: string;
}

/** What the My files connection (cloud.ts) needs from a cloud storage service: Google Drive or Dropbox. */
export interface CloudProvider {
  /** The address of the service's Allow screen. `hint`: which of their accounts, where it is known. */
  allowUrl(state: string, verifier: string, hint?: string): Promise<string>;
  /** The key that lasts and which account it is of, for the one-time code. Throws when anything is missing. */
  connect(
    code: string,
    verifier: string,
  ): Promise<{ key: string; account: string } | "not_allowed">;
  /** An access token for a device; with `refresh_token` where the service changes the key. Throws KeyEnded. */
  refresh(key: string): Promise<{
    access_token: string;
    expires_in?: number;
    refresh_token?: string;
  }>;
  /** Cancels the key at the service. */
  revoke(key: string): Promise<boolean>;
  /** Cancelling one key cancels every key we have for that cloud account. */
  endsAll: boolean;
  /** The service ends an unused key itself (Google, after six months). */
  keysRunOut: boolean;
}

/** The service said the key is over (taken back, unused, revoked), not that something went wrong. */
export class KeyEnded extends Error {}

export function base64url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** PKCE: what the Allow screen is told of the verifier. */
export async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  return base64url(new Uint8Array(digest));
}
