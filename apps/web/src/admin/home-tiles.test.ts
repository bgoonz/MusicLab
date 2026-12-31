import { afterEach, beforeEach, expect, it } from "vitest";
import { find } from "../testing/mini-react";
import { HomeView, LimitsCard } from "./AdminHome";
import type { AdminOverview } from "./home";

const zone = process.env.TZ;
beforeEach(() => void (process.env.TZ = "America/New_York"));
afterEach(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

const overview = (purchases: number) =>
  ({
    freeBudget: {
      period: "2026-12",
      capMicro: 30_000_000,
      spentMicro: 0,
      reservedMicro: 0,
      resetsAt: "2027-01-01T00:00:00Z",
    },
    adminChat: { spentMicro: 0, capUsd: 10 },
    upstream: { level: "ok", remainingUsd: 120, lowUsd: 20, stopUsd: 5 },
    paidKey: { limitUsd: 300, expiresOn: "2027-05-31" },
    reports: {
      purchases30d: { count: purchases, cents: 500 },
      outstandingMicro: 0,
    },
  }) as unknown as AdminOverview;

it("says the day free AI resets as the Worker counts it, in UTC", () => {
  const card = LimitsCard({ overview: overview(0), now: 0 });
  const meter = find(card, (e) => e.props.label === "Free AI this month");
  const first = new Date(2027, 0, 1).toLocaleDateString();
  expect(meter?.props.note).toContain(`Resets ${first}.`);
});

it("counts one purchase as one", () => {
  const note = (purchases: number) =>
    find(
      HomeView({
        items: [],
        loading: false,
        overview: overview(purchases),
        numbers: {},
        log: [],
        now: 0,
      } as unknown as Parameters<typeof HomeView>[0]),
      (e) => String(e.props.label).startsWith("Sales before refunds"),
    )?.props.note;
  expect(note(1)).toBe("1 purchase");
  expect(note(2)).toBe("2 purchases");
});
