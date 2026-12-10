import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CONTENT_REFUSED_CODE,
  PAID_LIMIT_CODE,
  PAID_UNCHARGED_LIMIT_CODE,
  ServerError,
  inLocalTime,
  onPaidLimit,
  serverError,
} from "./paid-limit";

describe("the Worker's paid_limit and content_refused codes", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("opens the paid-limit notice for paid_limit only, never for a content refusal", () => {
    vi.stubGlobal("window", new EventTarget());
    const seen: string[] = [];
    const stop = onPaidLimit((message) => seen.push(message));
    const refused = serverError(
      "The AI provider's content check refused this request, so it wasn't run. No credits were used.",
      CONTENT_REFUSED_CODE,
    );
    expect(refused).toBeInstanceOf(ServerError);
    expect(refused.code).toBe("content_refused");
    expect(seen).toEqual([]);
    serverError("Paid AI reached a limit.", PAID_LIMIT_CODE);
    expect(seen).toEqual(["Paid AI reached a limit."]);
    stop();
  });
});

describe("paid builds paused after uncharged cancels and failures (E17)", () => {
  const WORKER =
    "Paid AI is paused on your account for now. 3 of your paid requests today were cancelled or didn't finish. Those aren't charged, so that's as many as we allow in a day. Your credits haven't been touched. Paid AI starts again at midnight UTC.";
  const RESETS = "2026-12-10T00:00:00.000Z";

  it("says when it resets in the reader's own time, today or tomorrow", () => {
    const evening = new Date("2026-12-09T22:00:00Z");
    expect(
      inLocalTime(WORKER, RESETS, evening, "en-US", "America/New_York"),
    ).toMatch(/starts again at 7:00\sPM \(your time\)\.$/);
    expect(inLocalTime(WORKER, RESETS, evening, "en-US", "Asia/Tokyo")).toMatch(
      /starts again at 9:00\sAM \(your time\)\.$/,
    );
    const afternoon = new Date("2026-12-09T14:00:00Z");
    expect(
      inLocalTime(WORKER, RESETS, afternoon, "en-US", "Asia/Tokyo"),
    ).toMatch(/starts again tomorrow at 9:00\sAM \(your time\)\.$/);
    expect(inLocalTime(WORKER, RESETS, evening, "en-GB", "UTC")).toMatch(
      /starts again tomorrow at 0?0:00 \(your time\)\.$/,
    );
  });

  it("keeps the Worker's words when there's no usable reset time", () => {
    expect(inLocalTime(WORKER, undefined)).toBe(WORKER);
    expect(inLocalTime(WORKER, "soon")).toBe(WORKER);
  });

  it("is shown like any other refusal: a plain error with its code, no paid-limit notice, no Replace", () => {
    vi.stubGlobal("window", new EventTarget());
    const seen: string[] = [];
    const stop = onPaidLimit((message) => seen.push(message));
    const error = serverError(WORKER, PAID_UNCHARGED_LIMIT_CODE, true, RESETS);
    expect(error).toBeInstanceOf(ServerError);
    expect(error.code).toBe("paid_uncharged_limit");
    expect(error.replaceable).toBe(false);
    expect(error.message).toMatch(/^Paid AI is paused on your account for now\./);
    expect(error.message).toContain("(your time)");
    expect(error.message).not.toContain("UTC");
    expect(seen).toEqual([]);
    stop();
    vi.unstubAllGlobals();
  });
});
