import { describe, expect, it } from "vitest";
import { createFreeApp } from "../app";
import { readConfig } from "../config";
import { FreeStore } from "../ai/store";
import { d1 } from "../test-d1";
import {
  REPORT_ALERT_LIMITS,
  parseReportAlert,
  reportAlert,
  reportAlertText,
} from "./report-alert";

const NOW = new Date("2026-12-09T15:00:00Z");
const SITE = "https://practicelabmusic.com";

function deps(sent: { subject: string; text: string }[] = []) {
  return {
    db: d1(),
    siteUrl: SITE,
    send: async (subject: string, text: string) => {
      sent.push({ subject, text });
    },
    log: () => {},
  };
}

describe("report alert", () => {
  it("accepts only what the app sends", () => {
    expect(
      parseReportAlert({ publishedId: "abc-123", reason: " Spam " }),
    ).toEqual({ publishedId: "abc-123", reason: "Spam" });
    expect(parseReportAlert(null)).toBeNull();
    expect(
      parseReportAlert({ publishedId: "../x", reason: "Spam" }),
    ).toBeNull();
    expect(parseReportAlert({ publishedId: "abc", reason: "  " })).toBeNull();
    expect(parseReportAlert({ publishedId: "abc", reason: 3 })).toBeNull();
    expect(
      parseReportAlert({ publishedId: "abc", reason: "x".repeat(900) })?.reason,
    ).toHaveLength(500);
  });

  it("emails the tool's link, the reason and where to act, and nothing about the reporter", async () => {
    const sent: { subject: string; text: string }[] = [];
    const outcome = await reportAlert(
      deps(sent),
      "reporter-uid-1",
      {
        publishedId: "tool-1",
        reason: "Harmful, offensive or inappropriate:\nrude words",
      },
      NOW,
    );
    expect(outcome).toBe("sent");
    expect(sent).toHaveLength(1);
    expect(sent[0]!.subject).toContain("reported");
    expect(sent[0]!.text).toContain(`${SITE}/community/tool-1`);
    expect(sent[0]!.text).toContain(
      "Reason: Harmful, offensive or inappropriate: rude words",
    );
    expect(sent[0]!.text).toContain(`${SITE}/admin`);
    expect(sent[0]!.text).not.toContain("reporter-uid-1");
  });

  it("limits each reporter per day, and everyone together", async () => {
    const sent: { subject: string; text: string }[] = [];
    const d = deps(sent);
    const body = { publishedId: "tool-1", reason: "Spam" };
    for (let i = 0; i < REPORT_ALERT_LIMITS.perReporterPerDay; i++)
      expect(await reportAlert(d, "one", body, NOW)).toBe("sent");
    expect(await reportAlert(d, "one", body, NOW)).toBe("limited");
    // A day later the same reporter can send again.
    const tomorrow = new Date(NOW.getTime() + 24 * 60 * 60 * 1000 + 1000);
    expect(await reportAlert(d, "one", body, tomorrow)).toBe("sent");

    const all = deps();
    let sentCount = 0;
    for (let i = 0; i < REPORT_ALERT_LIMITS.allPerDay + 3; i++)
      if ((await reportAlert(all, `uid-${i}`, body, NOW)) === "sent")
        sentCount++;
    expect(sentCount).toBe(REPORT_ALERT_LIMITS.allPerDay);
  });

  it("only logs without the email binding, and reports a failed send", async () => {
    const lines: string[] = [];
    const body = { publishedId: "tool-1", reason: "Spam" };
    expect(
      await reportAlert(
        { db: d1(), siteUrl: SITE, log: (l) => lines.push(l) },
        "u",
        body,
        NOW,
      ),
    ).toBe("logged");
    expect(lines[0]).toContain("not sent");
    expect(
      await reportAlert(
        {
          db: d1(),
          siteUrl: SITE,
          send: async () => {
            throw new Error("binding down");
          },
          log: () => {},
        },
        "u",
        body,
        NOW,
      ),
    ).toBe("failed");
  });

  it("is a fixed text with no HTML", () => {
    const { text } = reportAlertText(
      { publishedId: "t", reason: "<b>x</b>" },
      SITE,
    );
    expect(text).toContain("Reason: <b>x</b>");
  });
});

describe("report alert: Worker route", () => {
  function worker(
    withAlert = true,
    waitUntil?: (work: Promise<unknown>) => void,
  ) {
    const db = d1();
    const sent: { subject: string; text: string }[] = [];
    const app = createFreeApp({
      config: readConfig({
        FIREBASE_PROJECT_ID: "p",
        APP_ORIGINS: SITE,
        LAUNCH_ENDS: "2026-12-31",
      }),
      store: new FreeStore(db),
      verify: async (token) =>
        token.startsWith("good-")
          ? {
              uid: token.slice(5),
              email: `${token.slice(5)}@example.com`,
              emailVerified: true,
              authTimeMs: NOW.getTime(),
            }
          : null,
      chat: {
        complete: async () => {
          throw new Error("no AI here");
        },
      },
      sources: { reference: "", conventions: "", templates: [] },
      ...(withAlert
        ? {
            reportAlert: {
              db,
              siteUrl: SITE,
              send: async (subject: string, text: string) => {
                sent.push({ subject, text });
              },
            },
          }
        : {}),
      ...(waitUntil ? { waitUntil } : {}),
      now: () => NOW,
    });
    const post = (body: unknown, token?: string) =>
      app.request("/free/report-alert", {
        method: "POST",
        headers: {
          Origin: SITE,
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
    return { post, sent };
  }

  it("needs a signed-in account, checks the body, and sends", async () => {
    const { post, sent } = worker();
    expect((await post({ publishedId: "t1", reason: "Spam" })).status).toBe(
      401,
    );
    expect((await post({ publishedId: "t1" }, "good-u1")).status).toBe(400);
    const ok = await post({ publishedId: "t1", reason: "Spam" }, "good-u1");
    expect(await ok.json()).toEqual({ status: "sent" });
    expect(sent).toHaveLength(1);
  });

  it("sends though the page closed at once", async () => {
    const kept: Promise<unknown>[] = [];
    const { post, sent } = worker(true, (work) => void kept.push(work));
    await post({ publishedId: "t1", reason: "Spam" }, "good-u1");
    expect(kept).toHaveLength(1);
    expect(await kept[0]).toBe("sent");
    expect(sent).toHaveLength(1);
  });

  it("refuses an oversized body before reading it", async () => {
    const { post, sent } = worker();
    const big = await post(
      { publishedId: "t1", reason: "Spam", padding: "x".repeat(8 * 1024) },
      "good-u1",
    );
    expect(big.status).toBe(413);
    expect(sent).toHaveLength(0);
    // The longest reason the app sends still goes through.
    const longest = await post(
      { publishedId: "t1", reason: "é".repeat(500) },
      "good-u1",
    );
    expect(longest.status).toBe(200);
  });

  it("answers 429 past the reporter's daily limit, and skips when not set up", async () => {
    const { post } = worker();
    for (let i = 0; i < REPORT_ALERT_LIMITS.perReporterPerDay; i++)
      await post({ publishedId: "t1", reason: "Spam" }, "good-u1");
    expect(
      (await post({ publishedId: "t1", reason: "Spam" }, "good-u1")).status,
    ).toBe(429);
    const unset = worker(false);
    expect(
      await (
        await unset.post({ publishedId: "t1", reason: "Spam" }, "good-u1")
      ).json(),
    ).toEqual({ status: "skipped" });
  });
});
