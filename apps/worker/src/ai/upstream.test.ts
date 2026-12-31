import { beforeEach, describe, expect, it } from "vitest";
import { levelFor, resetUpstreamCache, upstreamCredit } from "./upstream";

describe("OpenRouter credit watch", () => {
  beforeEach(resetUpstreamCache);

  it("grades the remaining credit", () => {
    expect(levelFor(null, 20, 5)).toBe("unknown");
    expect(levelFor(50, 20, 5)).toBe("ok");
    expect(levelFor(12, 20, 5)).toBe("low");
    expect(levelFor(4, 20, 5)).toBe("out");
  });

  it("reads the account's credits with a management key, else the key's own limit", async () => {
    const seen: string[] = [];
    const fetcher = (async (url: string) => {
      seen.push(url);
      return url.endsWith("/credits")
        ? Response.json({ data: { total_credits: 100, total_usage: 97 } })
        : Response.json({ data: { limit_remaining: 40 } });
    }) as unknown as typeof fetch;
    expect(
      await upstreamCredit({
        apiKey: "k",
        managementKey: "m",
        lowUsd: 20,
        stopUsd: 5,
        now: 1,
        fetch: fetcher,
      }),
    ).toMatchObject({
      level: "out",
      remainingUsd: 3,
      accountUsd: 3,
      keyUsd: 40,
      account: "known",
    });
    resetUpstreamCache();
    expect(
      await upstreamCredit({
        apiKey: "k",
        lowUsd: 20,
        stopUsd: 5,
        now: 2,
        fetch: fetcher,
      }),
    ).toMatchObject({ level: "ok", remainingUsd: 40 });
    expect(seen.at(-1)).toContain("/key");
  });

  it("says the account's balance is unknown without the management key (8 December: $2.82 left, unseen)", async () => {
    const fetcher = (async (url: string) =>
      url.endsWith("/credits")
        ? Response.json({ data: { total_credits: 100, total_usage: 97.18 } })
        : Response.json({
            data: { limit_remaining: 270 },
          })) as unknown as typeof fetch;
    const credit = await upstreamCredit({
      apiKey: "k",
      lowUsd: 20,
      stopUsd: 5,
      now: 1,
      fetch: fetcher,
    });
    expect(credit).toMatchObject({
      level: "ok",
      remainingUsd: 270,
      accountUsd: null,
      keyUsd: 270,
      account: "unknown",
      accountProblem: "no_management_key",
    });
  });

  it("doesn't block when it can't tell", async () => {
    const fetcher = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(
      await upstreamCredit({
        apiKey: "k",
        lowUsd: 20,
        stopUsd: 5,
        now: 1,
        fetch: fetcher,
      }),
    ).toMatchObject({ level: "unknown" });
  });

  it("stops on the key's own limit even when the account has money (bug-hunt M)", async () => {
    const fetcher = (async (url: string) =>
      url.endsWith("/credits")
        ? Response.json({ data: { total_credits: 500, total_usage: 100 } })
        : Response.json({
            data: { limit_remaining: 1 },
          })) as unknown as typeof fetch;
    expect(
      await upstreamCredit({
        apiKey: "k",
        managementKey: "m",
        lowUsd: 20,
        stopUsd: 5,
        now: 1,
        fetch: fetcher,
      }),
    ).toMatchObject({
      level: "out",
      remainingUsd: 1,
      accountUsd: 400,
      keyUsd: 1,
    });
  });

  it("still reads the key when the credits answer isn't JSON (bug-hunt N)", async () => {
    const fetcher = (async (url: string) =>
      url.endsWith("/credits")
        ? new Response("<html>502</html>", { status: 502 })
        : Response.json({
            data: { limit_remaining: 12 },
          })) as unknown as typeof fetch;
    expect(
      await upstreamCredit({
        apiKey: "k",
        managementKey: "m",
        lowUsd: 20,
        stopUsd: 5,
        now: 1,
        fetch: fetcher,
      }),
    ).toMatchObject({
      level: "low",
      remainingUsd: 12,
      accountUsd: null,
      account: "unknown",
      accountProblem: "read_failed",
    });
  });

  it("tells a refused key from one that couldn't be read", async () => {
    const read = async (status: number) => {
      resetUpstreamCache();
      return upstreamCredit({
        apiKey: "k",
        managementKey: "m",
        lowUsd: 20,
        stopUsd: 5,
        now: 1,
        fetch: (async (url: string) =>
          url.endsWith("/credits")
            ? Response.json({ data: { total_credits: 100, total_usage: 10 } })
            : new Response("{}", { status })) as unknown as typeof fetch,
      });
    };
    expect(await read(401)).toMatchObject({
      level: "ok",
      keyProblem: "refused",
    });
    expect(await read(500)).toMatchObject({
      level: "ok",
      keyProblem: "read_failed",
    });
    expect(await read(200)).not.toHaveProperty("keyProblem");
  });
});
