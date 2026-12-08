import { describe, expect, it } from "vitest";
import {
  purchaseEventParams,
  purchaseFromReturn,
  withoutPurchaseDetails,
} from "./purchase-measurement";

describe("purchase measurement", () => {
  it("reads the pack and price from Stripe's return URL", () => {
    expect(purchaseFromReturn("?credits=bought&pack=small&cents=500")).toEqual({
      pack: "small",
      cents: 500,
    });
  });

  it("ignores cancelled checkouts, older return URLs and odd values", () => {
    expect(
      purchaseFromReturn("?credits=cancelled&pack=small&cents=500"),
    ).toBeNull();
    expect(purchaseFromReturn("?credits=bought")).toBeNull();
    expect(
      purchaseFromReturn("?credits=bought&pack=small&cents=abc"),
    ).toBeNull();
    expect(
      purchaseFromReturn("?credits=bought&pack=small&cents=-5"),
    ).toBeNull();
    expect(
      purchaseFromReturn("?credits=bought&pack=<script>&cents=500"),
    ).toBeNull();
  });

  it("drops the pack and price but keeps the notice", () => {
    expect(withoutPurchaseDetails("?credits=bought&pack=small&cents=500")).toBe(
      "?credits=bought",
    );
    expect(withoutPurchaseDetails("?pack=small&cents=500")).toBe("");
  });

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
  });
});
