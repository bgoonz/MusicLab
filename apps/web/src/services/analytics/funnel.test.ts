import { afterEach, describe, expect, it } from "vitest";
import { ServerError } from "../credits/paid-limit";
import {
  checkoutParams,
  connectFunnel,
  failureReason,
  reportFunnel,
  reportFunnelOnce,
  resetFunnelForTests,
  type FunnelEvent,
} from "./funnel";
import { starterPack } from "../../app/credits/BuyCredits";

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
  };
}

describe("funnel events", () => {
  afterEach(resetFunnelForTests);

  it("sends nothing until a sender is connected (the live site only)", () => {
    const sent: FunnelEvent[] = [];
    reportFunnel("login");
    connectFunnel((event) => sent.push(event));
    reportFunnel("login");
    expect(sent).toEqual(["login"]);
  });

  it("never lets a failing sender get in the way", () => {
    connectFunnel(() => {
      throw new Error("blocked");
    });
    expect(() =>
      reportFunnel("build_start", { mode: "create", source: "free" }),
    ).not.toThrow();
  });

  it("sends a once-a-tab event once, even after a reload", () => {
    const sent: FunnelEvent[] = [];
    connectFunnel((event) => sent.push(event));
    const storage = memoryStorage();
    reportFunnelOnce("free_builds_used", {}, storage);
    reportFunnelOnce("free_builds_used", {}, storage);
    resetFunnelForTests();
    connectFunnel((event) => sent.push(event));
    reportFunnelOnce("free_builds_used", {}, storage);
    expect(sent).toEqual(["free_builds_used"]);
  });

  it("describes a pack's checkout the way GA4's purchase event does", () => {
    expect(
      checkoutParams({ id: "small", priceCents: 500 }, "settings"),
    ).toEqual({
      currency: "USD",
      value: 5,
      placement: "settings",
      items: [
        {
          item_id: "small",
          item_name: "Credit pack (small)",
          item_category: "credits",
          price: 5,
          quantity: 1,
        },
      ],
    });
  });

  it("names a failure by its code, never by its message", () => {
    expect(
      failureReason(
        new ServerError(
          "You've used your free tool builds for 'my secret song'",
          "used_up",
        ),
      ),
    ).toBe("used_up");
    expect(failureReason(new ServerError("odd", "Not A Code!"))).toBe("error");
    expect(failureReason(new Error("prompt text"))).toBe("error");
  });

  it("offers the cheapest pack on sale for the inline buy button", () => {
    expect(
      starterPack({
        packs: [
          { id: "medium", priceCents: 1000, creditMicro: 1 },
          { id: "small", priceCents: 500, creditMicro: 1 },
        ],
      })?.id,
    ).toBe("small");
    expect(starterPack({ packs: [] })).toBeNull();
    expect(starterPack(null)).toBeNull();
  });
});
