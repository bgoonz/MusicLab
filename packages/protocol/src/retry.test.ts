import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LONGEST_WAIT_MS,
  RETRY_POLICIES,
  apiFetch,
  isTemporaryError,
  isTemporaryStatus,
  pause,
  retryAfterMs,
  withRetry,
  type RetryPolicyName,
} from "./retry";

const dropped = () => new TypeError("Failed to fetch");

/** A clock that moves only when the retry waits, so nothing here takes real time. */
function clock() {
  let at = 0;
  const waited: number[] = [];
  return {
    waited,
    pass: (ms: number) => void (at += ms),
    options: {
      now: () => at,
      random: () => 0.5, // the middle: no jitter
      online: () => true,
      sleep: async (ms: number) => {
        waited.push(ms);
        at += ms;
      },
    },
  };
}

describe("withRetry", () => {
  it("tries again after each of the policy's waits, then throws the last error", async () => {
    const time = clock();
    const attempt = vi.fn(async () => {
      throw dropped();
    });
    await expect(withRetry("read", attempt, time.options)).rejects.toThrow(
      "Failed to fetch",
    );
    expect(attempt).toHaveBeenCalledTimes(3);
    expect(time.waited).toEqual([400, 1_200]);
  });

  it("stops as soon as it works", async () => {
    const time = clock();
    const attempt = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(dropped())
      .mockResolvedValue("here");
    expect(await withRetry("read", attempt, time.options)).toBe("here");
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it("never means once: what could charge, spend, send or publish isn't repeated", async () => {
    const attempt = vi.fn(async () => {
      throw dropped();
    });
    await expect(withRetry("never", attempt)).rejects.toThrow();
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("doesn't repeat a failure that won't pass", async () => {
    const attempt = vi.fn(async () => {
      throw Object.assign(new Error("no"), { code: "permission-denied" });
    });
    await expect(withRetry("read", attempt, clock().options)).rejects.toThrow(
      "no",
    );
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("doesn't try while offline", async () => {
    const attempt = vi.fn(async () => {
      throw dropped();
    });
    await expect(
      withRetry("read", attempt, { ...clock().options, online: () => false }),
    ).rejects.toThrow();
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("keeps trying to save a person's work through a moment offline", async () => {
    const attempt = vi.fn(async () => "saved").mockRejectedValueOnce(dropped());
    await expect(
      withRetry("save", attempt, { ...clock().options, online: () => false }),
    ).resolves.toBe("saved");
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it("starts no try after the policy's limit: a slow failure isn't made twice as slow", async () => {
    const time = clock();
    const attempt = vi.fn(async () => {
      time.pass(RETRY_POLICIES.once.limitMs);
      throw dropped();
    });
    await expect(withRetry("once", attempt, time.options)).rejects.toThrow();
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("stops waiting the moment the person leaves", async () => {
    const leaving = new AbortController();
    const attempt = vi.fn(async () => {
      throw dropped();
    });
    const run = withRetry("save", attempt, {
      signal: leaving.signal,
      online: () => true,
      onRetry: () => queueMicrotask(() => leaving.abort()),
    });
    await expect(run).rejects.toMatchObject({ name: "AbortError" });
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("doesn't start for someone already gone", async () => {
    const attempt = vi.fn(async () => "x");
    await expect(
      withRetry("read", attempt, { signal: AbortSignal.abort() }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(attempt).not.toHaveBeenCalled();
  });

  it("spreads its waits, within the policy's share", async () => {
    for (const random of [0, 0.999]) {
      const time = clock();
      await withRetry(
        "read",
        async () => {
          throw dropped();
        },
        { ...time.options, random: () => random },
      ).catch(() => {});
      expect(time.waited[0]).toBeGreaterThanOrEqual(400 * 0.7);
      expect(time.waited[0]).toBeLessThanOrEqual(400 * 1.3);
    }
  });

  it("waits as long as an error asks, and gives up when that is too long", async () => {
    const time = clock();
    const busy = (ms: number) => async () => {
      throw Object.assign(new Error("busy"), {
        transient: true,
        retryAfterMs: ms,
      });
    };
    await withRetry("model", busy(9_000), time.options).catch(() => {});
    expect(time.waited).toEqual([9_000, 9_000]);
    const long = clock();
    await withRetry("model", busy(LONGEST_WAIT_MS + 1), long.options).catch(
      () => {},
    );
    expect(long.waited).toEqual([]);
  });
});

describe("the policies", () => {
  it("grow their waits, and none but never is without one", () => {
    for (const [name, { waitsMs }] of Object.entries(RETRY_POLICIES)) {
      expect(
        [...waitsMs].sort((a, b) => a - b),
        name,
      ).toEqual([...waitsMs]);
      expect(waitsMs.length > 0, name).toBe(name !== "never");
    }
  });

  it("keep someone who is waiting on a read under two seconds more", () => {
    const longest = (name: RetryPolicyName) => {
      const { waitsMs, jitter } = RETRY_POLICIES[name];
      return waitsMs.reduce((sum, ms) => sum + ms * (1 + jitter), 0);
    };
    expect(longest("once")).toBeLessThan(1_000);
    expect(longest("read")).toBeLessThan(2_100);
  });
});

describe("what may pass by itself", () => {
  it("408, 429 and the server's own failures; no other 4xx", () => {
    for (const status of [408, 429, 500, 502, 503, 504, 520])
      expect(isTemporaryStatus(status), String(status)).toBe(true);
    for (const status of [
      200, 304, 400, 401, 402, 403, 404, 409, 422, 425, 501,
    ])
      expect(isTemporaryStatus(status), String(status)).toBe(false);
  });

  it("no connection, a timeout, Firebase saying it is unavailable", () => {
    for (const message of [
      "Load failed",
      "Failed to fetch",
      "NetworkError when attempting to fetch resource.",
      "fetch failed",
      "Network connection lost.",
    ])
      expect(isTemporaryError(new TypeError(message)), message).toBe(true);
    expect(isTemporaryError(new DOMException("", "TimeoutError"))).toBe(true);
    for (const code of ["unavailable", "auth/network-request-failed"])
      expect(isTemporaryError({ code }), code).toBe(true);
  });

  it("not a bug, a refusal, a cancel or nothing at all", () => {
    for (const error of [
      new TypeError("x is not a function"),
      new DOMException("", "AbortError"),
      { code: "auth/popup-blocked" },
      { code: "permission-denied" },
      { transient: false, name: "TimeoutError" },
      null,
      undefined,
    ])
      expect(isTemporaryError(error)).toBe(false);
  });
});

describe("retryAfterMs", () => {
  const read = (value: string) =>
    retryAfterMs(
      new Headers({ "Retry-After": value }),
      Date.parse("2026-12-29T12:00:00Z"),
    );
  it("reads seconds and dates, and nothing from anything else", () => {
    expect(read("7")).toBe(7_000);
    expect(read("Tue, 29 Dec 2026 12:00:20 GMT")).toBe(20_000);
    expect(read("Tue, 29 Dec 2026 11:00:00 GMT")).toBe(0);
    expect(read("soon")).toBeUndefined();
    expect(retryAfterMs(new Headers())).toBeUndefined();
  });
});

describe("apiFetch", () => {
  const answer = (status: number, headers?: HeadersInit) =>
    new Response(status === 204 ? null : "{}", { status, headers });

  it("asks again after a 503 and gives the answer that came", async () => {
    const time = clock();
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(answer(503))
      .mockResolvedValue(answer(200));
    const response = await apiFetch("read", "https://x.test", undefined, {
      ...time.options,
      fetch: send,
    });
    expect(response.status).toBe(200);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("gives the last answer when the tries run out, still readable", async () => {
    const send = vi.fn<typeof fetch>(async () => answer(503));
    const response = await apiFetch("read", "https://x.test", undefined, {
      ...clock().options,
      fetch: send,
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({});
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("doesn't repeat a refusal", async () => {
    for (const status of [400, 401, 403, 404, 409]) {
      const send = vi.fn<typeof fetch>(async () => answer(status));
      await apiFetch("read", "https://x.test", undefined, { fetch: send });
      expect(send, String(status)).toHaveBeenCalledTimes(1);
    }
  });

  it("honours Retry-After, and gives up when it is past the limit", async () => {
    const time = clock();
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(answer(429, { "Retry-After": "3" }))
      .mockResolvedValueOnce(answer(429, { "Retry-After": "60" }));
    const response = await apiFetch("read", "https://x.test", undefined, {
      ...time.options,
      fetch: send,
    });
    expect(time.waited).toEqual([3_000]);
    expect(response.status).toBe(429);
  });

  it("sends the same request each time, its idempotency key included", async () => {
    const send = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(dropped())
      .mockResolvedValue(answer(200));
    const init = {
      method: "POST",
      headers: { "Idempotency-Key": "one" },
      body: "a=1",
    };
    await apiFetch("keyed", "https://x.test", init, {
      ...clock().options,
      fetch: send,
    });
    expect(send.mock.calls).toEqual([
      ["https://x.test", init],
      ["https://x.test", init],
    ]);
  });

  it("gives each try its own time, and stops for the caller's signal", async () => {
    const signals: AbortSignal[] = [];
    const never: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        const signal = init!.signal!;
        signals.push(signal);
        signal.addEventListener("abort", () => reject(signal.reason));
      });
    const timed = await apiFetch("once", "https://x.test", undefined, {
      ...clock().options,
      fetch: never,
      timeoutMs: 5,
    }).catch((error: unknown) => error);
    expect(timed).toMatchObject({ name: "TimeoutError" });
    expect(signals).toHaveLength(2);

    const leaving = new AbortController();
    const left = apiFetch(
      "once",
      "https://x.test",
      { signal: leaving.signal },
      { ...clock().options, fetch: never, timeoutMs: 10_000 },
    );
    leaving.abort();
    await expect(left).rejects.toMatchObject({ name: "AbortError" });
    expect(signals).toHaveLength(3);
  });
});

describe("pause", () => {
  afterEach(() => vi.useRealTimers());
  it("ends early, rejecting, when its signal aborts", async () => {
    vi.useFakeTimers();
    const stop = new AbortController();
    const waiting = pause(60_000, stop.signal);
    stop.abort();
    await expect(waiting).rejects.toMatchObject({ name: "AbortError" });
    expect(vi.getTimerCount()).toBe(0);
  });
});
