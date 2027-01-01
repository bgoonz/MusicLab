import { workerFetch } from "../../../services/worker-request";
import { isService, type ServiceId } from "../../connect/cloud-name";
import { CloudError } from "./cloud-service";
import type { AccessTokens } from "./google-drive";

/**
 * The Worker's side of the connection to Google Drive or Dropbox (apps/worker/src/files/cloud.ts), for the
 * signed-in account. The key that lasts stays there; here is only the token of a few hours, in memory.
 */

/** Where each service's Allow screen is. */
const ALLOW: Record<ServiceId, string> = {
  "google-drive": "https://accounts.google.com",
  dropbox: "https://www.dropbox.com",
};

/** The signed-in person, as far as this needs them. */
export interface Account {
  id: string;
  idToken(): Promise<string | null>;
}

export interface Connection {
  service: ServiceId;
  id: string;
  /** The service took the key back; connect again. */
  ended: boolean;
  /** The one My files uses, on every device of the account. An older Worker doesn't say. */
  inUse?: boolean;
  /** When the musician said to use this one, by the Worker's clock; null if they never did. */
  chosenAt?: number | null;
}

export interface Connections {
  /** What this account can connect here. */
  available: ServiceId[];
  /** They sign in with Google, so there is no account to choose. */
  googleAccount: boolean;
  /** Moving the files from one service to the other is on for this account. An older Worker doesn't say. */
  canMove: boolean;
  connections: Connection[];
}

export type FinishResult =
  | "connected"
  /** Connected too, while My files goes on with the other service. */
  | "beside"
  /** Access was left unticked or refused. */
  | "not_allowed"
  /** Too old, used already, or started by another account. */
  | "invalid"
  | "failed";

export type Ask = (
  path: string,
  idToken: string | null,
  body?: object,
) => Promise<Response>;

const askWorker: Ask = (path, idToken, body) =>
  workerFetch(path, { idToken, body, appCheck: false });

/** A minute early, so that a token doesn't run out on its way. */
const EARLY_MS = 60_000;

export class DriveAccount {
  constructor(
    readonly account: Account,
    private readonly send: Ask = askWorker,
  ) {}

  async #ask(path: string, body?: object): Promise<Response> {
    const idToken = await this.account.idToken();
    if (!idToken) throw new CloudError("signed-out");
    return this.send(path, idToken, body);
  }

  async connections(): Promise<Connections> {
    const response = await this.#ask("/cloud/connections");
    if (!response.ok) throw new Error(`Connections ${response.status}`);
    const answer = (await response.json()) as {
      available: string[];
      googleAccount?: boolean;
      canMove?: boolean;
      connections: (Omit<Connection, "service"> & { service: string })[];
    };
    return {
      available: answer.available.filter(isService),
      googleAccount: answer.googleAccount === true,
      canMove: answer.canMove === true,
      connections: answer.connections.flatMap(
        ({ service, id, ended, inUse = false, chosenAt = null }) =>
          isService(service) ? [{ service, id, ended, inUse, chosenAt }] : [],
      ),
    };
  }

  /** The address of the service's Allow screen. */
  async start(service: ServiceId): Promise<string> {
    const response = await this.#ask("/cloud/start", { service });
    if (!response.ok) throw new Error(`Start ${response.status}`);
    const { url } = (await response.json()) as { url: string };
    if (new URL(url).origin !== ALLOW[service])
      throw new Error(`Not ${service}'s address`);
    return url;
  }

  async finish(state: string, code: string): Promise<FinishResult> {
    const response = await this.#ask("/cloud/finish", { state, code });
    if (response.ok) return "connected";
    const { status } = (await response.json().catch(() => ({}))) as {
      status?: string;
    };
    return status === "not_allowed" || status === "invalid" ? status : "failed";
  }

  /** My files uses this one from now on. */
  async use(service: ServiceId): Promise<void> {
    const response = await this.#ask("/cloud/use", { service });
    if (!response.ok) throw new Error(`Use ${response.status}`);
  }

  /** Without a service, every key of the account goes. */
  async disconnect(service?: ServiceId): Promise<{ cancelled: boolean }> {
    const response = await this.#ask("/cloud/disconnect", { service });
    if (!response.ok) throw new Error(`Disconnect ${response.status}`);
    const answer = (await response.json()) as { cancelled?: boolean };
    return { cancelled: answer.cancelled === true };
  }

  /** Tokens for this connection only: another one's would put these files in someone else's storage. */
  tokens(
    service: ServiceId,
    connection: string,
    now = () => Date.now(),
  ): AccessTokens {
    let held: { token: string; until: number } | null = null;
    let asking: Promise<string> | null = null;
    const ask = async () => {
      let response: Response;
      try {
        response = await this.#ask("/cloud/token", { service });
      } catch (error) {
        throw error instanceof CloudError ? error : new CloudError("offline");
      }
      if (response.status === 401 || response.status === 404)
        throw new CloudError("signed-out");
      if (response.status === 409) throw new CloudError("signed-out");
      // Drive was switched off for everyone (CLOUD_SYNC): My files asks how things stand, and carries on without it.
      if (response.status === 503) {
        const answer = (await response.json().catch(() => ({}))) as {
          status?: string;
        };
        throw new CloudError(answer.status === "off" ? "signed-out" : "failed");
      }
      if (response.status === 429) throw new CloudError("busy");
      if (!response.ok) throw new CloudError("failed");
      const answer = (await response.json()) as {
        accessToken: string;
        expiresInMs: number;
        connection: string;
      };
      if (answer.connection !== connection) throw new CloudError("signed-out");
      held = {
        token: answer.accessToken,
        until: now() + answer.expiresInMs - EARLY_MS,
      };
      return answer.accessToken;
    };
    return {
      get: async () => {
        if (held && held.until > now()) return held.token;
        return (asking ??= ask().finally(() => (asking = null)));
      },
      refuse: (token) => {
        if (held?.token === token) held = null;
      },
    };
  }
}
