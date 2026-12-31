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
            email: `${token.slice(5)}@home.example`,
            name: `${token.slice(5)} Harper-Lee`,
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
  return { call, db, ledger, config };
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

  describe("when the sender deletes their account", () => {
    const rows = async (t: ReturnType<typeof setup>) =>
      (
        await t.db
          .prepare("SELECT * FROM reward_feedback")
          .all<Record<string, unknown>>()
      ).results!;
    const remove = (t: ReturnType<typeof setup>, user: string) =>
      t.call("/free/credits/refund", user, { reason: "account_deleted" });

    it("keeps the words, and nothing in the row leads to the person", async () => {
      const t = setup();
      const send = async (user: string, message: string) =>
        (
          await t.call("/free/reward-feedback", user, {
            topic: "promotion",
            message,
            page: "/tools/amys-own-tool",
          })
        ).json.feedback.id as string;
      const awarded = await send(
        "amy",
        "The tuner is too slow. AMY  harper-lee, amy@home.example or a.h@school.co.uk, account amy",
      );
      const fresh = await send("amy", "More scales, please.");
      const other = await send("bob", "Mine stays. bob@home.example");
      await t.call("/free/admin/reward-feedback/award", "boss", {
        id: awarded,
        credits: 500,
      });
      const bobs = (await rows(t)).find((row) => row.id === other);

      await remove(t, "amy");
      await remove(t, "amy");

      const after = await rows(t);
      expect(after.find((row) => row.id === other)).toEqual(bobs);
      const kept = after.filter((row) => row.id !== other);
      expect(kept.map((row) => row.message).sort()).toEqual([
        "More scales, please.",
        "The tuner is too slow. [name removed], [email removed] or [email removed], account [ID removed]",
      ]);
      // The whole row, so that a column added later is looked at too.
      expect(JSON.stringify(kept)).not.toMatch(/amy|harper|@/i);
      for (const row of kept) {
        expect(row).toMatchObject({ uid: "", page: null, decided_at: null });
        expect(Number(row.created_at) % 86_400_000).toBe(0);
        // The credit history has the old id beside the account's.
        expect([awarded, fresh]).not.toContain(row.id);
        expect(
          await t.db
            .prepare("SELECT 1 AS n FROM credit_entries WHERE ref = ?")
            .bind(`feedback:${String(row.id)}`)
            .first(),
        ).toBeNull();
      }
    });

    it("can still be read and marked not used, but not awarded", async () => {
      const t = setup();
      await t.call("/free/reward-feedback", "amy", {
        topic: "promotion",
        message: "More scales.",
      });
      await remove(t, "amy");
      const [item] = (await t.call("/free/admin/reward-feedback", "boss")).json
        .items;
      expect(item).toMatchObject({
        uid: "",
        message: "More scales.",
        status: "new",
      });
      const award = await t.call("/free/admin/reward-feedback/award", "boss", {
        id: item.id,
        credits: 500,
      });
      expect(award.status).toBe(409);
      expect(award.json.code).toBe("sender_gone");
      const declined = await t.call(
        "/free/admin/reward-feedback/decide",
        "boss",
        { id: item.id, status: "declined" },
      );
      expect(declined.json.feedback.status).toBe("declined");
    });

    it("a plain refund request leaves the feedback alone", async () => {
      const t = setup();
      await t.call("/free/reward-feedback", "amy", {
        topic: "promotion",
        message: "hi",
      });
      await t.call("/free/credits/refund", "amy", { reason: "requested" });
      expect((await rows(t))[0]).toMatchObject({ uid: "amy", message: "hi" });
    });

    it("the account isn't told it can go while its ID is still there", async () => {
      const t = setup();
      await t.db.prepare("DROP TABLE reward_feedback").run();
      const response = await remove(t, "amy").catch(() => ({ status: 500 }));
      expect(response.status).toBe(500);
    });
  });
});
