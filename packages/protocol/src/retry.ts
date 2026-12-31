/**
 * The one retry (docs/retries.md, which has the policy of every network call and why). Every call the app,
 * the Worker, the AI builder and the sandbox make to a service goes through here:
 *
 *   await apiFetch("read", url, init)                  a request
 *   await withRetry("save", () => tools.addVersion(…))  anything else that may fail
 *
 * Name the policy at the call. Something that could charge, spend, send or publish twice is `never`, unless
 * the service recognises the repeat by an id sent with it (`keyed`).
 */
export interface RetryPolicy {
  /** The wait before each further try; as many tries again as there are waits. */
  readonly waitsMs: readonly number[];
  /** No try starts later than this after the first one did, so a slow failure isn't made twice as slow. */
  readonly limitMs: number;
  /** Each wait is moved by up to this share, either way, so many devices don't all ask again at once. */
  readonly jitter: number;
  /** Tried again even while the device says it is offline: work that would be lost, or that never leaves it. */
  readonly evenOffline?: boolean;
}

export const RETRY_POLICIES = {
  /** Not repeated: it could happen twice, or what called it already asks again or has another way. */
  never: { waitsMs: [], limitMs: 0, jitter: 0 },
  /** Something nobody waits for; its failure shows nothing. */
  quiet: { waitsMs: [2_000], limitMs: 10_000, jitter: 0.3 },
  /** One quick try more, where another way or a person's own press comes next. */
  once: { waitsMs: [500], limitMs: 6_000, jitter: 0.3 },
  /** Reading something a person is waiting for. */
  read: { waitsMs: [400, 1_200], limitMs: 8_000, jitter: 0.3 },
  /** A change the service recognises when it is sent again (an idempotency key). */
  keyed: { waitsMs: [750], limitMs: 16_000, jitter: 0.3 },
  /** A model call: its service is often busy for a few seconds, and the person is told it is trying again. */
  model: { waitsMs: [1_500, 4_000], limitMs: Infinity, jitter: 0.2 },
  /** Keeping or deleting a person's own work: the same write again leaves the same result. */
  save: {
    waitsMs: [1_000, 3_000],
    limitMs: Infinity,
    jitter: 0,
    evenOffline: true,
  },
  /** An order just paid for: Stripe's message about it can be some seconds behind. */
  order: { waitsMs: [2_000, 4_000, 8_000, 16_000], limitMs: 60_000, jitter: 0 },
  /** A tool's request the app turned away because the tool asked a lot this second. */
  busy: {
    waitsMs: [250, 500, 1_000],
    limitMs: Infinity,
    jitter: 0,
    evenOffline: true,
  },
  /** The same for lab.save(), which may wait a little longer. */
  busySave: {
    waitsMs: [250, 500, 1_000, 2_000],
    limitMs: Infinity,
    jitter: 0,
    evenOffline: true,
  },
} as const satisfies Record<string, RetryPolicy>;

export type RetryPolicyName = keyof typeof RETRY_POLICIES;

/** A service that asks for a longer wait than this isn't waited for. */
export const LONGEST_WAIT_MS = 30_000;

export interface RetryOptions<T> {
  /** Stops the waiting and the trying: the person left or cancelled. */
  signal?: AbortSignal | null | undefined;
  /** Whether a failure may pass by itself. Default isTemporaryError. */
  temporary?: (error: unknown) => boolean;
  /** An answer that is itself a passing failure (a 503). The last one is returned when the tries run out. */
  again?: (value: T) => boolean;
  /** How long the service asked to wait, from its answer. An error says it with `retryAfterMs`. */
  retryAfterMs?: (value: T) => number | undefined;
  /** Before each wait. */
  onRetry?: (failed: { value?: T; error?: unknown; waitMs: number }) => void;
  /** For tests. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  now?: () => number;
  random?: () => number;
  online?: () => boolean;
}

const abortReason = (signal: AbortSignal): unknown =>
  signal.reason ?? new DOMException("Aborted", "AbortError");

/** Waits `ms`, or rejects as soon as `signal` aborts. */
export function pause(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortReason(signal));
    const stop = () => {
      clearTimeout(timer);
      reject(abortReason(signal!));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal?.addEventListener("abort", stop, { once: true });
  });
}

/** False only when the device says it has no connection (the Worker and Node don't say). */
const isOnline = () =>
  typeof navigator === "undefined" || navigator.onLine !== false;

/** Statuses that may pass by themselves: a timeout, too many requests, and the server's own failures. */
export function isTemporaryStatus(status: number): boolean {
  return status === 408 || status === 429 || (status >= 500 && status !== 501);
}

/** A browser's, Node's, the Workers runtime's or Firebase's words for a request that got no answer. */
export const NETWORK_FAILURE =
  /load failed|failed to fetch|fetch failed|networkerror|network connection (?:was )?lost|internet connection appears to be offline|network[- ]request[- ]failed/i;

const TEMPORARY_CODES =
  /^(?:(?:auth|firestore)\/)?(?:unavailable|deadline-exceeded|network-request-failed)$/;

const field = (error: unknown, name: string): unknown =>
  (error as Record<string, unknown> | null | undefined)?.[name];

