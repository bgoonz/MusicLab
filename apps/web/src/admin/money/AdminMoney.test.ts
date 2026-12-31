import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { accountToOpen } from "../people/AdminAccount";
import { id, RefundActions } from "./AdminMoney";

const html = (node: ReactNode) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, node));
const UID = "u1aaaaaaaaaaaaaaaaaaaaaaaaaa";

describe("Admin > Money", () => {
  const links = (paymentIntents: string[], refundId = "r1") =>
    [
      ...html(
        createElement(RefundActions, {
          refund: {
            id: refundId,
            uid: UID,
            amountMicro: 1,
            reason: "requested",
            status: "open",
            createdAt: 1,
            doneAt: null,
            paymentIntents,
          },
          amount: "$5.00",
        }),
      ).matchAll(
        /href="https:\/\/dashboard\.stripe\.com\/payments([^"]*)".*?>([^<]*in Stripe[^<]*)</g,
      ),
    ].map((m) => [m[1], m[2]]);

  it("links every payment a refund can be made from", () => {
    expect(links(["pi_2", "pi_1"])).toEqual([
      ["/pi_2", "Refund in Stripe (1 of 2)"],
      ["/pi_1", "Refund in Stripe (2 of 2)"],
    ]);
    expect(links(["pi_1"])).toEqual([["/pi_1", "Refund in Stripe"]]);
    expect(links([])).toEqual([["", "Find in Stripe"]]);
    // A check is about the one payment it names.
    expect(links(["pi_2", "pi_1"], "check:pi_1:500:k")).toEqual([
      ["/pi_1", "Check in Stripe"],
    ]);
  });

  it("links an account to its page, and Find opens that page for any full id", () => {
    expect(html(id({ value: UID }))).toContain(`href="/admin/people/${UID}"`);
    expect(html(id({ value: null }))).not.toContain("href");
    // Deleted: no profile, but its credit and payments are still there to see.
    expect(accountToOpen(` ${UID} `, [])).toBe(UID);
    expect(accountToOpen(UID, [{ uid: UID }, { uid: "other" }])).toBe(UID);
    // A name can look like an id: what it found is shown.
    expect(accountToOpen("Maximilianschmidtberger", [{ uid: UID }])).toBeNull();
    expect(accountToOpen("Ada", [])).toBeNull();
  });
});
