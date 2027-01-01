import { apiFetch, type RetryPolicyName } from "@practice-lab/protocol";
import { appCheckHeaders } from "./sign-in/app-check";
import { FREE_API } from "./ai/builds/generation";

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
  /**
   * How often it may be asked again (docs/retries.md). A GET is a "read"; a POST is sent once ("never")
   * unless it names a policy, which only one that can't charge, use up or send anything twice may do.
   */
  retry?: RetryPolicyName;
  /** Stops the request, and any more tries, when the person leaves or cancels. */
  signal?: AbortSignal;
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
  const signal = request.signal ? { signal: request.signal } : {};
  return post
    ? apiFetch(request.retry ?? "never", url, {
        method: "POST",
        headers,
        body: JSON.stringify(request.body),
        ...signal,
      })
    : apiFetch(request.retry ?? "read", url, { headers, ...signal });
}
