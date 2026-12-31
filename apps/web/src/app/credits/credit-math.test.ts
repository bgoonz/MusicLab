import { describe, expect, it } from "vitest";
import {
  creditChange,
  estimatedBuilds,
  refundableMicro,
  type CreditMove,
} from "./credit-math";

it("promises no build for credits that can't start one", () => {
  expect(estimatedBuilds(990_000)).toBe(0);
  expect(estimatedBuilds(1_000_000)).toBe(1);
  expect(estimatedBuilds(3_571_429)).toBe(4);
});

it("never writes a cheap request down as nothing", () => {
  expect(creditChange(-21_000)).toBe("−2");
  expect(creditChange(-3_600)).toBe("under 1");
  expect(creditChange(5_000_000)).toBe("+500");
});

/** The history as the Worker sends it: newest first, each entry with the balance after it. */
function history(
  moves: [kind: string, amountMicro: number, ref?: string][],
  before = 0,
): CreditMove[] {
  let balance = before;
  return moves
    .map(([kind, amountMicro, ref]) => ({
      kind,
      amountMicro,
      ref: ref ?? null,
      balanceAfterMicro: (balance += amountMicro),
    }))
    .reverse();
}

describe("what a refund gives back", () => {
  it("is nothing for credit Practice Lab gave", () => {
    expect(refundableMicro(history([["grant", 500]]), 500)).toBe(0);
    expect(refundableMicro([], 0)).toBe(0);
  });

  it("is only the bought part of a mixed balance, spent first", () => {
    const start: [string, number][] = [
      ["grant", 500],
      ["purchase", 1000],
    ];
    expect(refundableMicro(history([...start, ["usage", -300]]), 1200)).toBe(
      700,
    );
    // Used up beyond what was bought: the rest is a gift.
    expect(refundableMicro(history([...start, ["usage", -1100]]), 400)).toBe(0);
  });

  it("leaves out what a request in progress holds", () => {
    const moves = history([
      ["purchase", 1000],
      ["grant", 500],
    ]);
    expect(refundableMicro(moves, 1300)).toBe(800);
  });

  it("counts a refund that was undone and a dispute that was won as bought", () => {
    const moves = history([
      ["purchase", 1000],
      ["refund", -1000],
      ["refund", 1000, "r:undo"],
      ["adjustment", -1000],
      ["adjustment", 1000, "p:dispute-won"],
    ]);
    expect(refundableMicro(moves, 1000)).toBe(1000);
  });

  it("isn't guessed when the history starts too late to tell", () => {
    expect(refundableMicro(history([["usage", -100]], 1000), 900)).toBeNull();
    expect(
      refundableMicro([{ kind: "purchase", amountMicro: 500 }], 500),
    ).toBeNull();
    // Everything from before is spent by now, so it can be told after all.
    const spent = history(
      [
        ["usage", -100],
        ["purchase", 500],
      ],
      100,
    );
    expect(refundableMicro(spent, 500)).toBe(500);
  });
});
