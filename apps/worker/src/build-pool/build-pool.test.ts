import type { GenerateEvent } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { CreditLedger } from "../credits/ledger";
import {
  APP,
  BASE_TOOL,
  BILLING,
  fix,
  numberedTools,
  setup,
  toolOf,
} from "../test-app";
import { d1 } from "../test-d1";
import {
  POOL_FORGET_MS,
  PoolStore,
  poolPeriod,
  type PoolLimits,
} from "./store";
import { pretendAnthropic, refuses, says, type Answer } from "./test-anthropic";

const NEW_TOOL = { mode: "create", prompt: "a drone" };
const RUN = "0f8fad5b-d9cb-469f-a165-70867728950e";

/** The app with the pool switched on; a build costs half a dollar unless its answer says otherwise. */
function pooled(
  options: Omit<NonNullable<Parameters<typeof setup>[0]>, "pool"> & {
    answers?: Answer[];
    limits?: Partial<PoolLimits>;
    renewsDay?: number;
  } = {},
) {
  const { answers = [says()], limits, renewsDay, ...rest } = options;
  const anthropic = pretendAnthropic(...answers);
  const app = setup({
    ...rest,
    pool: {
      chat: anthropic.chat,
      ...(limits ? { limits } : {}),
      ...(renewsDay ? { renewsDay } : {}),
    },
  });
  const send = (
    path: string,
    who: { user?: string; ip?: string; appCheck?: string | null },
    body?: unknown,
  ) =>
    app.app.request(path, {
      method: body ? "POST" : "GET",
      headers: {
        Origin: APP,
        "Content-Type": "application/json",
        "CF-Connecting-IP": who.ip ?? "203.0.113.1",
        ...(who.appCheck === null
          ? {}
          : { "X-Firebase-AppCheck": who.appCheck ?? "visitor-check" }),
        ...(who.user ? { Authorization: `Bearer good-${who.user}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  /** A build by somebody: `user` signed in, else a browser. */
  const build = async (
    who: {
      user?: string;
      device?: string;
      ip?: string;
      appCheck?: string | null;
    } = {},
    body: object = NEW_TOOL,
  ) => {
    const response = await send("/free/generate", who, {
      ...body,
      ...(who.user ? {} : { device: who.device ?? "browser-0000000001" }),
    });
    if (!response.headers.get("content-type")?.includes("ndjson"))
      return {
        status: response.status,
        json: (await response.json()) as { error: string; code: string },
        events: undefined,
      };
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as GenerateEvent & { code?: string });
    return { status: response.status, events, json: undefined };
  };
  const rows = async () =>
    (
      await app.db
        .prepare("SELECT * FROM pool_runs ORDER BY started_at, id")
        .bind()
        .all<Record<string, unknown>>()
    ).results;
  const ask = async (who: {
    user?: string;
    device?: string;
    ip?: string;
    appCheck?: string | null;
  }) =>
    (await (
      await send("/free/pool", who, {
        ...(who.user ? {} : { device: who.device ?? "browser-0000000001" }),
      })
    ).json()) as { open: boolean; fixes: boolean; unchecked?: boolean };
  const isOpen = async (who: Parameters<typeof ask>[0]) =>
    (await ask(who)).open;
  return { ...app, anthropic, send, build, rows, ask, isOpen };
}
type Built = { events?: (GenerateEvent & { code?: string })[] | undefined };
const last = (result: Built) => result.events!.at(-1)!;
const madeATool = (result: Built) => result.events?.at(-1)?.type === "tool";

describe("a build from the pool", () => {
  it("is for somebody without an account, and says it was free", async () => {
    const { build, calls, rows } = pooled();
    const result = await build();
    expect(last(result)).toMatchObject({
      type: "tool",
      tool: { manifest: { title: "Drone Lab" } },
      cost: { paid: false, kind: "build" },
    });
    expect(calls).toHaveLength(0); // nothing went to OpenRouter
    expect(await rows()).toMatchObject([
      {
        kind: "build",
        signed_in: 0,
        reserved_micro: 2_000_000,
        cost_micro: 500_000,
        ok: 1,
        model: "anthropic/claude-opus-5.5",
      },
    ]);
  });

  it("comes before an account's own free builds, which stay", async () => {
    const { build, status, calls } = pooled();
    expect(madeATool(await build({ user: "u1" }))).toBe(true);
    expect(calls).toHaveLength(0);
    expect(await status("u1")).toMatchObject({ used: 0 });
  });

  it("keeps no address and no account id, and forgets who it was for", async () => {
    const { build, rows, now, db } = pooled();
    const store = new PoolStore(db);
    await build({ user: "u1", ip: "203.0.113.77" });
    const [row] = await rows();
    expect(JSON.stringify(row)).not.toMatch(/203\.0|u1"/);
    expect(row!.person).toMatch(/^[0-9a-f]{32}$/);
    await store.forget(now() + POOL_FORGET_MS);
    expect((await rows())[0]!.person).toBe(row!.person);
    await store.forget(now() + POOL_FORGET_MS + 1);
    expect((await rows())[0]).toMatchObject({ person: null, network: null });
  });

  it("is only for the real app: a browser Google's check turns away isn't offered one, and hears why", async () => {
    const { build, ask, anthropic, rows } = pooled();
    for (const appCheck of [null, "forged"]) {
      expect(await ask({ appCheck })).toEqual({
        open: false,
        fixes: false,
        unchecked: true,
      });
      expect(await build({ appCheck })).toMatchObject({
        status: 403,
        json: { code: "app_check" },
      });
    }
    expect(anthropic.asked).toHaveLength(0);
    expect(await rows()).toHaveLength(0);
    expect(await ask({})).toEqual({ open: true, fixes: false });
    // An account's own free builds don't need the check.
    expect(madeATool(await build({ user: "u1", appCheck: null }))).toBe(true);
    // With no room left, trying another browser wouldn't help, so it isn't suggested.
    const empty = pooled({ limits: { capUsd: 1 } });
    expect(await empty.ask({ appCheck: null })).toEqual({
      open: false,
      fixes: false,
    });
  });

  it("needs the browser's id when nobody is signed in", async () => {
    const { send, anthropic } = pooled();
    expect((await send("/free/generate", {}, NEW_TOOL)).status).toBe(401);
    expect(anthropic.asked).toHaveLength(0);
  });

  it("gives only builds to people without an account", async () => {
    const { send } = pooled();
    for (const path of ["/free/lesson", "/free/plan", "/free/help"])
      expect((await send(path, {}, { transcript: "x" })).status).toBe(401);
    expect((await send("/free/status", {})).status).toBe(401);
  });

  it("can be collected by the browser that asked, after its stream broke", async () => {
    const { build, send } = pooled();
    await build({}, { ...NEW_TOOL, runId: RUN });
    const kept = await (await send(`/free/run/${RUN}`, {})).json();
    expect(kept).toMatchObject({
      status: "done",
      paid: false,
      charged: false,
      event: { type: "tool" },
    });
    // A short id could be guessed, so nothing is kept under one.
    await build(
      { device: "browser-0000000002" },
      { ...NEW_TOOL, runId: "12345678" },
    );
    expect(await (await send("/free/run/12345678", {})).json()).toEqual({
      status: "unknown",
    });
  });
});

describe("the pool's fixes", () => {
  it("are free for a tool it built, twice, and don't use up builds", async () => {
    const tool = numberedTools();
    const { build, rows, anthropic, ask } = pooled({
      answers: [(asked, signal) => says(tool())(asked, signal)],
      limits: { personDaily: 1 },
    });
    const first = toolOf(await build());
    expect(await ask({})).toEqual({ open: false, fixes: true });
    const second = await build({}, fix(first));
    expect(last(second)).toMatchObject({ cost: { kind: "repair" } });
    const third = toolOf(await build({}, fix(toolOf(second))));
    expect((await build({}, fix(third))).status).toBe(401);
    expect(await ask({})).toEqual({ open: false, fixes: false });
    expect(anthropic.asked).toHaveLength(3);
    expect((await rows()).map((r) => r.kind).sort()).toEqual([
      "build",
      "repair",
      "repair",
    ]);
  });

  it("of somebody else's tool count as a build", async () => {
    const { build, rows } = pooled();
    const tool = toolOf(await build());
    await build({ device: "browser-0000000002" }, fix(tool));
    expect((await rows()).map((r) => r.kind)).toEqual(["build", "build"]);
  });

  it("of a tool the account's own free build made stay with that", async () => {
    const { build, setClock, now, anthropic, status } = pooled({
      limits: { capUsd: 1 },
    });
    const tool = toolOf(await build({ user: "u1" }));
    setClock(new Date(now() + 1_000));
    await build({ user: "u1" }, fix(tool));
    expect(anthropic.asked).toHaveLength(0);
    expect(await status("u1")).toMatchObject({ used: 1, repairsRemaining: 1 });
  });
});

describe("the pool's money", () => {
  const four = [1, 2, 3, 4].map((n) => ({
    device: `browser-000000000${n}`,
    ip: `203.0.113.${n}`,
  }));

  it("lets one of two requests at the same moment have the last of it", async () => {
    // The build that got it is held open until all four are either building or refused: one that ends sooner gives
    // back what it didn't use, and then a second one rightly fits.
    let decided = 0;
    let release = () => {};
    const allDecided = new Promise<void>((resolve) => (release = resolve));
    const decide = () => {
      if (++decided === four.length) release();
    };
    const { build, rows, anthropic } = pooled({
      limits: { capUsd: 3 },
      answers: [
        async (asked, signal) => {
          decide();
          await allDecided;
          return says()(asked, signal);
        },
      ],
    });
    const results = await Promise.all(
      four.map(async (who) => {
        const result = await build(who);
        if (!result.events) decide();
        return result;
      }),
    );
    expect(results.filter((r) => r.events && madeATool(r))).toHaveLength(1);
    expect(results.filter((r) => r.status === 401)).toHaveLength(3);
    expect(anthropic.asked).toHaveLength(1);
    expect(await rows()).toHaveLength(1);
  });

  it.each([
    [0, 0],
    [20, 0],
    [0, 3],
    [5, 3],
    [20, 3],
  ])(
    "is never promised twice, with answers after %i ms and requests %i ms apart",
    async (answerMs, apartMs) => {
      const wait = (ms: number) =>
        new Promise((resolve) => setTimeout(resolve, ms));
      const totals: number[] = [];
      const { build, rows } = pooled({
        limits: { capUsd: 3 },
        answers: [
          async (asked, signal) => {
            const counted = await rows();
            totals.push(
              counted.reduce(
                (sum, r) => sum + Number(r.cost_micro ?? r.reserved_micro),
                0,
              ),
            );
            await wait(answerMs);
            return says()(asked, signal);
          },
        ],
      });
      await Promise.all(
        four.map(async (who, n) => {
          await wait(n * apartMs);
          return build(who);
        }),
      );
      expect(totals.length).toBeGreaterThan(0);
      expect(Math.max(...totals)).toBeLessThanOrEqual(3_000_000);
    },
  );

  it("gives back what a build didn't use", async () => {
    const { build, isOpen } = pooled({ limits: { capUsd: 3 } });
    for (const n of [1, 2, 3]) {
      const who = { device: `browser-000000000${n}`, ip: `203.0.113.${n}` };
      expect(madeATool(await build(who))).toBe(true);
    }
    // $1.50 spent: a fourth could cost $2.
    expect(
      await isOpen({ device: "browser-0000000004", ip: "203.0.113.4" }),
    ).toBe(false);
  });

  it("goes on counting all of a build that never settled", async () => {
    const {
      store: _store,
      db,
      isOpen,
      now,
    } = pooled({ limits: { capUsd: 3 } });
    await db
      .prepare(
        "INSERT INTO pool_runs (id, root, kind, period, day, signed_in, reserved_micro, started_at) VALUES ('a', 'a', 'build', '2026-11-12', '2026-12-04', 0, 2000000, ?)",
      )
      .bind(now() - 86_400_000)
      .run();
    expect(await isOpen({})).toBe(false);
  });

  it("starts again on the credit's renewal day, not the first of the month", async () => {
    const { isOpen, build, setClock } = pooled({
      limits: { capUsd: 2 },
      now: new Date("2026-12-31T12:00:00Z"),
    });
    await build();
    for (const [at, open] of [
      ["2027-01-01T00:00:00Z", false],
      ["2027-01-11T23:59:59Z", false],
      ["2027-01-12T00:00:00Z", true],
    ] as const) {
      setClock(new Date(at));
      expect(await isOpen({}), at).toBe(open);
    }
  });

  it("keeps a day from using the month", async () => {
    const { build, isOpen, setClock } = pooled({ limits: { dailyUsd: 2.4 } });
    await build();
    const other = { device: "browser-0000000002", ip: "203.0.113.2" };
    expect(await isOpen(other)).toBe(false);
    setClock(new Date("2026-12-06T00:00:00Z"));
    expect(await isOpen(other)).toBe(true);
  });

  it("limits one person, by account or by browser", async () => {
    const { build, isOpen, setClock } = pooled({
      limits: { personDaily: 1, personMonthly: 2 },
    });
    for (const [n, who] of [
      { user: "u1", ip: "203.0.113.1" },
      { device: "browser-0000000001", ip: "203.0.113.2" },
    ].entries()) {
      setClock(new Date(`2026-12-05T1${n}:00:00Z`));
      await build(who);
      expect(await isOpen({ ...who, ip: "203.0.113.9" })).toBe(false);
      setClock(new Date(`2026-12-06T1${n}:00:00Z`));
      expect(await isOpen(who)).toBe(true);
      await build(who);
      setClock(new Date(`2026-12-07T1${n}:00:00Z`));
      expect(await isOpen(who)).toBe(false);
    }
  });

  it("limits one network, however many browsers are cleared or accounts made", async () => {
    const { build, isOpen } = pooled({ limits: { networkDaily: 2 } });
    await build({ device: "browser-0000000001" });
    await build({ user: "u1" });
    expect(await isOpen({ device: "browser-0000000003" })).toBe(false);
    expect(await isOpen({ user: "u2" })).toBe(false);
    expect(await isOpen({ user: "u2", ip: "203.0.113.2" })).toBe(true);
  });

  it("limits what one network costs, fixes too, and leaves the rest to others", async () => {
    const { build, ask, rows } = pooled({ limits: { networkUsd: 2.9 } });
    const tool = toolOf(await build());
    const mine = {};
    expect(await ask(mine)).toEqual({ open: true, fixes: true });
    await build(mine, fix(tool)); // $1.00 spent: another $2 doesn't fit
    expect(await ask(mine)).toEqual({ open: false, fixes: false });
    expect((await build(mine, fix(tool))).status).toBe(401);
    expect(await rows()).toHaveLength(2);
    expect((await ask({ ip: "203.0.113.2" })).open).toBe(true);
  });

  it("stops a school at $10 a month: accounts go on to their own builds, visitors hear what to do, other networks don't notice", async () => {
    const { build, ask, rows, status } = pooled({
      limits: { dailyUsd: 95, networkDaily: 99, networkMonthly: 99 },
    });
    const pupil = (n: number) => ({ device: `browser-00000001${10 + n}` });
    const tool = toolOf(await build(pupil(0)));
    let builds = 1;
    while (builds < 40 && madeATool(await build(pupil(builds)))) builds += 1;
    // $0.50 each here: the last starts with $8 spent, so its $2 still fits.
    expect(builds).toBe(17);
    const cost = (await rows()).reduce((n, r) => n + Number(r.cost_micro), 0);
    expect(cost).toBeLessThanOrEqual(10_000_000);

    expect(await ask(pupil(0))).toEqual({ open: false, fixes: false });
    for (const refused of [
      await build(pupil(50)),
      await build(pupil(0), fix(tool)),
    ]) {
      expect(refused).toMatchObject({
        status: 401,
        json: { code: "signed_out" },
      });
      expect(refused.json!.error).toMatch(/Sign in .* your own OpenRouter key/);
    }
    expect(madeATool(await build({ user: "u1" }))).toBe(true);
    expect(await status("u1")).toMatchObject({ used: 1 });
    expect(await rows()).toHaveLength(17);

    const elsewhere = { ...pupil(60), ip: "203.0.113.2" };
    expect(madeATool(await build(elsewhere))).toBe(true);
    expect(await rows()).toHaveLength(18);
  });

  it("never passes the month's cap with fifty requests at the same moment", async () => {
    const { build, rows } = pooled({ limits: { capUsd: 9, dailyUsd: 100 } });
    await Promise.all(
      Array.from({ length: 50 }, (_, n) =>
        build({
          device: `browser-00000001${String(n).padStart(2, "0")}`,
          ip: `203.0.113.${n}`,
        }),
      ),
    );
    const all = await rows();
    const cost = all.reduce((sum, r) => sum + Number(r.cost_micro), 0);
    expect(all.length).toBeGreaterThan(0);
    expect(cost).toBeLessThanOrEqual(9_000_000);
    // What was set aside when each one started never passed the cap either.
    expect(all.length).toBeLessThanOrEqual(15);
  });
});

describe("when the pool can't pay, today's rules", () => {
  it("give an account its own free build", async () => {
    const { build, calls, status } = pooled({ limits: { capUsd: 1 } });
    expect(last(await build({ user: "u1" }))).toMatchObject({
      type: "tool",
      cost: { paid: false, buildsLeft: 11 },
    });
    expect(calls).toHaveLength(1);
    expect(await status("u1")).toMatchObject({ used: 1 });
  });

  it("ask a visitor to sign in", async () => {
    const { build } = pooled({ limits: { capUsd: 1 } });
    expect(await build()).toMatchObject({
      status: 401,
      json: { code: "signed_out" },
    });
  });

  const DOWN: [string, Answer[], number][] = [
    [
      "no credit is left",
      [refuses(400, "invalid_request_error", "Your credit balance is too low")],
      1,
    ],
    [
      "the spending limit is reached",
      [
        refuses(
          400,
          "invalid_request_error",
          "You have reached your specified API usage limits",
        ),
      ],
      1,
    ],
    [
      "the key is refused",
      [refuses(401, "authentication_error", "invalid x-api-key")],
      1,
    ],
    // Its retries, then the backup model.
    ["Anthropic is down", [refuses(529, "overloaded_error", "Overloaded")], 4],
  ];
  it.each(DOWN)("take over when %s", async (_why, answers, asked) => {
    const { build, calls, status, anthropic, rows, send } = pooled({ answers });
    const result = await build({ user: "u1" }, { ...NEW_TOOL, runId: RUN });
    expect(last(result)).toMatchObject({
      type: "tool",
      cost: { paid: false, buildsLeft: 11 },
    });
    expect(result.events!.filter((e) => e.type === "error")).toEqual([]);
    expect(calls).toHaveLength(1);
    expect(anthropic.asked).toHaveLength(asked);
    expect(await status("u1")).toMatchObject({ used: 1 });
    expect(await rows()).toMatchObject([{ ok: 0, cost_micro: 0 }]);
    expect(
      await (await send(`/free/run/${RUN}`, { user: "u1" })).json(),
    ).toMatchObject({ status: "done", event: { type: "tool" } });
  });
  it.each(DOWN)("ask a visitor to sign in when %s", async (_why, answers) => {
    const { build, send } = pooled({ answers });
    const result = await build({}, { ...NEW_TOOL, runId: RUN });
    expect(last(result)).toMatchObject({ type: "error", code: "signed_out" });
    expect(await (await send(`/free/run/${RUN}`, {})).json()).toMatchObject({
      status: "failed",
      code: "signed_out",
    });
  });

  it("aren't kept waiting for a refusal again until later", async () => {
    const { build, anthropic, isOpen, setClock, now } = pooled({
      answers: [refuses(402, "billing_error", "No credit"), says()],
    });
    await build({ user: "u1" });
    expect(await isOpen({ user: "u2" })).toBe(false);
    await build({ user: "u2" });
    expect(anthropic.asked).toHaveLength(1);
    setClock(new Date(now() + 6 * 60 * 60 * 1000 + 1));
    expect(madeATool(await build({ user: "u3" }))).toBe(true);
    expect(anthropic.asked).toHaveLength(2);
  });

  it("take over when the database can't say", async () => {
    const { build, db, calls } = pooled();
    await db.prepare("DROP TABLE pool_runs").bind().run();
    expect(madeATool(await build({ user: "u1" }))).toBe(true);
    expect(madeATool(await build({ user: "u2" }, fix(BASE_TOOL)))).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it("say the same as ever about a request the provider declines", async () => {
    const { build, calls, rows } = pooled({
      answers: [says("", { output: 500 }, "refusal")],
    });
    expect(last(await build({ user: "u1" }))).toMatchObject({
      type: "error",
      code: "content_refused",
    });
    expect(calls).toHaveLength(0);
    expect(await rows()).toMatchObject([{ ok: 0, cost_micro: 10_000 }]);
  });

  it("aren't tried after a build that was asked for and came back broken", async () => {
    const { build, calls } = pooled({ answers: [says("No file here.")] });
    const result = await build({ user: "u1" });
    expect(last(result)).toMatchObject({ type: "error" });
    expect(last(result).code).toBeUndefined();
    expect(calls).toHaveLength(0);
  });
});

describe("the pool and paid credits", () => {
  const paying = async (options: Parameters<typeof pooled>[0] = {}) => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "u1",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const app = pooled({ ledger, config: { billing: BILLING }, ...options });
    return {
      ...app,
      left: async () => (await ledger.balance("u1")).availableMicro,
    };
  };
  const CREDITS = { ...NEW_TOOL, payWith: "credits", autoModel: true };

  it("pays for somebody on credits who chose nothing different", async () => {
    const { build, left } = await paying();
    expect(last(await build({ user: "u1" }, CREDITS))).toMatchObject({
      cost: { paid: false },
    });
    expect(await left()).toBe(5_000_000);
  });

  it.each([
    { autoModel: false, model: "openai/gpt-6.2-sol" },
    { effort: "high" },
    { plan: "skip" },
    { promptSize: "short" },
    { resume: RUN },
  ])("leaves %j to their credits", async (choice) => {
    const { build, left, anthropic } = await paying();
    await build({ user: "u1" }, { ...CREDITS, ...choice });
    expect(anthropic.asked).toHaveLength(0);
    expect(await left()).toBeLessThan(5_000_000);
  });

  it("leaves a fix that names no purse, on a model they chose, to their credits, unless the pool made the tool", async () => {
    const { build, left, anthropic, rows } = await paying();
    const chosen = { model: "openai/gpt-6.2-sol" };
    // The pool's own tool: its fix is free, as the app says.
    const tool = toolOf(await build({ user: "u1" }, CREDITS));
    await build({ user: "u1" }, { ...fix(tool), ...chosen });
    expect((await rows()).map((r) => r.kind).sort()).toEqual([
      "build",
      "repair",
    ]);
    expect(await left()).toBe(5_000_000);
    // Nothing free made this one: today's rules, not a free build from the pool on another model.
    await build({ user: "u1" }, { ...fix(BASE_TOOL), ...chosen });
    expect(anthropic.asked).toHaveLength(2);
  });

  it("goes on to an account's own free builds, then its credits, when Anthropic is down", async () => {
    const { build, left, status } = await paying({
      answers: [refuses(529, "overloaded_error", "Overloaded")],
    });
    const free = { ...NEW_TOOL, payWith: "free" };
    while ((await status("u1")).remaining > 0) {
      expect(last(await build({ user: "u1" }, free))).toMatchObject({
        cost: { paid: false },
      });
      expect(await left()).toBe(5_000_000);
    }
    // Bryan, 30 December: "it should automatically switch to paid credits if they have credits."
    expect(last(await build({ user: "u1" }, free))).toMatchObject({
      cost: { paid: true },
    });
    expect(await left()).toBeLessThan(5_000_000);
  });

  it("leaves it to their own key, not their credits, when neither the pool nor their free builds can pay", async () => {
    const { build, left, status } = await paying({
      answers: [refuses(529, "overloaded_error", "Overloaded")],
    });
    const free = { ...NEW_TOOL, payWith: "free", ownKey: true };
    while ((await status("u1")).remaining > 0)
      await build({ user: "u1" }, free);
    expect(last(await build({ user: "u1" }, free))).toMatchObject({
      type: "error",
      code: "used_up",
    });
    expect(await left()).toBe(5_000_000);
  });
});

describe("stopping a build", () => {
  const never: Answer = (_asked, signal) =>
    new Promise((_resolve, reject) =>
      signal!.addEventListener("abort", () =>
        reject(new DOMException("Aborted", "AbortError")),
      ),
    );

  it("ends it, and doesn't start another", async () => {
    const { build, send, calls, rows } = pooled({ answers: [never] });
    const going = build({ user: "u1" }, { ...NEW_TOOL, runId: RUN });
    await expect
      .poll(async () =>
        (
          await send(`/free/run/${RUN}/cancel`, { user: "u1" }, { a: 1 })
        ).json(),
      )
      .toEqual({ cancelled: true });
    await going.catch(() => {});
    expect(calls).toHaveLength(0);
    expect(await rows()).toMatchObject([{ ok: 0 }]);
    expect(
      await (await send(`/free/run/${RUN}`, { user: "u1" })).json(),
    ).toMatchObject({ status: "failed", code: "cancelled" });
  });

  it("counts all of one that ran out of time", async () => {
    const { build, rows, calls } = pooled({
      answers: [never],
      runDeadlineMs: 30,
    });
    expect(last(await build({ user: "u1" }))).toMatchObject({ type: "error" });
    expect(await rows()).toMatchObject([{ ok: 0, cost_micro: 2_000_000 }]);
    expect(calls).toHaveLength(0);
  });
});

describe("switched off", () => {
  it("nothing changes", async () => {
    const { request, build } = setup();
    expect(await build("u1")).toMatchObject({ status: 200 });
    expect(await (await request("/free/offer")).json()).not.toHaveProperty(
      "pool",
    );
    for (const path of ["/free/generate", "/free/pool"])
      expect(
        (await request(path, { body: { ...NEW_TOOL, base: BASE_TOOL } }))
          .status,
      ).toBe(401);
    expect((await request(`/free/run/${RUN}`)).status).toBe(401);
    expect(
      await (await request("/free/pool", { user: "u1", body: {} })).json(),
    ).toEqual({ open: false, fixes: false });
  });
});

describe("what people and staff can see", () => {
  it("the offer says how many a day, never what's left", async () => {
    const { request } = pooled();
    expect(await (await request("/free/offer")).json()).toMatchObject({
      pool: { perDay: 2 },
    });
  });

  it("staff see the month's figures, nobody else", async () => {
    const { build, request } = pooled({ staff: ["boss"] });
    await build();
    await build({ user: "u1", ip: "203.0.113.2" });
    expect((await request("/free/admin/pool", { user: "u1" })).status).toBe(
      403,
    );
    expect(
      await (await request("/free/admin/pool", { user: "boss" })).json(),
    ).toEqual({
      enabled: true,
      since: "2026-11-12",
      resetsAt: "2026-12-12T00:00:00.000Z",
      capMicro: 95_000_000,
      dailyMicro: 8_000_000,
      spentMicro: 1_000_000,
      heldMicro: 0,
      todayMicro: 1_000_000,
      builds: 2,
      visitorBuilds: 1,
      fixes: 0,
      failed: 0,
      stop: null,
    });
  });

  it("the admin page hears whether builds go on from it: not with its day used up, nor without a pool", async () => {
    const state = async (limits: Partial<PoolLimits>) => {
      const { build, request } = pooled({ staff: ["boss"], limits });
      await build();
      const answer = await request("/free/admin/overview", { user: "boss" });
      return ((await answer.json()) as { buildPool: unknown }).buildPool;
    };
    expect(await state({})).toEqual({ open: true, stop: null });
    // Half a dollar is spent, and a build sets two aside.
    expect(await state({ dailyUsd: 2.4 })).toEqual({ open: false, stop: null });
    expect(await state({ capUsd: 2.4 })).toEqual({ open: false, stop: null });
    const without = setup({ staff: ["boss"] });
    const answer = await without.request("/free/admin/overview", {
      user: "boss",
    });
    expect(await answer.json()).toMatchObject({ buildPool: null });
  });
});

describe("the credit's month", () => {
  it.each([
    [12, "2026-12-11T23:59:59Z", "2026-11-12", "2026-12-12"],
    [12, "2026-12-12T00:00:00Z", "2026-12-12", "2027-01-12"],
    [31, "2027-02-27T12:00:00Z", "2027-01-31", "2027-02-28"],
    [31, "2027-02-28T00:00:00Z", "2027-02-28", "2027-03-31"],
    [30, "2027-03-29T00:00:00Z", "2027-02-28", "2027-03-30"],
    [1, "2027-01-01T00:00:00Z", "2027-01-01", "2027-02-01"],
  ])("renewing on the %i, at %s", (day, now, period, next) => {
    expect(poolPeriod(day, new Date(now))).toEqual({
      period,
      resetsAt: `${next}T00:00:00.000Z`,
    });
  });
});
