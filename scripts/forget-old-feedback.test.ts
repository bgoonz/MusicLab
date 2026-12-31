import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RewardFeedbackStore } from "../apps/worker/src/feedback/reward-feedback";
import { d1 } from "../apps/worker/src/test-d1";
import { liveProject, run, type Deps } from "./forget-old-feedback";

const OWNER = "owner-1234";
const [HERE, GONE] = ["still-here-1", "long-gone-22"];

/** Three messages: two from a deleted account, one from an account that exists. */
async function live() {
  const db = d1();
  const store = new RewardFeedbackStore(db);
  const send = (uid: string, message: string) =>
    store.submit({
      ...{ uid, message, topic: "promotion", page: "/mine" },
      now: Date.parse("2026-12-10T15:30:00Z"),
    });
  await send(GONE, `It's me, ada@home.example (${GONE}); the click's great`);
  await send(GONE, "My name is Ada. More jazz");
  await send(HERE, "Write to bo@home.example");
  const said: string[] = [];
  const accounts = new Set([OWNER, HERE]);
  const deps: Deps = {
    ownerEmail: "boss@home.example",
    say: (line) => said.push(line),
    async sql(command) {
      let rows: Record<string, unknown>[] = [];
      for (const one of command.split(/;\n|;$/).filter((s) => s.trim())) {
        if (/^SELECT/.test(one))
          rows = (await db.prepare(one).all<Record<string, unknown>>())
            .results!;
        else await db.prepare(one).run();
      }
      return rows;
    },
    async lookup(body) {
      if ("email" in body)
        return { status: 200, body: { users: [{ localId: OWNER }] } };
      const users = body.localId
        .filter((uid) => accounts.has(uid))
        .map((localId) => ({ localId }));
      return { status: 200, body: { users } };
    },
  };
  const rows = () =>
    deps.sql("SELECT * FROM reward_feedback ORDER BY uid, message");
  return { deps, rows, said, accounts, send };
}

describe("old feedback from deleted accounts", () => {
  it("is counted without changing anything, or saying whose it is", async () => {
    const { deps, rows, said } = await live();
    const before = await rows();
    expect(await run(deps)).toMatchObject({
      ...{ messages: 3, accounts: 2, deletedAccounts: 1, old: 2 },
      ...{ withIdOrEmail: 1, mayHoldAName: 1 },
    });
    expect(await rows()).toEqual(before);
    expect(said.join()).not.toMatch(/gone|Ada|@|jazz/);
  });

  it("loses its sender once, and nobody else's does", async () => {
    const { deps, rows } = await live();
    const { code } = await run(deps);
    const kept = (await rows()).find((r) => r.uid === HERE);
    const old = (await rows()).map((r) => r.id);
    await run(deps, code);
    const after = await rows();
    expect(after.filter((r) => r.uid === "")).toEqual([
      expect.objectContaining({
        message: "It's me, [email removed] ([ID removed]); the click's great",
        page: null,
        created_at: Date.parse("2026-12-10"),
      }),
      expect.objectContaining({ message: "My name is Ada. More jazz" }),
    ]);
    for (const row of after.filter((r) => r.uid === ""))
      expect(old).not.toContain(row.id);
    expect(after.find((r) => r.uid === HERE)).toEqual(kept);
    await expect(run(deps, code)).rejects.toThrow("count again");
  });

  it("does nothing when a message came after the count", async () => {
    const { deps, rows, send } = await live();
    const { code } = await run(deps);
    await send(GONE, "One more");
    const before = await rows();
    await expect(run(deps, code)).rejects.toThrow("count again");
    expect(await rows()).toEqual(before);
  });

  it("stops when it can't be sure an account is gone", async () => {
    const answers: [string, (n: number, ids: string[]) => unknown][] = [
      ["normally", () => ({ status: 503, body: {} })],
      ["normally", () => ({ status: 200, body: {} })],
      // An answer that leaves everybody out, as another project's would.
      ["owner's", () => ({ status: 200, body: { users: [] } })],
      [
        "disagree",
        (n, ids) => ({
          status: 200,
          body: { users: (n ? ids : [OWNER]).map((localId) => ({ localId })) },
        }),
      ],
    ];
    for (const [why, answer] of answers) {
      const { deps, rows } = await live();
      const before = await rows();
      const lookup = deps.lookup;
      let n = 0;
      deps.lookup = async (body) =>
        "email" in body
          ? lookup(body)
          : (answer(n++, body.localId) as { status: number; body: unknown });
      await expect(run(deps)).rejects.toThrow(why);
      expect(await rows()).toEqual(before);
    }
  });

  it("asks the project the live Worker takes sign-ins from", () => {
    const read = (path: string) =>
      readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
    expect(
      liveProject(read("apps/worker/wrangler.toml"), read("deploy.json")),
    ).toBeTruthy();
    expect(() =>
      liveProject('FIREBASE_PROJECT_ID = "a"', '{"firebaseProject":"b"}'),
    ).toThrow("different");
  });
});
