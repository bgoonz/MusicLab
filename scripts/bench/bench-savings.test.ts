// The savings benchmark's arms, automatic score, judge and close calls, offline: no network, no spend.
import { beforeAll, describe, expect, it } from "vitest";
import {
  BRIEF_MODEL,
  buildBriefMessages,
  buildMessages,
  buildSystemPrompt,
  DEFAULT_PROMPT_VARIANT,
  conventionsOnly,
  type ChatModel,
  type CompletionRequest,
} from "@practice-lab/generator";
import type { Tool } from "@practice-lab/protocol";
import { loadSources } from "../../apps/server/src/sources";
import {
  pairsOf,
  type PromptBenchRun,
} from "../../apps/web/src/admin/models/prompt-bench";
import {
  armByLabel,
  armChat,
  armSources,
  planArms,
  SAVINGS_ARMS,
  type CallTiming,
} from "./bench-arms";
import { NOVEL } from "./bench-fixtures";
import {
  calibrate,
  calibrationPairs,
  closeCallAnswers,
  closeCallRun,
  judgePair,
  judgePrompt,
  MAX_CLOSE_CALLS,
  pairsAgainst,
  parseVerdict,
  tallies,
  type JudgePair,
} from "./bench-judge";
import { capChat, knownPrice } from "./bench-plan";
import { SIZES, stepsFor } from "./bench-savings-run";
import {
  armScores,
  cascade,
  coldCost,
  gatesFor,
  median,
  scoreRun,
  errorLines,
  soundsPlanned,
  verdict,
  type SavingsResult,
} from "./bench-score";

const rates = (model: string) => knownPrice(model)!.rates;
let sources: Awaited<ReturnType<typeof loadSources>>;
beforeAll(async () => {
  sources = await loadSources();
});

const GOOD = `<lab-play-button></lab-play-button>
<script>
  lab.clock.onBeat(({ time }) => lab.sound.click(time));
</script>`;
const tool = (html: string, title = "Tool"): Tool =>
  ({ manifest: { title, instructions: "Press Start." }, html }) as Tool;

const attempt = (
  cost: number,
  more: Partial<SavingsResult["attempts"][number]> = {},
  usage: Partial<SavingsResult["attempts"][number]["usage"]> = {},
): SavingsResult["attempts"][number] => ({
  seq: 1,
  role: "first",
  attempt: 1,
  configuredModel: "anthropic/claude-sonnet-5.5",
  outcome: "valid",
  durationMs: 1000,
  usage: {
    resolvedModel: null,
    provider: null,
    promptTokens: 50_000,
    completionTokens: 9_000,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: 0,
    cost,
    ...usage,
  },
  ...more,
});
const built = (
  fixtureId: string,
  arm: string,
  html = GOOD,
  cost = 0.3,
  seconds = 80,
): SavingsResult => ({
  fixtureId,
  arm,
  rep: 1,
  ok: true,
  seconds,
  attempts: [attempt(cost)],
  tool: tool(html, `${fixtureId} ${html.length}`),
});

