// Scores a saved savings run without a person or a model (docs/proposals/ai-and-money/ai-call-savings.md): automatic
// pass/fail checks on every tool, cost and time per arm, a "cheap model first" what-if from the same
// results, and a verdict per arm against today's settings. Pure functions; scripts/bench/benchmark.ts prints them.
import { Script } from "node:vm";
import { codeOnly, unknownSdkNames } from "@practice-lab/generator";
import type { PromptBenchResult } from "../../apps/web/src/admin/models/prompt-bench";
import type { BenchFixture } from "./bench-fixtures";
import type { CallTiming } from "./bench-arms";
import { ratesFor, type Rates } from "./bench-plan";

export interface SavingsResult extends PromptBenchResult {
  timings?: CallTiming[];
}

/** What the browser check wrote for one tool (tests/acceptance/first-run.spec.ts). */
export interface FirstRun {
  fixtureId: string;
  arm: string;
  rep: number;
  loaded: boolean;
  started: boolean | null;
  errors: number;
  firstError?: string;
  /** Later fields: absent from the December files. */
  fitsPhone?: boolean | null;
  scheduled?: { sounds: number; ahead: number } | null;
  /** The audio clock moved after Start: its sounds could be heard. Null when nothing was played. */
  audioRan?: boolean | null;
  stopped?: boolean | null;
}

export type Gate = { id: string; pass: boolean | null; note: string };

