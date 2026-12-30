import { apiFetch } from "@practice-lab/protocol";
import { KeyEnded, codeChallenge, type CloudProvider } from "./provider";

/**
 * Dropbox's side of the My files connection (cloud.ts has the flow; docs/plans/my-files-sync.md#dropbox-second). Our
 * Dropbox app is an "App folder" one, so a key reaches only `Apps/Practice Lab`. Nothing here logs a code or a key.
 */

export const DROPBOX = "dropbox";
/** See the files there, read them, write them. Not `account_info.read`: no name or email address is asked for. */
export const DROPBOX_SCOPES = [
  "files.metadata.read",
  "files.content.read",
  "files.content.write",
] as const;

const TOKEN = "https://api.dropboxapi.com/oauth2/token";

export interface DropboxClient {
  /** The app key, which isn't secret. */
  id: string;
  secret: string;
  redirectUri: string;
}

export function dropbox(
  client: DropboxClient,
  send?: typeof fetch,
): CloudProvider {
  const ask = (policy: "never" | "once", values: Record<string, string>) =>
    apiFetch(
      policy,
      TOKEN,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          ...values,
          client_id: client.id,
          client_secret: client.secret,
        }).toString(),
      },
      { fetch: send },
    );

  const refresh: CloudProvider["refresh"] = async (key) => {
    const response = await ask("once", {
      grant_type: "refresh_token",
      refresh_token: key,
    });
    const body = (await response.json().catch(() => null)) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
    } | null;
    if (body?.error === "invalid_grant") throw new KeyEnded();
    if (!response.ok || !body?.access_token)
      throw new Error(`token refresh ${response.status}`);
    // The key itself never changes or runs out.
    return {
      access_token: body.access_token,
      expires_in: body.expires_in ?? 14_400,
    };
  };

  return {
    async allowUrl(state, verifier) {
      const url = new URL("https://www.dropbox.com/oauth2/authorize");
      url.search = new URLSearchParams({
        client_id: client.id,
        redirect_uri: client.redirectUri,
        response_type: "code",
        scope: DROPBOX_SCOPES.join(" "),
        state,
        code_challenge: await codeChallenge(verifier),
        code_challenge_method: "S256",
        // Without it there is no key that lasts.
        token_access_type: "offline",
      }).toString();
      return url.toString();
    },

    /** Never repeated: the code works once. */
    async connect(code, verifier) {
      const response = await ask("never", {
        grant_type: "authorization_code",
        code,
        code_verifier: verifier,
        redirect_uri: client.redirectUri,
      });
      if (!response.ok) throw new Error(`code exchange ${response.status}`);
      const got = (await response.json()) as {
        refresh_token?: string;
        scope?: string;
        /** Dropbox's own id for the account, which comes along by itself. */
        account_id?: string;
      };
      const given = (got.scope ?? "").split(" ");
      if (!DROPBOX_SCOPES.every((scope) => given.includes(scope)))
        return "not_allowed";
      if (!got.refresh_token || !got.account_id)
        throw new Error("code exchange gave no lasting key");
      return { key: got.refresh_token, account: got.account_id };
    },

    refresh,

    /** Dropbox cancels a key by an access token made from it. */
    async revoke(key) {
      let token: string;
      try {
        token = (await refresh(key)).access_token;
      } catch (error) {
        if (error instanceof KeyEnded) return true;
        throw error;
      }
      const response = await apiFetch(
        "once",
        "https://api.dropboxapi.com/2/auth/token/revoke",
        { method: "POST", headers: { Authorization: `Bearer ${token}` } },
        { fetch: send },
      );
      // 401: a first try had arrived.
      return response.ok || response.status === 401;
    },

    // Each connection has a key of its own, and the others go on.
    endsAll: false,
    // Dropbox never ends a key by itself, so an unused one has to be cancelled.
    keysRunOut: false,
  };
}