describe("the arms", () => {
  it("have a price for every model, and today's arms change nothing", () => {
    for (const arm of SAVINGS_ARMS)
      for (const model of [arm.model, arm.briefModel])
        expect(knownPrice(model), model).not.toBeNull();
    for (const label of ["live-free", "live-auto"]) {
      const arm = armByLabel(label)!;
      expect(buildSystemPrompt(armSources(sources, arm), "lean-v1")).toBe(
        buildSystemPrompt(sources, "lean-v1"),
      );
      expect(arm.briefModel).toBe(BRIEF_MODEL);
      expect(arm.variant).toBe(DEFAULT_PROMPT_VARIANT);
    }
  });

  it("leave out the longest examples, and nothing else", () => {
    const arm = armByLabel("sonnet56")!;
    const src = armSources(sources, arm);
    expect(src.templates.every((t) => t.source.length <= 60_000)).toBe(true);
    expect(src.templates.length).toBeGreaterThan(5);
    expect(arm.variant).toBe("lean-v2");
    expect(buildSystemPrompt(src, "lean-v1")).toBe(
      buildSystemPrompt(sources, "lean-v1"),
    );
    expect(conventionsOnly("no such heading")).toBe("no such heading");
  });

  it("change only the brief's model, and time the first text", async () => {
    const seen: CompletionRequest[] = [];
    let clock = 0;
    const chat: ChatModel = {
      complete(request) {
        seen.push(request);
        clock += 300;
        request.onText?.(5);
        clock += 700;
        request.onText?.(50);
        return Promise.resolve({ text: "ok", finishReason: "stop" });
      },
    };
    const arm = armByLabel("sonnet56")!;
    const timings: CallTiming[] = [];
    const wrapped = armChat(chat, arm, timings, () => clock);
    const request = {
      mode: "create" as const,
      prompt: "A metronome that goes quiet for two bars",
    };
    await wrapped.complete({
      model: BRIEF_MODEL,
      effort: "low",
      messages: buildBriefMessages(request, sources),
    });
    const heard: number[] = [];
    await wrapped.complete({
      model: arm.model,
      effort: "medium",
      messages: buildMessages(sources, request, arm.variant),
      onText: (n) => heard.push(n),
    });
    expect(seen.map((r) => r.model)).toEqual([arm.briefModel, arm.model]);
    expect(heard).toEqual([5, 50]);
    expect(timings).toEqual([
      { brief: true, firstTextMs: 300, totalMs: 1000 },
      { brief: false, firstTextMs: 300, totalMs: 1000 },
    ]);
    const parts = seen[1]!.messages[0]!.content as {
      cache_control?: unknown;
    }[];
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.map((p) => !!p.cache_control)).toEqual(
      parts.map((_, i) => i === 0),
    );
  });

  it("are planned cheaper than today's where they should be, under the worst case", () => {
    const plan = planArms(NOVEL, SAVINGS_ARMS, sources, rates);
    const of = (label: string) => plan.find((p) => p.arm === label)!;
    expect(of("short").coldUsd).toBeLessThan(0.95 * of("live-auto").coldUsd);
    expect(of("sonnet56").coldUsd).toBeLessThan(of("live-auto").coldUsd);
    expect(of("live-auto").coldUsd).toBeLessThan(of("live-free").coldUsd);
    expect(of("haiku").coldUsd).toBeLessThan(0.05);
    for (const p of plan) expect(p.worstUsd).toBeGreaterThan(p.runUsd);
  });

  it("share one cap, each call held at its own model's price", async () => {
    const chat: ChatModel = {
      complete: () => Promise.resolve({ text: "", finishReason: "stop" }),
    };
    const settings = { maxTokens: 1_000_000, worstCharsPerToken: 2.2 };
    const guarded = capChat(chat, { capUsd: 15, settings, rates });
    const call = (model: string) =>
      guarded.model.complete({ model, effort: "low", messages: [] });
    // $2.50 of Haiku output fits; $20 of Opus output doesn't.
    await call("anthropic/claude-haiku-5.5");
    await expect(call("anthropic/claude-opus-5.6")).rejects.toThrow(/cap/);
    expect(guarded.state.spentUsd).toBeCloseTo(0.5);
  });
});