function scriptProblem(html: string): string | null {
  for (const [, attributes, body] of html.matchAll(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
  )) {
    if (/type\s*=\s*["'](?!module|text\/javascript)/i.test(attributes!))
      continue;
    try {
      // Modules and top-level await parse as an async function body; nothing is run.
      new Script(`(async () => {${body}\n})`);
    } catch (error) {
      if (/import|export/.test((error as Error).message)) continue;
      return (error as Error).message;
    }
  }
  return null;
}

/** The call whose "(" is at `open`, up to its own ")". */
function callAt(code: string, open: number): string {
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    if (code[i] === "(") depth++;
    else if (code[i] === ")" && --depth === 0) return code.slice(open, i + 1);
  }
  return code.slice(open);
}

/** Sound started from a browser timer drifts; the clock and scheduled times don't. */
function timerSound(html: string): boolean {
  const code = codeOnly(html);
  // Only inside the timer's own call: a sound on the next line is not the timer's.
  return [...code.matchAll(/\bset(?:Interval|Timeout)\s*\(/g)].some((timer) =>
    /^\(\s*(?:async\s*)?(?:\(\s*\)|function\s*\(\s*\))\s*(?:=>)?\s*\{?[^{}]{0,200}lab\.sound\.(?:click|drum)\s*\(/.test(
      callAt(code, timer.index + timer[0].length - 1),
    ),
  );
}

/**
 * The console lines that count as errors, as in the Workshop (useToolRun.ts): errors, and what the sandbox
 * blocked. A plain warning doesn't count: a sound played by the first press always logs Tone's
 * 'The AudioContext is "suspended"', because the audio is still starting.
 */
export function errorLines(lines: readonly { level: string; text: string }[]) {
  return lines
    .filter(
      ({ level, text }) =>
        level === "error" ||
        (level === "warn" && text.startsWith("Blocked by the sandbox")),
    )
    .map(({ text }) => text);
}

/** How many of a tool's sounds were given a time of their own, as lab.clock's callbacks do, not just "now". */
export function soundsPlanned(sounds: readonly { planned?: boolean }[]) {
  return {
    sounds: sounds.length,
    ahead: sounds.filter((s) => s.planned).length,
  };
}

/** Fewer sounds than this (a single cue on Start) say nothing about timing. */
const ENOUGH_SOUNDS = 4;
/** Share of a tool's sounds that must have a planned time to count as on the clock. */
const AHEAD = 0.8;

export function gatesFor(
  result: SavingsResult,
  first: FirstRun | undefined,
  fixture: Pick<BenchFixture, "capabilities"> | undefined,
): Gate[] {
  const html = result.tool?.html;
  if (!result.ok || !html)
    return [{ id: "built", pass: false, note: result.error ?? "No tool." }];
  const syntax = scriptProblem(html);
  const names = unknownSdkNames(html);
  const clocked = fixture?.capabilities.includes("lab.clock") ?? false;
  const gates: Gate[] = [
    { id: "built", pass: true, note: "" },
    { id: "script", pass: !syntax, note: syntax ?? "" },
    {
      id: "sdk-names",
      pass: !names.length,
      note: names.map((n) => n.name).join(", "),
    },
    {
      id: "timer-sound",
      pass: !timerSound(html),
      note: "Clicks or drums played from a browser timer",
    },
  ];
  gates.push(
    { id: "loads", pass: first ? first.loaded : null, note: "" },
    {
      id: "no-errors",
      pass: first?.loaded ? first.errors === 0 : null,
      note: first?.firstError ?? "",
    },
    // A worksheet or video tool has no clock to start, so not starting isn't a fault there.
    {
      id: "starts",
      pass: first?.loaded && clocked ? first.started === true : null,
      note: "",
    },
    { id: "audio-runs", pass: first?.audioRan ?? null, note: "" },
    { id: "stops", pass: first?.stopped ?? null, note: "" },
    { id: "fits-phone", pass: first?.fitsPhone ?? null, note: "" },
    {
      id: "on-clock",
      pass:
        first?.scheduled && first.scheduled.sounds >= ENOUGH_SOUNDS
          ? first.scheduled.ahead / first.scheduled.sounds >= AHEAD
          : null,
      note: first?.scheduled
        ? `${first.scheduled.ahead} of ${first.scheduled.sounds} sounds had a planned time`
        : "",
    },
  );
  return gates;
}

export interface Scored {
  fixtureId: string;
  arm: string;
  rep: number;
  pass: boolean;
  /** The browser check ran, so "pass" means more than "it reads well". */
  browser: boolean;
  fails: string[];
  cost: number;
  coldCost: number;
  seconds: number;
  /** Until the plan and title show, and until the tool's own first text. */
  firstSeconds: number | null;
  correction: boolean;
}

const total = <T>(list: readonly T[], pick: (item: T) => number) =>
  list.reduce((n, item) => n + pick(item), 0);

/** The result's cost had its first writing call found nothing cached (as builds hours apart do). */
export function coldCost(result: SavingsResult, rates: (m: string) => Rates) {
  const measured = total(result.attempts, (a) => a.usage.cost ?? 0);
  const first = result.attempts.find(
    (a) => a.role === "first" || a.role === "repair",
  );
  if (!first?.usage.cacheReadTokens) return measured;
  const r = ratesFor(
    rates(first.configuredModel),
    first.usage.promptTokens ?? 0,
  );
  return (
    measured +
    (first.usage.cacheReadTokens * (r.cacheWrite5m - r.cacheRead)) / 1e6
  );
}

const keyOf = (r: { fixtureId: string; arm: string; rep: number }) =>
  `${r.fixtureId}__${r.arm}__${r.rep}`;

export function scoreRun(
  results: readonly SavingsResult[],
  firstRuns: readonly FirstRun[],
  fixtures: readonly BenchFixture[],
  rates: (model: string) => Rates,
): Scored[] {
  const seen = new Map(firstRuns.map((f) => [keyOf(f), f]));
  const byId = new Map(fixtures.map((f) => [f.id, f]));
  // A build the spending cap cut short says nothing about its arm.
  const finished = results.filter(
    (r) => r.ok || !r.error?.startsWith("Stopped before a call"),
  );
  return finished.map((r) => {
    const first = seen.get(keyOf(r));
    const fails = gatesFor(r, first, byId.get(r.fixtureId))
      .filter((g) => g.pass === false)
      .map((g) => g.id);
    const brief = r.timings?.find((t) => t.brief);
    const write = r.timings?.find((t) => !t.brief);
    return {
      fixtureId: r.fixtureId,
      arm: r.arm,
      rep: r.rep,
      pass: !fails.length,
      browser: !!first,
      fails,
      cost: total(r.attempts, (a) => a.usage.cost ?? 0),
      coldCost: coldCost(r, rates),
      seconds: r.seconds,
      firstSeconds:
        write?.firstTextMs != null
          ? ((brief?.totalMs ?? 0) + write.firstTextMs) / 1000
          : null,
      correction: r.attempts.some((a) => a.role === "correction"),
    };
  });
}

export interface ArmScore {
  arm: string;
  tools: number;
  passed: number;
  corrected: number;
  costPerTool: number;
  coldPerTool: number;
  /** All spend over tools that passed, so a cheap model that fails often isn't called cheap. */
  coldPerPass: number | null;
  medianSeconds: number;
  medianFirstSeconds: number | null;
}

export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export function armScores(scored: readonly Scored[]): ArmScore[] {
  return [...new Set(scored.map((s) => s.arm))].map((arm) => {
    const mine = scored.filter((s) => s.arm === arm);
    const passed = mine.filter((s) => s.pass).length;
    const cold = total(mine, (s) => s.coldCost);
    return {
      arm,
      tools: mine.length,
      passed,
      corrected: mine.filter((s) => s.correction).length,
      costPerTool: total(mine, (s) => s.cost) / mine.length,
      coldPerTool: cold / mine.length,
      coldPerPass: passed ? cold / passed : null,
      medianSeconds: median(mine.map((s) => s.seconds))!,
      medianFirstSeconds: median(
        mine.flatMap((s) => (s.firstSeconds === null ? [] : [s.firstSeconds])),
      ),
    };
  });
}

/** "Cheap model first, today's when the checks fail", worked out from results already paid for. */
export function cascade(
  scored: readonly Scored[],
  first: string,
  then: string,
): ArmScore | null {
  const strong = new Map(
    scored
      .filter((s) => s.arm === then)
      .map((s) => [`${s.fixtureId}__${s.rep}`, s]),
  );
  const rows = scored
    .filter((s) => s.arm === first)
    .flatMap((s) => {
      const backup = strong.get(`${s.fixtureId}__${s.rep}`);
      if (!backup) return [];
      return [
        s.pass
          ? { ...s }
          : {
              ...backup,
              cost: s.cost + backup.cost,
              coldCost: s.coldCost + backup.coldCost,
              seconds: s.seconds + backup.seconds,
              firstSeconds: s.firstSeconds,
            },
      ].map((row) => ({ ...row, arm: `${first} then ${then}` }));
    });
  return armScores(rows)[0] ?? null;
}

export interface JudgeTally {
  arm: string;
  better: number;
  worse: number;
  same: number;
}

export type Verdict = "try-live" | "reject" | "undecided";

/**
 * One arm against today's. Rejected when it fails two more tools than today's does, or loses the blind
 * comparison by three or more. Worth trying live only when it is cheaper or faster by a tenth, fails no more
 * tools, was compared, and doesn't trail by more than one. Everything between is undecided. Thirteen pairs
 * only show large differences, so a pass earns a live trial, not a switch.
 */
export function verdict(
  arm: ArmScore,
  base: ArmScore,
  tally?: JudgeTally,
): { verdict: Verdict; why: string } {
  const failed = arm.tools - arm.passed;
  const baseFailed = base.tools - base.passed;
  // A dry run costs nothing, so there is nothing to save.
  const saves = base.coldPerTool ? 1 - arm.coldPerTool / base.coldPerTool : 0;
  const faster = 1 - arm.medianSeconds / base.medianSeconds;
  const gain = `${Math.round(saves * 100)}% cheaper, ${Math.round(faster * 100)}% faster`;
  if (failed >= baseFailed + 2)
    return {
      verdict: "reject",
      why: `${failed} tools failed the checks, ${baseFailed} today (${gain})`,
    };
  const net = tally ? tally.better - tally.worse : null;
  if (net !== null && net <= -3)
    return {
      verdict: "reject",
      why: `worse in ${tally!.worse} pairs, better in ${tally!.better} (${gain})`,
    };
  if (saves < 0.1 && faster < 0.1)
    return { verdict: "undecided", why: `no real gain (${gain})` };
  if (net === null)
    return { verdict: "undecided", why: `not compared (${gain})` };
  if (failed <= baseFailed && net >= -1)
    return { verdict: "try-live", why: gain };
  return { verdict: "undecided", why: `quality too close to call (${gain})` };
}
