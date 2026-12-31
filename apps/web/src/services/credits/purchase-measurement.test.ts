import { describe, expect, it } from "vitest";
import { purchaseEventParams } from "./purchase-measurement";

describe("purchase measurement", () => {
  it("sends the price in dollars and nothing about the buyer", () => {
    expect(purchaseEventParams({ pack: "medium", cents: 1000 }, "t1")).toEqual({
      transaction_id: "t1",
      currency: "USD",
      value: 10,
      items: [
        {
          item_id: "medium",
          item_name: "Credit pack (medium)",
          item_category: "credits",
          price: 10,
          quantity: 1,
        },
      ],
    });
    expect(
      purchaseEventParams({ pack: "small", cents: 500 }, "t2", "EUR").currency,
    ).toBe("EUR");
  });
});