describe("the automatic checks", () => {
  const failed = (html: string) =>
    gatesFor(built("x", "a", html), undefined, undefined)
      .filter((g) => g.pass === false)
      .map((g) => g.id);

  it("pass a good tool and leave browser checks open until they ran", () => {
    expect(failed(GOOD)).toEqual([]);
    expect(
      gatesFor(built("x", "a"), undefined, undefined).find(
        (g) => g.id === "loads",
      )!.pass,
    ).toBeNull();
  });

  it("catch broken script, made-up SDK names and clicks on a browser timer", () => {
    expect(failed("<script>const a = {;</script>")).toEqual(["script"]);
    expect(failed("<script>lab.sound.kazoo(1);</script>")).toEqual([
      "sdk-names",
    ]);
    expect(
      failed(
        "<script>setInterval(() => { lab.sound.click(); }, 500);</script>",
      ),
    ).toEqual(["timer-sound"]);
    expect(
      failed(
        "<script>setTimeout(() => { note.hidden = true; }, 500);</script>",
      ),
    ).toEqual([]);
    // The paid check's rudiment tool (29 December 2026): the drum is after the timer, not in it.
    expect(
      failed(
        '<script>setTimeout(() => pad.classList.remove("hit"), 90); lab.sound.drum("snare");</script>',
      ),
    ).toEqual([]);
    expect(
      failed("<script>setTimeout(() => lab.sound.drum(snare), 90);</script>"),
    ).toEqual(["timer-sound"]);
    expect(
      failed('<script type="application/json">{ "a": 1 }</script>'),
    ).toEqual([]);
  });

  it("use the browser check: errors, no start, off-clock sound", () => {
    const first = {
      fixtureId: "x",
      arm: "a",
      rep: 1,
      loaded: true,
      started: false,
      errors: 2,
      scheduled: { sounds: 10, ahead: 2 },
      audioRan: false,
      stopped: true,
      fitsPhone: false,
    };
    const fails = (capabilities: string[]) =>
      gatesFor(built("x", "a"), first, { capabilities })
        .filter((g) => g.pass === false)
        .map((g) => g.id);
    expect(fails(["lab.clock"])).toEqual([
      "no-errors",
      "starts",
      "audio-runs",
      "fits-phone",
      "on-clock",
    ]);
    expect(fails(["lab.save"])).not.toContain("starts");
  });

  it("count errors and blocked actions, not warnings", () => {
    const suspended = 'The AudioContext is "suspended". Invoke Tone.start()';
    const blocked = "Blocked by the sandbox (connect-src): x.";
    expect(
      errorLines([
        { level: "warn", text: suspended },
        { level: "warn", text: blocked },
        { level: "error", text: "Error: a warning about x" },
        { level: "other", text: "note" },
      ]),
    ).toEqual([blocked, "Error: a warning about x"]);
  });

  it("tell sounds with a planned time from sounds played on the spot", () => {
    expect(
      soundsPlanned([{ planned: true }, { planned: false }, { planned: true }]),
    ).toEqual({ sounds: 3, ahead: 2 });
  });
});

describe("the score", () => {
  it("prices a warm build as if nothing had been cached", () => {
    const warm = {
      ...built("x", "a"),
      attempts: [attempt(0.2, {}, { cacheReadTokens: 40_000 })],
    };
    // 40k tokens at $2.50 instead of $0.10 a million.
    expect(coldCost(warm, rates)).toBeCloseTo(0.2 + 0.096);
    expect(coldCost(built("x", "a"), rates)).toBeCloseTo(0.3);
  });

  it("leaves out a build the spending cap cut short", () => {
    const cut = {
      ...built("x", "a"),
      ok: false,
      error: "Stopped before a call that could cost up to $1.00: …",
    };
    expect(scoreRun([cut, built("y", "a")], [], [], rates)).toHaveLength(1);
    expect(
      scoreRun([{ ...cut, error: "No tool" }], [], [], rates)[0]!.pass,
    ).toBe(false);
  });

  it("works out cheap-first from results already paid for", () => {
    const scored = scoreRun(
      [
        built("one", "live-auto"),
        built("two", "live-auto"),
        built("one", "haiku", GOOD, 0.02, 40),
        built("two", "haiku", "<script>(</script>", 0.02, 40),
      ],
      [],
      [],
      rates,
    );
    const both = cascade(scored, "haiku", "live-auto")!;
    expect(both.passed).toBe(2);
    expect(both.costPerTool).toBeCloseTo((0.02 + 0.32) / 2);
    expect(both.medianSeconds).toBe((40 + 120) / 2);
    expect(armScores(scored).find((a) => a.arm === "haiku")).toMatchObject({
      passed: 1,
      coldPerPass: 0.04,
    });
    expect(median([])).toBeNull();
  });

  it("passes on, rejects or leaves open by the written rule", () => {
    const score = (passed: number, coldPerTool: number) => ({
      arm: "x",
      tools: 13,
      passed,
      corrected: 0,
      costPerTool: coldPerTool,
      coldPerTool,
      coldPerPass: null,
      medianSeconds: 80,
      medianFirstSeconds: null,
    });
    const base = score(12, 0.34);
    const tally = (better: number, worse: number) => ({
      arm: "x",
      better,
      worse,
      same: 0,
    });
    const say = (...args: [number, number, ReturnType<typeof tally>?]) =>
      verdict(score(args[0], args[1]), base, args[2]).verdict;
    expect(say(12, 0.27, tally(4, 5))).toBe("try-live");
    expect(say(12, 0.27, tally(2, 5))).toBe("reject");
    expect(say(10, 0.02, tally(5, 0))).toBe("reject");
    expect(say(11, 0.02, tally(5, 5))).toBe("undecided");
    expect(say(12, 0.27)).toBe("undecided");
    expect(say(12, 0.33, tally(1, 1))).toBe("undecided");
  });
});