/** Whether an error may pass by itself: no connection, a timeout, or one that says so (`transient`). */
export function isTemporaryError(error: unknown): boolean {
  const transient = field(error, "transient");
  if (typeof transient === "boolean") return transient;
  const name = field(error, "name");
  if (name === "AbortError") return false;
  if (name === "TimeoutError" || name === "NetworkError") return true;
  const code = field(error, "code");
  if (typeof code === "string" && TEMPORARY_CODES.test(code)) return true;
  return NETWORK_FAILURE.test(String(field(error, "message") ?? ""));
}

/** A Retry-After header (seconds, or a date) in milliseconds; undefined when there is none to read. */
export function retryAfterMs(
  headers: Pick<Headers, "get"> | undefined,
  now = Date.now(),
): number | undefined {
  const text = headers?.get("Retry-After")?.trim();
  if (!text) return undefined;
  if (/^\d+$/.test(text)) return Number(text) * 1_000;
  const at = Date.parse(text);
  return Number.isNaN(at) ? undefined : Math.max(0, at - now);
}

/**
 * Runs `attempt`, and again as the policy says while it fails in a way that may pass. It stops at once when
 * `signal` aborts, when the device is offline (unless the policy says otherwise), or when the service asks for more time than there is; the
 * last error is then thrown, or the last answer returned.
 */
export async function withRetry<T>(
  policy: RetryPolicyName | RetryPolicy,
  attempt: () => Promise<T>,
  options: RetryOptions<T> = {},
): Promise<T> {
  const { waitsMs, limitMs, jitter, evenOffline }: RetryPolicy =
    typeof policy === "string" ? RETRY_POLICIES[policy] : policy;
  const signal = options.signal ?? undefined;
  const temporary = options.temporary ?? isTemporaryError;
  const now = options.now ?? Date.now;
  const started = now();
  for (let tried = 0; ; tried++) {
    if (signal?.aborted) throw abortReason(signal);
    let failed: { value: T } | { error: unknown };
    try {
      const value = await attempt();
      if (!options.again?.(value)) return value;
      failed = { value };
    } catch (error) {
      if (signal?.aborted || !temporary(error)) throw error;
      failed = { error };
    }
    const wait = waitsMs[tried];
    const asked =
      "value" in failed
        ? options.retryAfterMs?.(failed.value)
        : field(failed.error, "retryAfterMs");
    const spread = 1 + jitter * (2 * (options.random ?? Math.random)() - 1);
    const waitMs = Math.max(
      Math.round((wait ?? 0) * spread),
      typeof asked === "number" ? asked : 0,
    );
    if (
      wait === undefined ||
      waitMs > LONGEST_WAIT_MS ||
      now() - started + waitMs > limitMs ||
      !(evenOffline || (options.online ?? isOnline)())
    ) {
      if ("value" in failed) return failed.value;
      throw failed.error;
    }
    options.onRetry?.({ ...failed, waitMs });
    await (options.sleep ?? pause)(waitMs, signal);
  }
}

/** `signal`, or `ms` running out (a TimeoutError), whichever is first. */
function within(ms: number, signal?: AbortSignal | null): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  if (!signal) return timeout;
  // Not AbortSignal.any: Safari has it only since 17.4.
  const either = new AbortController();
  for (const source of [signal, timeout]) {
    if (source.aborted) either.abort(source.reason);
    source.addEventListener("abort", () => either.abort(source.reason), {
      once: true,
      signal: either.signal,
    });
  }
  return either.signal;
}

export interface ApiFetchOptions extends Omit<
  RetryOptions<Response>,
  "signal" | "again" | "retryAfterMs"
> {
  /** Sends the request; the runtime's fetch by default. */
  fetch?: typeof fetch | undefined;
  /** How long one try may take, its body included. */
  timeoutMs?: number;
}

/**
 * fetch() with a retry policy. It answers and rejects as fetch does, so the caller reads the status and
 * says what went wrong in its own words. `init.signal` stops the trying too.
 */
export async function apiFetch(
  policy: RetryPolicyName | RetryPolicy,
  url: string | URL,
  init?: RequestInit,
  options: ApiFetchOptions = {},
): Promise<Response> {
  const { fetch: given, timeoutMs, onRetry, ...rest } = options;
  // Called on its own, never as options.fetch(…): Workers throw "Illegal invocation" otherwise.
  const send = given ?? fetch;
  return withRetry(
    policy,
    async () => {
      const each =
        timeoutMs === undefined
          ? init
          : { ...init, signal: within(timeoutMs, init?.signal) };
      return each ? send(url, each) : send(url);
    },
    {
      // fetch rejects only when it got no answer, or was stopped.
      temporary: (error) => field(error, "name") !== "AbortError",
      ...rest,
      signal: init?.signal,
      again: (response) => isTemporaryStatus(response.status),
      retryAfterMs: (response) => retryAfterMs(response.headers),
      onRetry: (failed) => {
        // An answer that won't be read is let go, so its connection is free for the next try.
        void failed.value?.body?.cancel().catch(() => {});
        onRetry?.(failed);
      },
    },
  );
}
