import { describe, expect, it } from "vitest";
import type { AdminOverview } from "./admin-reports";
import {
  alertLines,
  alertText,
  daysUntil,
  rawEmail,
  runDailyAlert,
} from "./alerts";

const quiet: AdminOverview = {
  refunds: { open: 0, openMicro: 0 },
  shortfalls: { open: 0, openMicro: 0 },
  rewardFeedback: { new: 2 },
  purchases30d: { count: 0, cents: 0 },
  outstandingMicro: 0,
  lastStripeEventAt: null,
  relay7d: { holds: 0, chargedMicro: 0 },
  disputes: { open: 0 },
  dropbox: { connected: 0 },
};
const budget = {
  period: "2026-12",
  spentMicro: 1_000_000,
  reservedMicro: 0,
  capMicro: 15_000_000,
  buildMicro: 1_000_000,
};
const now = Date.parse("2026-12-07T13:00:00Z");

describe("daily alert", () => {
  it("says nothing on a quiet day (new feedback alone isn't worth an email)", () => {
    expect(alertLines({ reports: quiet, budget, upstream: null, now })).toEqual(
      [],
    );
  });

  it("lists what's wrong, worst first", () => {
    const lines = alertLines({
      reports: {
        ...quiet,
        refunds: { open: 1, openMicro: 5_000_000 },
        disputes: { open: 2 },
      },
      budget: { ...budget, spentMicro: 12_500_000 },
      upstream: {
        level: "low",
        remainingUsd: 4.5,
        accountUsd: 4.5,
        keyUsd: 270,
        account: "known",
        checkedAt: now,
      },
      now,
    });
    expect(lines[0]).toContain("1 refund request to refund");
    // $5.00 of AI spend is more than that on the card, so the email names no figure to refund.
    expect(lines[0]).not.toContain("$");
    expect(lines.join("\n")).toContain("2 card disputes");
    expect(lines.join("\n")).toContain("Free AI is 83% used");
    expect(lines.join("\n")).toContain("$4.50 left");
    expect(lines.at(-1)).toContain("2 feedback messages");
  });

  it("warns when OpenRouter credit is out, and when the account's balance can't be seen", () => {
    const lines = (upstream: Parameters<typeof alertLines>[0]["upstream"]) =>
      alertLines({ reports: quiet, budget, upstream, now });
    expect(
      lines({
        level: "out",
        remainingUsd: 2.82,
        accountUsd: 2.82,
        keyUsd: 270,
        account: "known",
        checkedAt: now,
      })[0],
    ).toContain("OpenRouter credit is out: paid AI is paused");
    expect(
      lines({
        level: "ok",
        remainingUsd: 270,
        accountUsd: null,
        keyUsd: 270,
        account: "unknown",
        accountProblem: "no_management_key",
        checkedAt: now,
      })[0],
    ).toContain(
      "add OPENROUTER_MANAGEMENT_KEY (cd apps/worker && npx wrangler secret put OPENROUTER_MANAGEMENT_KEY)",
    );
    expect(
      lines({
        level: "ok",
        remainingUsd: 270,
        accountUsd: null,
        keyUsd: 270,
        account: "unknown",
        accountProblem: "read_failed",
        checkedAt: now,
      })[0],
    ).toContain("couldn't be read today");
    expect(
      lines({
        level: "ok",
        remainingUsd: 120,
        accountUsd: 120,
        keyUsd: 270,
        account: "known",
        checkedAt: now,
      }),
    ).toEqual([]);
    // The paid key's expiry reminder still goes out alongside.
    const later = alertLines({
      reports: quiet,
      budget,
      upstream: {
        level: "ok",
        remainingUsd: 270,
        accountUsd: null,
        keyUsd: 270,
        account: "unknown",
        accountProblem: "no_management_key",
        checkedAt: now,
      },
      now: Date.parse("2027-05-24T13:00:00Z"),
    });
    expect(later.join("\n")).toContain("expires in 7 days");
    expect(later.join("\n")).toContain("OPENROUTER_MANAGEMENT_KEY");
  });

  it("says builds are refused once too little is left for one, not that some is left", () => {
    const line = (spentMicro: number, reservedMicro = 0) =>
      alertLines({
        reports: { ...quiet, rewardFeedback: { new: 0 } },
        budget: { ...budget, spentMicro, reservedMicro },
        upstream: null,
        now,
      }).join();
    // Exactly one build still fits.
    expect(line(14_000_000)).toContain("93% used");
    expect(line(14_000_001)).toContain("new builds are refused");
    expect(line(13_500_000, 1_000_000)).toContain(
      "too little left for a build ($14.50 of $15.00 used)",
    );
    expect(line(15_000_000)).toContain("used up");
  });

  it("says that builds go on while the Anthropic credit still pays for them", () => {
    const line = (spentMicro: number) =>
      alertLines({
        reports: { ...quiet, rewardFeedback: { new: 0 } },
        budget: { ...budget, spentMicro },
        poolOpen: true,
        upstream: null,
        now,
      }).join();
    expect(line(15_000_000)).toMatch(
      /used up.*builds go on from the Anthropic credit/,
    );
    expect(line(14_000_001)).toContain("go on from the Anthropic credit");
    expect(line(14_000_001)).not.toContain("refused");
  });

  it("reminds about the paid key only on the reminder days, then daily in its last week and after", () => {
    const day = (iso: string) =>
      alertLines({
        reports: quiet,
        budget,
        upstream: null,
        now: Date.parse(`${iso}T13:00:00Z`),
      });
    expect(daysUntil("2027-05-31", Date.parse("2027-04-01T13:00:00Z"))).toBe(
      60,
    );
    expect(day("2027-04-01")[0]).toContain("expires in 60 days");
    expect(day("2027-04-02")).toEqual([]);
    expect(day("2027-05-24")[0]).toContain("expires in 7 days");
    expect(day("2027-05-23")).toEqual([]);
    expect(day("2027-05-25")[0]).toContain("expires in 6 days");
    expect(day("2027-05-30")[0]).toContain("expires in 1 day (");
    expect(day("2027-05-31")[0]).toContain("expires today");
    expect(day("2027-06-01")[0]).toContain("expired");
    expect(day("2027-06-02")[0]).toContain("expired");
  });

  it("emails only when something's wrong, and logs when there's no email binding", async () => {
    const sent: string[] = [];
    const logs: string[] = [];
    const deps = {
      overview: async () => quiet,
      budget: async () => budget,
      adminUrl: "https://example.test/admin",
      send: async (subject: string) => void sent.push(subject),
      log: (line: string) => void logs.push(line),
    };
    expect(await runDailyAlert(deps, new Date(now))).toEqual([]);
    expect(sent).toEqual([]);
    await runDailyAlert(
      {
        ...deps,
        overview: async () => ({
          ...quiet,
          rewardFeedback: { new: 0 },
          shortfalls: { open: 1, openMicro: 2_000_000 },
        }),
      },
      new Date(now),
    );
    expect(sent).toEqual([
      "Practice Lab: 1 credit shortfall to resolve ($2.00).",
    ]);
    const { send: _send, ...noEmail } = deps;
    await runDailyAlert(
      {
        ...noEmail,
        overview: async () => ({ ...quiet, disputes: { open: 1 } }),
      },
      new Date(now),
    );
    expect(logs.at(-1)).toContain("not sent");
    // A failing upstream check doesn't stop the rest.
    expect(
      await runDailyAlert(
        {
          ...deps,
          upstream: async () => {
            throw new Error("down");
          },
        },
        new Date(now),
      ),
    ).toEqual([]);
  });

  it("says which check failed, keeps the rest, and tries the email twice", async () => {
    const sent: string[] = [];
    let tries = 0;
    const lines = await runDailyAlert(
      {
        overview: async () => {
          throw new Error("D1 is down");
        },
        budget: async () => ({ ...budget, spentMicro: 15_000_000 }),
        freeKeyRefused: async () => true,
        adminUrl: "https://example.test/admin",
        send: async (_subject, text) => {
          if (++tries === 1) throw new Error("not now");
          sent.push(text);
        },
        log: () => {},
      },
      new Date(now),
    );
    expect(lines[0]).toContain("couldn't read payments");
    expect(lines[1]).toContain("Free AI is used up");
    expect(lines[2]).toContain("free AI's key");
    expect(sent).toHaveLength(1);
  });

  it("warns when OpenRouter refuses the paid key, though the account has money", () => {
    const upstream = {
      level: "ok" as const,
      remainingUsd: 120,
      accountUsd: 120,
      keyUsd: null,
      account: "known" as const,
      keyProblem: "refused" as const,
      checkedAt: now,
    };
    expect(alertLines({ reports: quiet, budget, upstream, now })[0]).toContain(
      "refuses the paid key",
    );
  });

  it("builds a plain-text email", () => {
    const { subject, text } = alertText(
      ["One.", "Two."],
      "https://example.test/admin",
    );
    expect(subject).toBe("Practice Lab: 2 things need you");
    const raw = rawEmail(
      "alerts@example.test",
      "owner@example.test",
      subject,
      `${text}${"é".repeat(2_000)}`,
      new Date(now),
    );
    expect(raw).toContain("Subject: Practice Lab: 2 things need you\r\n");
    const [head, body] = raw.split("\r\n\r\n");
    expect(head).toContain("Content-Transfer-Encoding: base64");
    // A line over 998 bytes can be refused on the way.
    for (const line of raw.split("\r\n")) expect(line.length).toBeLessThan(200);
    const read = new TextDecoder().decode(
      Uint8Array.from(atob(body!.replace(/\s/g, "")), (ch) => ch.charCodeAt(0)),
    );
    expect(read).toContain("- One.\r\n- Two.\r\n");
    expect(read.endsWith("é".repeat(2_000))).toBe(true);
  });
});