// ---------------------------------------------------------------- judge

const pair = (a: string, b: string): JudgePair => ({
  id: "p",
  request: "A click",
  checks: ["Clicks"],
  a: tool(a),
  b: tool(b),
});
const judgeSaying = (say: (prompt: string) => string): ChatModel => ({
  complete: (r) =>
    Promise.resolve({
      text: say(String(r.messages[0]!.content)),
      finishReason: "stop",
    }),
});
/** Prefers whichever tool holds BEST. */
const fair = judgeSaying((p) => {
  const first = p.split("<first_tool>")[1]!.split("</first_tool>")[0]!;
  const second = p.split("<second_tool>")[1]!.split("</second_tool>")[0]!;
  const [x, y] = [first.includes("BEST"), second.includes("BEST")];
  return `{"better": "${x === y ? "same" : x ? "first" : "second"}", "why": "it works"}`;
});

const ratedRun = (): PromptBenchRun => {
  const ids = Array.from({ length: 12 }, (_, i) => `n-${i}`);
  return {
    id: "run",
    suite: "prompt",
    commit: "x",
    startedAt: "",
    dry: false,
    capUsd: null,
    settings: { model: "m", effort: "medium", maxAttempts: 2 },
    arms: ["old", "new"].map((variant) => ({
      variant,
      sha256: "",
      chars: 0,
      examples: [],
    })),
    fixtures: ids,
    fixtureInfo: ids.map((id) => ({
      id,
      mode: "create",
      family: "basic",
      prompt: `Request ${id}`,
      checks: ["Works"],
    })),
    results: ids.flatMap((id) => [
      built(id, "old", GOOD),
      built(id, "new", `${GOOD}<!-- BEST -->`),
    ]),
    ratings: Object.fromEntries(
      ids.map((id) => [`${id}__1`, { winner: "new", at: 1 }]),
    ),
  };
};

describe("the judge", () => {
  it("is blind, and sees each tool first once", async () => {
    const text = judgePrompt(pair("AAA", "BBB"), true);
    expect(text.indexOf("BBB")).toBeLessThan(text.indexOf("AAA"));
    expect(text).not.toMatch(/sonnet|opus|haiku|live-auto/i);
    expect(await judgePair(pair("x", "BEST"), fair, "j")).toMatchObject({
      winner: "b",
      split: false,
    });
  });

  it("counts an answer that follows the order as the same, not a win", async () => {
    const lazy = judgeSaying(() => '{"better": "first", "why": ""}');
    expect(await judgePair(pair("x", "y"), lazy, "j")).toMatchObject({
      winner: "same",
      split: true,
    });
    const broken = judgeSaying(() => "I like both");
    expect(await judgePair(pair("x", "y"), broken, "j")).toMatchObject({
      unread: true,
    });
    expect(parseVerdict('Sure: {"better": "third"}')).toBeNull();
  });

  it("is trusted only when it finds planted bugs, sees twins as equal and agrees with Bryan", async () => {
    const pairs = calibrationPairs([ratedRun()]);
    const kinds = (kind: string) => pairs.filter((p) => p.kind === kind);
    expect(kinds("bryan")).toHaveLength(12);
    expect(kinds("planted")).toHaveLength(12);
    expect(new Set(kinds("planted").map((p) => p.expected)).size).toBe(2);
    for (const p of kinds("planted")) expect(p.a.html).not.toBe(p.b.html);
    const right = pairs.map((p) => ({
      id: p.id,
      winner: p.expected,
      split: false,
      unread: false,
      why: [],
    }));
    expect(calibrate(pairs, right)).toMatchObject({ trusted: true, why: "" });
    // The stand-in only looks for a word, so it can't see a planted bug.
    const judged = [];
    for (const p of pairs) judged.push(await judgePair(p, fair, "j"));
    const c = calibrate(pairs, judged);
    expect(c.bryan).toMatchObject({ agree: 12, of: 12 });
    expect(c.trusted).toBe(false);
    expect(c.why).toContain("planted bugs");
    expect(calibrate([], []).trusted).toBe(false);
  });
});

