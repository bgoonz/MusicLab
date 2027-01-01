import { describe, expect, it, vi } from "vitest";
import { freeThenKey } from "./free-then-key";
import type { ToolGenerator } from "./builds/generation";
import { ServerError } from "../credits/paid-limit";
import { isNetworkError } from "./builds/run-recovery";

const request = { mode: "create", prompt: "a drone" } as never;
const going = () => new AbortController().signal;
const generator = (kind: "free" | "browser", answer: () => Promise<unknown>) =>
  ({
    kind,
    generate: vi.fn(answer),
    digestLesson: vi.fn(answer),
    plan: vi.fn(answer),
  }) as unknown as ToolGenerator;
const refuses = (code: string) => async () => {
  throw new ServerError("No.", code);
};

describe("free AI first, then the musician's own key", () => {
  it("stays with free AI while it pays, and tells the Worker there is a key", async () => {
    const free = generator("free", async () => "free");
    const key = generator("browser", async () => "key");
    expect(
      await freeThenKey(free, key).generate(request, () => {}, going()),
    ).toBe("free");
    expect(free.generate).toHaveBeenCalledWith(
      expect.objectContaining({ ownKey: true }),
      expect.anything(),
      expect.anything(),
      undefined,
    );
    expect(key.generate).not.toHaveBeenCalled();
  });

  it.each(["used_up", "budget", "failing"])(
    "sends the same request with the key when the Worker says %s",
    async (code) => {
      const key = generator("browser", async () => "key");
      const refused = vi.fn();
      const both = freeThenKey(generator("free", refuses(code)), key, refused);
      for (const ask of ["generate", "digestLesson", "plan"] as const)
        expect(await both[ask](request, () => {}, going())).toBe("key");
      expect(key.generate).toHaveBeenCalledWith(
        request,
        expect.anything(),
        expect.anything(),
        undefined,
      );
      expect(refused).toHaveBeenCalledTimes(3);
    },
  );

  it("goes on to a visitor's key when the month's shared pool can't pay, but not for a sign-in that failed", async () => {
    const ask = (visitor: boolean, code = "signed_out") =>
      freeThenKey(
        generator("free", refuses(code)),
        generator("browser", async () => "key"),
        undefined,
        visitor,
      ).generate(request, () => {}, going());
    expect(await ask(true)).toBe("key");
    // Google's check turned their browser away: the key doesn't need it.
    expect(await ask(true, "app_check")).toBe("key");
    await expect(ask(false)).rejects.toMatchObject({ code: "signed_out" });
  });

  it("says when the key takes over, so nothing is looked for at the Worker", async () => {
    const onOwnKey = vi.fn();
    const ask = (code: string | null) =>
      freeThenKey(
        generator("free", code ? refuses(code) : async () => "free"),
        generator("browser", async () => "key"),
      ).generate(request, () => {}, going(), { runId: "r", onOwnKey });
    await ask(null);
    expect(onOwnKey).not.toHaveBeenCalled();
    await ask("used_up");
    expect(onOwnKey).toHaveBeenCalledTimes(1);
  });

  it("never uses the key for anything else that goes wrong", async () => {
    const key = generator("browser", async () => "key");
    for (const code of ["busy", "paid_limit", "content_refused"])
      await expect(
        freeThenKey(generator("free", refuses(code)), key).generate(
          request,
          () => {},
          going(),
        ),
      ).rejects.toMatchObject({ code });
    const cancelled = new AbortController();
    cancelled.abort();
    await expect(
      freeThenKey(generator("free", refuses("used_up")), key).generate(
        request,
        () => {},
        cancelled.signal,
      ),
    ).rejects.toThrow();
    expect(key.generate).not.toHaveBeenCalled();
  });

  it("doesn't have a request with the key looked up at the Worker when it is cut off", async () => {
    const both = freeThenKey(
      generator("free", refuses("used_up")),
      generator("browser", async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const error = await both
      .generate(request, () => {}, going())
      .catch((e: unknown) => e);
    expect(isNetworkError(error)).toBe(false);
    expect((error as Error).message).toContain("connection");
  });
});
