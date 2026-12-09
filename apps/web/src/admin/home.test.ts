import { describe, expect, it } from "vitest";
import { attentionItems, daysUntil, groupOf, type AdminOverview } from "./home";

const NOW = Date.parse("2026-12-07T12:00:00Z");

const overview = (
  change: Partial<AdminOverview> = {},
  reports: Partial<NonNullable<AdminOverview["reports"]>> = {},
): AdminOverview => ({
  freeBudget: {
    period: "2026-12",
    capMicro: 15_000_000,
    spentMicro: 1_000_000,
    reservedMicro: 0,
    resetsAt: "2027-01-01T00:00:00Z",
  },
  adminChat: { spentMicro: 0, capUsd: 10 },
  upstream: { level: "ok", remainingUsd: 120, lowUsd: 20, stopUsd: 5 },
  paidKey: { limitUsd: 300, expiresOn: "2027-05-31" },
  billingLive: true,
  setup: { paidKey: true },
  reports: {
    refunds: { open: 0, openMicro: 0 },
    shortfalls: { open: 0, openMicro: 0 },
    rewardFeedback: { new: 0 },
    purchases30d: { count: 0, cents: 0 },
    outstandingMicro: 0,
    lastStripeEventAt: null,
    relay7d: { holds: 0, chargedMicro: 0 },
    ...reports,
  },
  ...change,
});

describe("admin Home", () => {
  it("maps the URL to a group", () => {
    expect(groupOf(undefined)).toBe("home");
    expect(groupOf("money")).toBe("money");
    expect(groupOf("nope")).toBeNull();
  });

  it("counts days to the paid key's expiry", () => {
    expect(daysUntil("2027-05-31", NOW)).toBe(176);
    expect(daysUntil("2026-12-07", NOW)).toBe(1);
    expect(daysUntil("2026-12-01", NOW)).toBeLessThan(0);
  });

  it("is empty when nothing is waiting", () => {
    expect(
      attentionItems({
        overview: overview(),
        openReports: 0,
        sandboxOk: true,
        adsCheckedAt: NOW,
        now: NOW,
      }),
    ).toEqual([]);
  });

  it("warns when the OpenRouter account's balance isn't visible (no management key)", () => {
    const items = (account: AdminOverview["upstream"]) =>
      attentionItems({
        overview: overview({ upstream: account }),
        openReports: 0,
        sandboxOk: true,
        adsCheckedAt: NOW,
        now: NOW,
      });
    const base = {
      level: "ok" as const,
      remainingUsd: 270,
      lowUsd: 20,
      stopUsd: 5,
    };
    expect(
      items({
        ...base,
        account: "unknown",
        accountProblem: "no_management_key",
      }),
    ).toEqual([
      expect.objectContaining({
        id: "upstreamAccount",
        tone: "warning",
        text: expect.stringContaining(
          "account balance not visible: add OPENROUTER_MANAGEMENT_KEY",
        ),
      }),
    ]);
    expect(
      items({ ...base, account: "unknown", accountProblem: "read_failed" })[0]
        ?.text,
    ).toContain("couldn't be read");
    expect(items({ ...base, account: "known" })).toEqual([]);
  });

  it("lists what's waiting, worst first", () => {
    const items = attentionItems({
      overview: overview(
        {
          freeBudget: {
            period: "2026-12",
            capMicro: 15_000_000,
            spentMicro: 12_500_000,
            reservedMicro: 0,
            resetsAt: "",
          },
          setup: { paidKey: true, relay: false },
        },
        {
          refunds: { open: 1, openMicro: 4_000_000 },
          rewardFeedback: { new: 3 },
          disputes: { open: 1 },
        },
      ),
      openReports: 2,
      sandboxOk: true,
      adsCheckedAt: NOW - 10 * 86_400_000,
      now: NOW,
    });
    expect(items.map((i) => [i.id, i.tone])).toEqual([
      ["refunds", "danger"],
      ["disputes", "danger"],
      ["free", "warning"],
      ["reports", "warning"],
      ["rewards", "info"],
      ["setup", "info"],
      ["ads", "info"],
    ]);
    expect(items[0]!.text).toContain("1 refund request");
    expect(items[1]!.text).toContain("1 card dispute");
    expect(items[2]!.text).toContain("83%");
  });

  it("warns as the paid key's expiry nears, and when it has passed", () => {
    const near = (now: number) =>
      attentionItems({
        overview: overview(),
        openReports: 0,
        sandboxOk: null,
        adsCheckedAt: null,
        now,
      }).find((i) => i.id === "paidKey");
    expect(near(Date.parse("2027-03-01T00:00:00Z"))).toBeUndefined();
    expect(near(Date.parse("2027-04-15T00:00:00Z"))?.tone).toBe("warning");
    expect(near(Date.parse("2027-05-25T00:00:00Z"))?.tone).toBe("danger");
    expect(near(Date.parse("2027-06-02T00:00:00Z"))?.text).toContain("expired");
  });
});
