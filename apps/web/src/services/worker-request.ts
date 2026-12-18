import { appCheckHeaders } from "./app-check";
import { FREE_API } from "./generation";

export interface WorkerRequest {
  /**
   * The signed-in person's Firebase ID token, sent as `Authorization: Bearer …`. Null sends no
   * Authorization: the Worker refuses that as signed out, except for the few routes open to visitors.
   */
  idToken: string | null;
  /** A JSON body. With one, the request is a POST; without, a GET. */
  body?: unknown;
  /**
   * Send an App Check token. The Worker checks it on every request that spends money or free AI
   * (and issues TURN relay hours); `protected-requests.test.ts` lists them. Reads that only need
   * the ID token, and the public relay offer, leave it off.
   */
  appCheck: boolean;
  /** The Worker's address; the free-AI Worker by default. */
  api?: string;
}

/**
 * A plain JSON request to the Worker (streamed requests use `postStream`). Returns the response
 * as it is, so each caller keeps its own reading of the status and its own words for a failure.
 */
export async function workerFetch(
  path: string,
  request: WorkerRequest,
): Promise<Response> {
  const post = request.body !== undefined;
  const headers: Record<string, string> = {
    ...(request.idToken ? { Authorization: `Bearer ${request.idToken}` } : {}),
    ...(post ? { "Content-Type": "application/json" } : {}),
    ...(request.appCheck ? await appCheckHeaders() : {}),
  };
  const url = `${request.api ?? FREE_API}${path}`;
  return post
    ? fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(request.body),
      })
    : fetch(url, { headers });
}