describe("close calls", () => {
  const run = ratedRun();
  run.arms[0]!.variant = "live-auto";
  for (const r of run.results) if (r.arm === "old") r.arm = "live-auto";
  delete run.ratings;
  const scored = scoreRun(run.results, [], [], rates);
  const pairs = pairsAgainst(run, "live-auto", scored);
  const split = pairs.map((p) => ({
    id: p.id,
    winner: "same" as const,
    split: true,
    unread: false,
    why: [],
  }));

  it("go to the comparison page, few and blind, and come back to the right pair", () => {
    const close = closeCallRun(run, pairs, split, ["new"])!;
    expect(close.fixtures).toHaveLength(MAX_CLOSE_CALLS);
    const cards = pairsOf(close, true);
    expect(cards).toHaveLength(MAX_CLOSE_CALLS);
    expect(cards.every((c) => c.results.every((r) => r?.tool))).toBe(true);
    expect(JSON.stringify(close.fixtureInfo)).not.toContain('"new"');
    close.ratings = {
      "close-call-1__1": { winner: close.arms[1]!.variant, at: 1 },
      "close-call-2__1": { winner: "same", at: 1 },
    };
    const answers = closeCallAnswers(close);
    expect(answers).toEqual({ [pairs[0]!.id]: "b", [pairs[1]!.id]: "same" });
    expect(tallies(scored, "live-auto", split, answers)).toEqual([
      { arm: "new", better: 1, worse: 0, same: 11 },
    ]);
  });

  it("are not made when nothing is open", () => {
    expect(closeCallRun(run, pairs, split, [])).toBeNull();
    expect(
      closeCallRun(
        run,
        pairs,
        split.map((s) => ({ ...s, split: false })),
        ["new"],
      ),
    ).toBeNull();
  });

  it("skip a pair the checks already settled", () => {
    const broken = structuredClone(run);
    broken.results.find((r) => r.arm === "new")!.tool!.html =
      "<script>(</script>";
    const s = scoreRun(broken.results, [], [], rates);
    expect(pairsAgainst(broken, "live-auto", s)).toHaveLength(11);
    expect(tallies(s, "live-auto", [])[0]).toMatchObject({ worse: 1 });
  });
});

describe("the one-step run", () => {
  it("caps every paid step, and never pays in a dry one", () => {
    for (const size of ["small", "full"] as const) {
      const paid = stepsFor(size, "paid", "r").map((s) => s.command);
      const calls = (c: string[]) =>
        c.includes("savings") || c.includes("judge");
      expect(paid.filter(calls).every((c) => c.includes("--cap-usd"))).toBe(
        true,
      );
      for (const { command } of stepsFor(size, "dry", "r")) {
        expect(command).not.toContain("--cap-usd");
        if (calls(command)) expect(command).toContain("--dry");
      }
      for (const arm of SIZES[size].arms.split(","))
        expect(armByLabel(arm), arm).toBeDefined();
      for (const id of SIZES[size].fixtures)
        expect(
          NOVEL.some((f) => f.id === id),
          id,
        ).toBe(true);
    }
    expect(stepsFor("full", "paid", "r")[0]!.command).toContain("--must-pass");
  });
});
