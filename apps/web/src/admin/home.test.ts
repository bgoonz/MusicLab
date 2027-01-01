import { describe, expect, it } from "vitest";
import {
  attentionItems,
  cardUsd,
  daysUntil,
  groupOf,
  unreadText,
  type AdminOverview,
} from "./home";
import { firstDay } from "./since";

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
    expect(daysUntil("2027-05-31", NOW)).toBe(175);
    expect(daysUntil("2026-12-07", NOW)).toBe(0);
    expect(daysUntil("2026-12-01", NOW)).toBeLessThan(0);
  });

  it("shows refund requests in card dollars, not in dollars of AI spend", () => {
    // The $5 pack: 3,571,429 micro of credit, at 140 credits per dollar.
    expect(cardUsd(3_571_429, 140)).toBe("$5.00");
    const text = (change: Partial<AdminOverview>) =>
      attentionItems({
        overview: overview(change, {
          refunds: { open: 1, openMicro: 3_571_429 },
        }),
        openReports: 0,
        sandboxOk: true,
        adsCheckedAt: NOW,
        now: NOW,
      })[0]?.text;
    expect(text({ creditsPerUsd: 140 })).toContain("$5.00 to cards");
    expect(text({})).toContain("$3.57 of credit");
  });

  it("says what it couldn't read", () => {
    expect(unreadText({ overview: false, reports: false })).toBeNull();
    expect(unreadText({ overview: true, reports: false })).toBe(
      "Couldn't read money and Worker items.",
    );
    expect(unreadText({ overview: true, reports: true })).toBe(
      "Couldn't read money and Worker items or open reports.",
    );
  });

  it("counts today among the last days", () => {
    expect(firstDay(7, NOW)).toBe("2026-12-01");
    expect(firstDay(30, NOW)).toBe("2026-11-08");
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

  it("warns well before the 50th person connects Dropbox, and says to apply at 50", () => {
    const dropbox = (connected: number) =>
      attentionItems({
        overview: overview({}, { dropbox: { connected } }),
        openReports: 0,
        sandboxOk: true,
        adsCheckedAt: NOW,
        now: NOW,
      }).find((item) => item.id === "dropbox");
    expect(dropbox(34)).toBeUndefined();
    expect(dropbox(35)?.tone).toBe("warning");
    expect(dropbox(49)?.text).toContain("49 people have connected Dropbox");
    expect(dropbox(50)?.tone).toBe("danger");
    expect(dropbox(50)?.text).toContain("Apply for production");
  });

  it("says free AI is refusing people, in the daily email's words", () => {
    const items = (change: Partial<AdminOverview>) =>
      attentionItems({
        overview: overview(change),
        openReports: 0,
        sandboxOk: true,
        adsCheckedAt: NOW,
        now: NOW,
      });
    const { freeBudget } = overview();
    const spent = (spentMicro: number) =>
      items({
        freeBudget: { ...freeBudget, spentMicro, buildMicro: 1_000_000 },
      })[0];
    // Exactly one build still fits.
    expect(spent(14_000_000)?.text).toContain("93% used");
    expect(spent(14_000_001)).toMatchObject({
      id: "free",
      tone: "danger",
      text: "Free AI has too little left for a build ($14.00 of $15.00 used): new builds are refused until it resets.",
    });
    expect(spent(15_000_000)?.text).toContain("used up");
    expect(items({ freeKeyRefused: true })).toEqual([
      expect.objectContaining({
        id: "freeKey",
        tone: "danger",
        text: "OpenRouter refuses the free AI's key (deleted, disabled or mistyped): free AI fails. Check the key on OpenRouter.",
      }),
    ]);
    expect(items({ freeKeyRefused: false })).toEqual([]);
  });

  it("says that builds go on while the Anthropic credit pays for them, and when Anthropic stopped that", () => {
    const { freeBudget } = overview();
    const items = (spentMicro: number, buildPool: AdminOverview["buildPool"]) =>
      attentionItems({
        overview: overview({
          freeBudget: { ...freeBudget, spentMicro, buildMicro: 1_000_000 },
          buildPool,
        }),
        openReports: 0,
        sandboxOk: true,
        adsCheckedAt: NOW,
        now: NOW,
      });
    const open = { open: true, stop: null };
    expect(items(1_000_000, open)).toEqual([]);
    for (const spent of [14_000_001, 15_000_000])
      expect(items(spent, open)).toEqual([
        expect.objectContaining({
          id: "free",
          tone: "warning",
          text: expect.stringContaining(
            "builds go on from the Anthropic credit",
          ) as string,
        }),
      ]);
    // Its own day or month is used up: nothing builds then.
    expect(items(15_000_000, { open: false, stop: null })[0]?.text).toContain(
      "new people are refused",
    );
    const stopped = { open: false, stop: { reason: "key", until: NOW } };
    expect(items(1_000_000, stopped)).toEqual([
      expect.objectContaining({
        id: "pool",
        text: expect.stringContaining("Anthropic refused the key") as string,
        href: "/admin/money#pool",
      }),
    ]);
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
