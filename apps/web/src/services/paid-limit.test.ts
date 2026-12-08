import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CONTENT_REFUSED_CODE,
  PAID_LIMIT_CODE,
  ServerError,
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
