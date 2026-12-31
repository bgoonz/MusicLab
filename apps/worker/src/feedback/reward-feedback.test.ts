import { describe, expect, it } from "vitest";
import { createFreeApp } from "../app";
import { readConfig } from "../config";
import { CreditLedger } from "../credits/ledger";
import { RewardFeedbackStore, REWARD_LIMITS } from "./reward-feedback";
import { FreeStore } from "../ai/store";
import { d1 } from "../test-d1";

const APP = "https://practice-lab.example";

function setup(signedInAgoMs = 0) {
  const db = d1();
  const ledger = new CreditLedger(db);
  const config = readConfig({
    FIREBASE_PROJECT_ID: "p",
    APP_ORIGINS: APP,
    LAUNCH_ENDS: "2026-12-31",
  });
  const app = createFreeApp({
    config,
    store: new FreeStore(db),
    ledger,
    rewardFeedback: new RewardFeedbackStore(db),
    verify: async (token) =>
      token.startsWith("good-")
        ? {
            uid: token.slice(5),
            authTimeMs: Date.parse("2026-12-06T12:00:00Z") - signedInAgoMs,
            signInProvider: "google.com",
          }
        : null,
    chat: {
      complete: async () => {
        throw new Error("no AI here");
      },
    },
    sources: { reference: "ref", conventions: "conv", templates: [] },
    staff: ["boss"],
    now: () => new Date("2026-12-06T12:00:00Z"),
  });
  const call = async (path: string, user: string | null, body?: unknown) => {
    const response = await app.request(path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Origin: APP,
        ...(user ? { Authorization: `Bearer good-${user}` } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: response.status,
      json: (await response.json()) as Record<string, any>,
    };
  };
  return { call, ledger, config };
}

describe("feedback rewards", () => {
  it("asks staff to sign in again before awarding credits", async () => {
    const t = setup(11 * 60_000);
    const refused = await t.call("/free/admin/reward-feedback/award", "boss", {
      id: "f1",
      credits: 500,
    });
    expect(refused.status).toBe(403);
    expect(refused.json.code).toBe("sign_in_again");
    // Reading the list needs no fresh sign-in.
    expect((await t.call("/free/admin/reward-feedback", "boss")).status).toBe(
      200,
    );
  });

  it("keeps a signed-in person's feedback and shows it back to them only", async () => {
    const t = setup();
    expect(
      (
        await t.call("/free/reward-feedback", null, {
          topic: "promotion",
          message: "hi",
        })
      ).status,
    ).toBe(401);
    const sent = await t.call("/free/reward-feedback", "amy", {
      topic: "promotion",
      message: "  The tuner is too slow.  ",
      page: "/practice/chromatic-tuner",
    });
    expect(sent.status).toBe(200);
    expect(sent.json.feedback).toMatchObject({
      topic: "promotion",
      message: "The tuner is too slow.",
      page: "/practice/chromatic-tuner",
      status: "new",
      awardedCredits: null,
    });
    expect(sent.json.feedback.uid).toBeUndefined();
    expect(
      (await t.call("/free/reward-feedback", "amy")).json.items,
    ).toHaveLength(1);
    expect(
      (await t.call("/free/reward-feedback", "bob")).json.items,
    ).toHaveLength(0);
  });

  it("refuses empty, unknown-topic and too-long messages, and more than the daily limit", async () => {
    const t = setup();
    expect(
      (
        await t.call("/free/reward-feedback", "amy", {
          topic: "promotion",
          message: "  ",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await t.call("/free/reward-feedback", "amy", {
          topic: "other",
          message: "x",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await t.call("/free/reward-feedback", "amy", {
          topic: "promotion",
          message: "x".repeat(REWARD_LIMITS.message + 1),
        })
      ).status,
    ).toBe(400);
    for (let i = 0; i < REWARD_LIMITS.perAccountPerDay; i++) {
      expect(
        (
          await t.call("/free/reward-feedback", "amy", {
            topic: "promotion",
            message: `idea ${i}`,
          })
        ).status,
      ).toBe(200);
    }
    expect(
      (
        await t.call("/free/reward-feedback", "amy", {
          topic: "promotion",
          message: "one more",
        })
      ).status,
    ).toBe(429);
  });

  it("lists everyone's feedback for staff only", async () => {
    const t = setup();
    await t.call("/free/reward-feedback", "amy", {
      topic: "promotion",
      message: "A",
    });
    await t.call("/free/reward-feedback", "bob", {
      topic: "paid-limit",
      message: "B",
    });
    expect((await t.call("/free/admin/reward-feedback", "amy")).status).toBe(
      403,
    );
    const list = await t.call("/free/admin/reward-feedback", "boss");
    expect(list.status).toBe(200);
    expect(list.json.items.map((i: { uid: string }) => i.uid).sort()).toEqual([
      "amy",
      "bob",
    ]);
    expect(list.json.defaultCredits).toBe(500);
  });

  it("awards credits once, as a grant in the sender's ledger", async () => {
    const t = setup();
    const { json } = await t.call("/free/reward-feedback", "amy", {
      topic: "promotion",
      message: "Make the click louder.",
    });
    const id = json.feedback.id as string;
    expect(
      (
        await t.call("/free/admin/reward-feedback/award", "amy", {
          id,
          credits: 500,
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await t.call("/free/admin/reward-feedback/award", "boss", {
          id,
          credits: 0,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await t.call("/free/admin/reward-feedback/award", "boss", {
          id,
          credits: REWARD_LIMITS.maxAwardCredits + 1,
        })
      ).status,
    ).toBe(400);

    const awarded = await t.call("/free/admin/reward-feedback/award", "boss", {
      id,
      credits: 500,
    });
    expect(awarded.status).toBe(200);
    expect(awarded.json.feedback).toMatchObject({
      status: "awarded",
      awardedCredits: 500,
    });
    // 500 credits is what the $5 pack buys.
    const pack = t.config.billing.packs[0]!;
    expect((await t.ledger.balance("amy")).balanceMicro).toBe(pack.creditMicro);
    const [entry] = await t.ledger.history("amy");
    expect(entry).toMatchObject({
      kind: "grant",
      ref: `feedback:${id}`,
      note: "Thanks for your feedback",
    });

    // A second press changes nothing.
    expect(
      (
        await t.call("/free/admin/reward-feedback/award", "boss", {
          id,
          credits: 500,
        })
      ).status,
    ).toBe(409);
    expect((await t.ledger.balance("amy")).balanceMicro).toBe(pack.creditMicro);
    // And an awarded message can't be marked declined.
    expect(
      (
        await t.call("/free/admin/reward-feedback/decide", "boss", {
          id,
          status: "declined",
        })
      ).json.feedback.status,
    ).toBe("awarded");
    // The sender sees it was awarded.
    expect(
      (await t.call("/free/reward-feedback", "amy")).json.items[0],
    ).toMatchObject({ status: "awarded", awardedCredits: 500 });
  });

  it("pays once even when two awards arrive together", async () => {
    const t = setup();
    const id = (
      await t.call("/free/reward-feedback", "amy", {
        topic: "paid-limit",
        message: "It stopped.",
      })
    ).json.feedback.id as string;
    const results = await Promise.all(
      [1, 2].map(() =>
        t.call("/free/admin/reward-feedback/award", "boss", {
          id,
          credits: 500,
        }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await t.ledger.history("amy")).toHaveLength(1);
  });

  it("marks feedback declined and back to new without credit", async () => {
    const t = setup();
    const id = (
      await t.call("/free/reward-feedback", "amy", {
        topic: "promotion",
        message: "Meh.",
      })
    ).json.feedback.id as string;
    expect(
      (
        await t.call("/free/admin/reward-feedback/decide", "boss", {
          id,
          status: "declined",
        })
      ).json.feedback.status,
    ).toBe("declined");
    expect(
      (await t.call("/free/admin/reward-feedback?status=new", "boss")).json
        .items,
    ).toHaveLength(0);
    expect(
      (
        await t.call("/free/admin/reward-feedback/decide", "boss", {
          id,
          status: "new",
        })
      ).json.feedback.status,
    ).toBe("new");
    expect(await t.ledger.history("amy")).toHaveLength(0);
    expect(
      (
        await t.call("/free/admin/reward-feedback/award", "boss", {
          id: "nope",
          credits: 500,
        })
      ).status,
    ).toBe(404);
  });
});
