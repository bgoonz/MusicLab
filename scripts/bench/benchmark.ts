// Builder benchmarks. Two suites:
//
// Prompt comparison (default; Investigation 07, docs/proposals/reduce-ai-token-spend.md): the same
// fixtures (create, refine, repair) through each prompt arm at one fixed model and effort.
//   npm run bench -- --dry                    no API calls: the report (arm sizes, selection coverage,
//                                             call matrix, cost ceiling), then every fixture × arm
//                                             through a fake model to check the plumbing
//   npm run bench -- --model anthropic/claude-sonnet-5.5 --cap-usd 15
//                                             the paid pilot (12 fixtures × 2 arms). Spends OpenRouter
//                                             credit: only with Bryan's OK for that cap. Stops before
//                                             any call whose worst case would pass the cap.
//   options: --model provider/id (default Opus 5.5)  --effort low|medium|high
//            --arms curated-v1-picked,lean-v1 (default; a variant, optionally +brief or +edits:
//                   lean-v1,lean-v1+brief for step 3, lean-v1,lean-v1+edits for step 4)
//            --fixtures id,id | --set novel|changes|novel+changes | --all-fixtures  --reps 1  --parallel 1
//   The 11 December runs (docs/plans/ai-and-money/ai-build-cost-and-speed.md), Sonnet 5.5 only, under $20 in all:
//     step 2: --model anthropic/claude-sonnet-5.5 --set novel+changes --arms curated-v1-picked,lean-v1
//     step 3: --model anthropic/claude-sonnet-5.5 --set novel --arms lean-v1,lean-v1+brief
//     step 4: --model anthropic/claude-sonnet-5.5 --set changes --arms lean-v1,lean-v1+edits
//   npm run bench -- --key-check [--cap-usd 19]   which key a paid run would use and whether it has
//                                             room (asks OpenRouter for its limit and usage; spends nothing)
//   Then the first-run check on a run's tools (tests/acceptance/first-run.spec.ts):
//     FIRST_RUN_BENCH=bench/results/prompt/<run>.json scripts/heavy.sh npx playwright test \
//       -c playwright.acceptance.config.ts first-run --workers=2
//   The model's prices and context length come from OpenRouter's public model list (no key, no spend);
//   a paid run refuses a model whose context can't hold every arm. Results show in Admin → System →
//   Prompt comparison (on the dev server straight away; import the file on the live site).
//
// Model comparison (the older suite, shown at /dev/models):
//   npm run bench -- --suite models [--only opus-medium,kimi-k3] [--prompts 1,3] [--prompt "…"] [--dry]
//
// Savings comparison (docs/proposals/ai-and-money/ai-call-savings.md): today's live settings beside cheaper or faster ones.
//   npm run bench -- --suite savings --plan          the arms, what a build costs in each, the run's price
//   npm run bench -- --suite savings --dry           the whole run through a fake model
//   npm run bench -- --suite savings --cap-usd 25    the paid run: only with Bryan's OK for that cap
//   options: --arms a,b  --fixtures id,id (default: the 13 "novel" requests)
//   All of it in one step, stopping if a step fails: scripts/bench/bench-savings-run.ts (--size small|full [--paid])
//   npm run bench -- --suite score --run <id> [--results <dir>]
//                                             checks, cost and time per arm (free; judge verdicts join in)
//   npm run bench -- --suite judge --calibrate [--dry | --cap-usd 5]   can the model judge be trusted?
//   npm run bench -- --suite judge --run <id>  [--dry | --cap-usd 6]   blind pairs, and the close calls
//   options for score and judge: --baseline live-free (default live-auto); judge also --arms a,b
//
// Results go to bench/results/ (models) and bench/results/prompt/ (prompts), written after each
// generation so a stopped run keeps what it has. Fixtures are synthetic; nothing personal is sent.
import { execSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  changedLines,
  createOpenRouterModel,
  generateTool,
  PROMPT_VARIANTS,
  type AttemptRecord,
  type ChatModel,
  type GenerateResult,
} from "@practice-lab/generator";
import type { GenerateUsage } from "@practice-lab/protocol";
import {
  BENCH_PROMPTS,
  BENCH_SETUPS,
  runId,
  type BenchRun,
} from "../../apps/web/src/admin/models/bench-config";
import { ENV_FILE, loadSources } from "../../apps/server/src/sources";
import type {
  PromptBenchFixture,
  PromptBenchRun as SharedPromptRun,
} from "../../apps/web/src/admin/models/prompt-bench";
import {
  BENCH_FIXTURES,
  CHANGES,
  NOVEL,
  PILOT,
  type BenchFixture,
} from "./bench-fixtures";
import {
  armSizes,
  armsThatDontFit,
  capChat,
  CapReached,
  costPlan,
  coverageRows,
  coverageSummary,
  fixtureBases,
  fixtureRequest,
  keyInfoFrom,
  knownPrice,
  paidKeyProblem,
  parseArm,
  PILOT_SETTINGS,
  ratesFor,
  readModelPrice,
  unknownCapabilities,
  type ArmSize,
  type BenchArm,
  type CostPlan,
  type ModelPrice,
  type PilotSettings,
} from "./bench-plan";
import {
  armByLabel,
  armChat,
  armSources,
  GUARD_CHARS_PER_TOKEN,
  GUARD_MAX_TOKENS,
  planArms,
  SAVINGS_ARMS,
  type CallTiming,
  type SavingsArm,
} from "./bench-arms";
import {
  armScores,
  cascade,
  scoreRun,
  verdict,
  type ArmScore,
  type FirstRun,
  type SavingsResult,
  type Scored,
} from "./bench-score";
import {
  calibrate,
  calibrationPairs,
  closeCallAnswers,
  closeCallRun,
  JUDGE_MAX_TOKENS,
  judgePair,
  pairsAgainst,
  tallies,
  type Calibration,
  type CloseCallRun,
  type Judged,
  type JudgePair,
} from "./bench-judge";

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);
const RESULTS = join(import.meta.dirname, "../..", "bench", "results");

/** For --dry: a valid little tool, no network, with usage shaped like OpenRouter's (fabricated). */
function fakeChat(delayMs: number): ChatModel {
  return {
    async complete(request) {
      if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
      const text = `A test tool.\n\`\`\`html\n<script type="application/lab-manifest">${JSON.stringify({ id: "x", version: 1, sdkVersion: "0", title: `Dry run (${request.model})`, description: "A placeholder from a dry run.", category: "Rhythm", instructions: "Nothing to do; this checks the benchmark plumbing." })}</script>\n<p style="padding:24px">Dry run for ${request.model} at ${request.effort} effort.</p>\n<script>lab.clock.bpm = 90;</script>\n\`\`\``;
      const usage: GenerateUsage = {
        model: request.model,
        promptTokens: 1000,
        completionTokens: 200,
        cachedTokens: 0,
        cost: 0,
      };
      return {
        text,
        finishReason: "stop",
        usage,
        detail: {
          resolvedModel: request.model,
          provider: "dry-run",
          generationId: null,
          promptTokens: 1000,
          completionTokens: 200,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          reasoningTokens: 0,
          cost: 0,
        },
      };
    },
  };
}

/**
 * The OpenRouter key. The prompt suite uses the paid key (`OPENROUTER_PAID_KEY`, the Worker's paid-AI
 * key) when it's set; the local `OPENROUTER_API_KEY` is usually the free key, which the paid-key check
 * refuses anyway. Never printed.
 */
function apiKey(dry: boolean, preferPaid = false) {
  if (dry) return undefined;
  try {
    process.loadEnvFile(ENV_FILE);
  } catch {
    // no .env: the key may be in the environment
  }
  const key = // An empty OPENROUTER_PAID_KEY= counts as unset.
    (
      (preferPaid ? process.env.OPENROUTER_PAID_KEY?.trim() : undefined) ||
      process.env.OPENROUTER_API_KEY
    )?.trim();
  if (!key)
    throw new Error(
      `Set ${preferPaid ? "OPENROUTER_PAID_KEY (or OPENROUTER_API_KEY)" : "OPENROUTER_API_KEY"} in .env (or the environment), or use --dry.`,
    );
  return key;
}

function commit() {
  try {
    const head = execSync("git rev-parse --short HEAD").toString().trim();
    const dirty = execSync("git status --porcelain").toString().trim();
    return dirty ? `${head}+uncommitted` : head;
  } catch {
    return "unknown";
  }
}

// ---------------------------------------------------------------- prompt suite

export interface PromptBenchResult {
  fixtureId: string;
  /** The arm's label: a prompt variant, with "+brief" or "+edits" when those were on. */
  arm: string;
  rep: number;
  ok: boolean;
  error?: string;
  seconds: number;
  attempts: AttemptRecord[];
  prompt?: GenerateResult["prompt"];
  usage?: GenerateUsage;
  summary?: string;
  tool?: GenerateResult["tool"];
  /** A change or fix: lines that differ from the tool it started from (how much moved). */
  changedLines?: number;
}

export interface PromptBenchRun extends Omit<
  SharedPromptRun,
  "settings" | "arms" | "results" | "price"
> {
  settings: PilotSettings;
  arms: ArmSize[];
  price: ModelPrice;
  plan: Omit<CostPlan, "rows">;
  results: PromptBenchResult[];
  /** The key's usage after the run minus before, from OpenRouter. */
  keySpendUsd?: number;
}

/** The key's limit and usage from OpenRouter (no spend). The key itself is never printed. */
async function keyInfo(key: string) {
  const response = await fetch("https://openrouter.ai/api/v1/key", {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!response.ok)
    throw new Error(
      `OpenRouter wouldn't describe the key (${response.status}).`,
    );
  return keyInfoFrom(await response.json());
}

/** What the admin page shows about a fixture (synthetic text only). */
function fixtureInfo(f: BenchFixture): PromptBenchFixture {
  return {
    id: f.id,
    mode: f.mode,
    family: f.family,
    prompt: f.prompt,
    ...(f.base ? { base: f.base } : {}),
    ...(f.errors ? { errors: f.errors } : {}),
    checks: f.checks,
  };
}

/** The model's live price, or (dry runs only) the table copy when OpenRouter can't be reached. */
async function modelPrice(model: string, dry: boolean): Promise<ModelPrice> {
  try {
    return await readModelPrice(model);
  } catch (error) {
    const known = knownPrice(model);
    if (dry && known) {
      console.log(
        `(Couldn't read OpenRouter's prices: ${(error as Error).message} Using the copy from ${known.checkedAt}.)`,
      );
      return known;
    }
    throw new Error(
      `Couldn't read ${model}'s price from OpenRouter, so the cap can't be checked: ${(error as Error).message}`,
    );
  }
}

const usd = (n: number) => `$${n.toFixed(2)}`;
const k = (n: number) => `${(n / 1000).toFixed(0)}k`;

function printReport(
  arms: ArmSize[],
  plan: CostPlan,
  coverage: ReturnType<typeof coverageSummary>,
  coverageMisses: { fixture: string; arm: string; missing: string[] }[],
  fixtures: readonly BenchFixture[],
  settings: PilotSettings,
  price: ModelPrice,
) {
  const control = arms.find((a) => a.variant === "full");
  console.log(`\nPrompt arms (commit ${commit()})`);
  for (const a of arms)
    console.log(
      `  ${a.variant.padEnd(11)} ${a.examples.length
        .toString()
        .padStart(
          2,
        )} examples  ${a.chars.toLocaleString("en-US").padStart(9)} UTF-16 units  ${a.bytes.toLocaleString("en-US").padStart(9)} bytes  ~${k(a.typicalTokens)}–${k(a.worstTokens)} tokens${control && a !== control ? `  ${((1 - a.chars / control.chars) * 100).toFixed(1)}% smaller` : ""}  sha256 ${a.sha256.slice(0, 12)}`,
    );

  console.log(
    `\nSelection coverage (capabilities each fixture needs that the arm's examples, or its base tool, show)`,
  );
  for (const c of coverage)
    console.log(
      `  ${c.arm.padEnd(11)} recall ${(c.recall * 100).toFixed(1)}%  fully covered ${c.fullyCovered}/${c.fixtures}${c.missing.length ? `  missing: ${c.missing.join(", ")}` : ""}`,
    );
  for (const m of coverageMisses)
    console.log(`    ${m.arm}: ${m.fixture} lacks ${m.missing.join(", ")}`);

  const modes = (mode: string) =>
    fixtures.filter((f) => f.mode === mode).length;
  console.log(
    `\nCall matrix: ${fixtures.length} fixtures (${modes("create")} create, ${modes("refine")} refine, ${modes("repair")} repair) × ${arms.length} arms × ${settings.repetitions} rep = ${plan.evaluations} evaluations`,
  );
  console.log(
    `  ${settings.model} at ${settings.effort} effort, Auto off, no fallback model; up to ${settings.maxAttempts} attempts × ${1 + settings.transientRetries} tries per evaluation, output ≤ ${settings.maxTokens.toLocaleString("en-US")} tokens per call`,
  );
  console.log(
    `  expected about ${Math.round(plan.evaluations * (1 + settings.typicalCorrectionRate))} calls; at most ${plan.maxCalls}`,
  );
  const rateLine = (r: ReturnType<typeof ratesFor>) =>
    `${r.input}/${r.output} $ per M in/out, ${r.cacheRead} read, ${r.cacheWrite1h} 1-hour write`;
  console.log(
    `\n${price.model}: context ${price.contextLength.toLocaleString("en-US")} tokens; prices from ${price.source === "openrouter" ? "OpenRouter's model list" : "the table copy"} (${price.checkedAt.slice(0, 10)})`,
  );
  console.log(`  ${rateLine(price.rates)}`);
  for (const t of price.rates.tiers ?? [])
    console.log(
      `  from ${t.minPromptTokens.toLocaleString("en-US")} prompt tokens: ${rateLine(t.rates)} (both arms' prompts are this long)`,
    );
  console.log(
    `  estimate ${usd(plan.typicalUsd)}  (one cache write per arm, then reads; ~${k(settings.typicalOutputTokens)} output tokens; ${settings.typicalCorrectionRate * 100}% need a correction)`,
  );
  console.log(
    `  worst-case ceiling ${usd(plan.worstUsd)}  (every call a cold 1-hour write at ${settings.worstCharsPerToken} chars/token, full output ceiling, every retry used)`,
  );
  for (const a of arms) {
    const rows = plan.rows.filter((r) => r.arm === a.variant);
    console.log(
      `    ${a.variant.padEnd(11)} estimate ${usd(rows.reduce((n, r) => n + r.typicalUsd, 0))} + write, ceiling ${usd(rows.reduce((n, r) => n + r.worstUsd, 0))}`,
    );
  }
  console.log(
    "  A paid run needs --cap-usd; it stops before any call whose worst case would pass the cap.",
  );
}

async function promptSuite(dry: boolean) {
  const capArg = argument("cap-usd");
  const capUsd = capArg === undefined ? null : Number(capArg);
  if (!dry && (capUsd === null || !(capUsd > 0)))
    throw new Error(
      "A paid prompt run needs --cap-usd <dollars> (approved by Bryan). Use --dry to plan.",
    );
  // Only after the cap check, so a run without an approved cap never reads the key.
  const key = apiKey(dry, true);
  // The paid key only (one total limit), never the free key (resets monthly).
  const keyBefore = key ? await keyInfo(key) : null;
  if (keyBefore) {
    const problem = paidKeyProblem(keyBefore, capUsd!);
    if (problem) throw new Error(`Not running: ${problem}.`);
    console.log(
      `Key: limit $${keyBefore.limit} (no reset), $${keyBefore.usage.toFixed(2)} used, $${keyBefore.limitRemaining?.toFixed(2) ?? "?"} left.`,
    );
  }
  // Arms: a prompt variant, optionally with +brief (step 3) or +edits (step 4).
  const labels = argument("arms")?.split(",") ?? [
    "curated-v1-picked",
    "lean-v1",
  ];
  const arms: BenchArm[] = labels.map((label) => {
    const arm = parseArm(label);
    if (!arm)
      throw new Error(
        `Unknown arm ${label}. Arms: ${PROMPT_VARIANTS.join(", ")}, each optionally +brief or +edits.`,
      );
    return arm;
  });
  const ids = argument("fixtures")
    ?.split(",")
    .map((s) => s.trim());
  // --set novel | changes | novel+changes: the 11 December runs (bench-fixtures.ts).
  const sets = argument("set")?.split("+") ?? [];
  const fromSets = [
    ...(sets.includes("novel") ? NOVEL : []),
    ...(sets.includes("changes") ? CHANGES : []),
  ];
  const fixtures = ids
    ? BENCH_FIXTURES.filter((f) => ids.includes(f.id))
    : sets.length
      ? fromSets
      : flag("all-fixtures")
        ? BENCH_FIXTURES
        : PILOT;
  if (!fixtures.length)
    throw new Error(
      `No fixtures. Ids: ${BENCH_FIXTURES.map((f) => f.id).join(", ")}`,
    );
  const effort = argument("effort") ?? PILOT_SETTINGS.effort;
  if (!["low", "medium", "high"].includes(effort))
    throw new Error(`Unknown effort ${effort}: low, medium or high.`);
  // One model and effort for every arm, so the prompt is the only difference.
  const settings: PilotSettings = {
    ...PILOT_SETTINGS,
    model: argument("model")?.trim() || PILOT_SETTINGS.model,
    effort: effort as PilotSettings["effort"],
    repetitions: Number(argument("reps") ?? PILOT_SETTINGS.repetitions),
  };
  const price = await modelPrice(settings.model, dry);

  const sources = await loadSources();
  const unknown = unknownCapabilities(fixtures, sources.templates);
  if (unknown.length)
    throw new Error(
      `Fixture capabilities no template shows: ${unknown.join("; ")}`,
    );
  const sizes = await armSizes(sources, arms, settings);
  const misfits = armsThatDontFit(sizes, price, settings);
  if (misfits.length)
    throw new Error(
      `${settings.model} holds ${price.contextLength.toLocaleString("en-US")} tokens; ${misfits.map((a) => `${a.variant} needs up to ${(a.worstTokens + settings.maxTokens).toLocaleString("en-US")}`).join(", ")}. Both arms must run on the same model, so this model can't be compared.`,
    );
  const plan = costPlan(fixtures, sizes, sources, settings, price.rates);
  const coverage = coverageRows(fixtures, sources, arms);
  printReport(
    sizes,
    plan,
    coverageSummary(coverage),
    coverage.filter((c) => c.missing.length),
    fixtures,
    settings,
    price,
  );
  if (capUsd !== null && capUsd < plan.typicalUsd)
    console.log(
      `\nNote: the cap ${usd(capUsd)} is below the estimate; the run will likely stop early.`,
    );

  const startedAt = new Date();
  const modelSlug = settings.model
    .split("/")
    .pop()!
    .replace(/[^a-z0-9]+/gi, "-");
  const id = runId(startedAt, `-prompt-${modelSlug}${dry ? "-dry" : ""}`);
  const dir = join(RESULTS, "prompt");
  mkdirSync(dir, { recursive: true });
  const { rows, ...planTotals } = plan;
  void rows;
  const run: PromptBenchRun = {
    id,
    suite: "prompt",
    commit: commit(),
    startedAt: startedAt.toISOString(),
    dry,
    capUsd,
    settings,
    price,
    arms: sizes,
    fixtures: fixtures.map((f) => f.id),
    fixtureInfo: fixtures.map(fixtureInfo),
    plan: planTotals,
    results: [],
  };
  const save = () =>
    writeFileSync(join(dir, `${id}.json`), JSON.stringify(run, null, 2));

  const raw = dry
    ? fakeChat(0)
    : createOpenRouterModel({
        apiKey: key!,
        appTitle: "Practice Lab benchmark",
      });
  const guarded = capChat(raw, {
    capUsd: capUsd ?? Number.POSITIVE_INFINITY,
    settings,
    rates: price.rates,
  });

  // Counterbalanced: odd fixtures run the arms in reverse, so neither arm always goes first.
  const jobs = fixtures.flatMap((fixture, i) =>
    Array.from({ length: settings.repetitions }, (_, rep) =>
      (i % 2 ? [...arms].reverse() : arms).map((arm) => ({
        fixture,
        arm,
        rep: rep + 1,
      })),
    ).flat(),
  );
  console.log(
    `\nRun ${id}: ${jobs.length} evaluations${dry ? " (dry, fake model)" : ""}.`,
  );

  let next = 0;
  let stop = "";
  async function worker() {
    while (next < jobs.length && !stop) {
      const { fixture, arm, rep } = jobs[next++]!;
      const attempts: AttemptRecord[] = [];
      const started = performance.now();
      const request = fixtureRequest(fixture, fixtureBases(sources), settings);
      try {
        const result = await generateTool(request, {
          chat: guarded.model,
          sources,
          promptVariant: arm.variant,
          brief: arm.brief,
          edits: arm.edits,
          maxAttempts: settings.maxAttempts,
          transientRetries: settings.transientRetries,
          auto: false,
          onAttempt: (a) => attempts.push(a),
        });
        run.results.push({
          fixtureId: fixture.id,
          arm: arm.label,
          rep,
          ok: true,
          seconds: (performance.now() - started) / 1000,
          attempts,
          ...(result.prompt ? { prompt: result.prompt } : {}),
          ...(result.usage ? { usage: result.usage } : {}),
          summary: result.summary,
          tool: result.tool,
          ...(request.mode === "create"
            ? {}
            : {
                changedLines: changedLines(request.base.html, result.tool.html),
              }),
        });
        console.log(
          `✓ ${arm.label.padEnd(18)} ${fixture.id.padEnd(22)} ${attempts.length} call(s)  ${usd(result.usage?.cost ?? 0)}`,
        );
      } catch (error) {
        if (error instanceof CapReached) stop = error.message;
        run.results.push({
          fixtureId: fixture.id,
          arm: arm.label,
          rep,
          ok: false,
          error: (error as Error).message,
          seconds: (performance.now() - started) / 1000,
          attempts,
        });
        console.log(
          `✗ ${arm.label.padEnd(18)} ${fixture.id.padEnd(22)} ${(error as Error).message.slice(0, 120)}`,
        );
      }
      save();
    }
  }
  // One at a time by default, so each arm's cache writes and reads stay readable.
  const parallel = Math.max(1, Number(argument("parallel") ?? 1));
  await Promise.all(
    Array.from({ length: Math.min(parallel, jobs.length) }, worker),
  );
  if (stop) run.stoppedBecause = stop;
  if (key && keyBefore) {
    // OpenRouter's own count of what this run spent (it can lag a few seconds behind the last call).
    await new Promise((resolve) => setTimeout(resolve, 15_000));
    const after = await keyInfo(key).catch(() => null);
    if (after) {
      run.keySpendUsd = after.usage - keyBefore.usage;
      console.log(
        `Key usage went from $${keyBefore.usage.toFixed(2)} to $${after.usage.toFixed(2)}: $${run.keySpendUsd.toFixed(2)} for this run (anything else using the key at the same time counts too).`,
      );
    }
  }
  save();
  console.log(
    `\n${stop ? `Stopped: ${stop}\n` : ""}Done. Counted spend ${usd(guarded.state.spentUsd)} over ${guarded.state.calls} calls (${guarded.state.unknownCalls} without a reported cost, counted at worst case). Results: bench/results/prompt/${id}.json (Admin → System → Prompt comparison)`,
  );
}

// ---------------------------------------------------------------- savings suite

const BASELINE = "live-auto";
const JUDGE_MODEL = "openai/gpt-6.2-sol";
const guardSettings = {
  maxTokens: GUARD_MAX_TOKENS,
  worstCharsPerToken: GUARD_CHARS_PER_TOKEN,
};

/** Live prices for every model named, as a lookup that refuses any other. */
async function pricesFor(models: readonly string[], dry: boolean) {
  const prices = new Map<string, ModelPrice>();
  for (const model of new Set(models))
    prices.set(model, await modelPrice(model, dry));
  const rates = (model: string) => {
    const price = prices.get(model);
    if (!price) throw new Error(`No price was read for ${model}.`);
    return price.rates;
  };
  return { prices, rates };
}

/** The capped, paid (or fake) model every savings and judge call goes through. */
async function paidOrFake(
  dry: boolean,
  fake: ChatModel,
  rates: (model: string) => ReturnType<typeof ratesFor>,
) {
  const capArg = argument("cap-usd");
  const capUsd = capArg === undefined ? null : Number(capArg);
  if (!dry && (capUsd === null || !(capUsd > 0)))
    throw new Error(
      "A paid run needs --cap-usd <dollars> (approved by Bryan). Use --dry to try it free.",
    );
  const key = apiKey(dry, true);
  if (key) {
    const problem = paidKeyProblem(await keyInfo(key), capUsd!);
    if (problem) throw new Error(`Not running: ${problem}.`);
  }
  const guarded = capChat(
    key
      ? createOpenRouterModel({
          apiKey: key,
          appTitle: "Practice Lab benchmark",
        })
      : fake,
    {
      capUsd: capUsd ?? Number.POSITIVE_INFINITY,
      settings: guardSettings,
      rates,
    },
  );
  return { ...guarded, capUsd };
}

async function savingsSuite(dry: boolean) {
  const planOnly = flag("plan");
  const labels = argument("arms")?.split(",");
  const arms: SavingsArm[] = labels
    ? labels.map((label) => {
        const arm = armByLabel(label.trim());
        if (!arm)
          throw new Error(
            `Unknown arm ${label}. Arms: ${SAVINGS_ARMS.map((a) => a.label).join(", ")}.`,
          );
        return arm;
      })
    : [...SAVINGS_ARMS];
  const ids = argument("fixtures")?.split(",");
  const fixtures = ids
    ? BENCH_FIXTURES.filter((f) => ids.includes(f.id))
    : NOVEL;
  if (!fixtures.length) throw new Error("No fixtures with those ids.");
  const { prices, rates } = await pricesFor(
    arms.flatMap((a) => [a.model, a.briefModel]),
    dry || planOnly,
  );
  const sources = await loadSources();
  const plan = planArms(fixtures, arms, sources, rates);
  console.log(
    `\n${arms.length} arms × ${fixtures.length} requests = ${arms.length * fixtures.length} builds`,
  );
  for (const [i, p] of plan.entries())
    console.log(
      `  ${p.arm.padEnd(13)} ${usd(p.runUsd).padStart(6)} this run  $${p.coldUsd.toFixed(3)} a build with nothing cached  prompt ~${k(p.coreTokens + p.blockTokens)} tokens  ${arms[i]!.what}`,
    );
  const sum = (pick: (p: (typeof plan)[number]) => number) =>
    plan.reduce((n, p) => n + pick(p), 0);
  console.log(
    `  estimate ${usd(sum((p) => p.runUsd))}; the most it could cost without a cap ${usd(sum((p) => p.worstUsd))}`,
  );
  if (planOnly) return;

  const { model, state, capUsd } = await paidOrFake(dry, fakeChat(0), rates);
  const startedAt = new Date();
  const id =
    argument("run") ?? runId(startedAt, `-savings${dry ? "-dry" : ""}`);
  const dir = join(RESULTS, "prompt");
  mkdirSync(dir, { recursive: true });
  const run: SharedPromptRun & {
    results: SavingsResult[];
    savingsArms: SavingsArm[];
    prices: ModelPrice[];
  } = {
    id,
    suite: "prompt",
    commit: commit(),
    startedAt: startedAt.toISOString(),
    dry,
    capUsd,
    settings: { model: "several models", effort: "medium", maxAttempts: 2 },
    arms: arms.map((a) => ({
      variant: a.label,
      sha256: "",
      chars: 0,
      examples: [],
    })),
    savingsArms: arms,
    prices: [...prices.values()],
    fixtures: fixtures.map((f) => f.id),
    fixtureInfo: fixtures.map(fixtureInfo),
    results: [],
  };
  const save = () =>
    writeFileSync(join(dir, `${id}.json`), JSON.stringify(run, null, 2));
  let stop = "";
  // The starting arm rotates per request, so a slow hour or a cap never falls on one arm alone.
  for (const [i, fixture] of fixtures.entries()) {
    for (let n = 0; n < arms.length && !stop; n++) {
      const arm = arms[(i + n) % arms.length]!;
      const attempts: AttemptRecord[] = [];
      const timings: CallTiming[] = [];
      const started = performance.now();
      const common = { fixtureId: fixture.id, arm: arm.label, rep: 1 };
      const request = fixtureRequest(fixture, fixtureBases(sources), arm);
      try {
        const result = await generateTool(request, {
          chat: armChat(model, arm, timings),
          sources: armSources(sources, arm),
          promptVariant: arm.variant,
          brief: true,
          edits: true,
          maxAttempts: 2,
          transientRetries: 1,
          auto: false,
          onAttempt: (a) => attempts.push(a),
        });
        run.results.push({
          ...common,
          ok: true,
          seconds: (performance.now() - started) / 1000,
          attempts,
          timings,
          ...(result.usage ? { usage: result.usage } : {}),
          summary: result.summary,
          tool: result.tool,
        });
        console.log(
          `✓ ${arm.label.padEnd(13)} ${fixture.id.padEnd(22)} ${usd(state.spentUsd)} so far`,
        );
      } catch (error) {
        if (error instanceof CapReached) stop = error.message;
        // A build the cap cut short says nothing about the arm.
        else
          run.results.push({
            ...common,
            ok: false,
            error: (error as Error).message,
            seconds: (performance.now() - started) / 1000,
            attempts,
            timings,
          });
        console.log(
          `✗ ${arm.label.padEnd(13)} ${fixture.id.padEnd(22)} ${(error as Error).message.slice(0, 120)}`,
        );
      }
      save();
    }
  }
  if (stop) run.stoppedBecause = stop;
  save();
  console.log(
    `\n${stop ? `${stop}\n` : ""}Counted spend ${usd(state.spentUsd)} over ${state.calls} calls. Next: the browser check, then npm run bench -- --suite score --run ${id}`,
  );
}

const resultsDir = () => argument("results") ?? RESULTS;
const readJson = (path: string) =>
  JSON.parse(readFileSync(path, "utf8")) as unknown;

function readRun() {
  const id = argument("run");
  if (!id) throw new Error("Name the run: --run <id>.");
  const run = readJson(
    join(resultsDir(), "prompt", `${id}.json`),
  ) as SharedPromptRun & { results: SavingsResult[]; prices?: ModelPrice[] };
  const firstPath = join(resultsDir(), "first-run", `${id}.json`);
  const first = existsSync(firstPath)
    ? (readJson(firstPath) as { results: FirstRun[] }).results
    : [];
  const table = new Map(run.prices?.map((p) => [p.model, p.rates]));
  const rates = (model: string) => {
    const found = table.get(model) ?? knownPrice(model)?.rates;
    if (!found) throw new Error(`No price for ${model}.`);
    return found;
  };
  const scored = scoreRun(run.results, first, BENCH_FIXTURES, rates);
  const baseline =
    argument("baseline") ??
    (run.arms.some((a) => a.variant === BASELINE)
      ? BASELINE
      : run.arms[0]!.variant);
  // One file of verdicts per baseline: the same run can be judged against either of today's settings.
  const judgePath = join(
    resultsDir(),
    "judge",
    `${run.id}--${baseline.replace(/[^a-z0-9.+-]+/gi, "-")}.json`,
  );
  const closeId = `${run.id}-vs-${baseline.replace(/[^a-z0-9]+/gi, "-")}-close-calls`;
  return { run, scored, baseline, judgePath, closeId };
}

const scoreLine = (a: ArmScore) =>
  `  ${a.arm.padEnd(26)} pass ${`${a.passed}/${a.tools}`.padEnd(6)} corrected ${a.corrected}  $${a.costPerTool.toFixed(3)} a tool, $${a.coldPerTool.toFixed(3)} nothing cached${a.coldPerPass === null ? "" : `, $${a.coldPerPass.toFixed(3)} a passing tool`}  ${Math.round(a.medianSeconds)} s${a.medianFirstSeconds === null ? "" : ` (${a.medianFirstSeconds.toFixed(1)} s to first text)`}`;

interface JudgeFile {
  judged: Judged[];
  calibration: Calibration | null;
}

function scoreSuite() {
  const { run, scored, baseline, judgePath, closeId } = readRun();
  const judge = existsSync(judgePath)
    ? (readJson(judgePath) as JudgeFile)
    : null;
  const closePath = join(resultsDir(), "prompt", `${closeId}.json`);
  const bryan = existsSync(closePath)
    ? closeCallAnswers(readJson(closePath) as CloseCallRun)
    : {};
  // An untrusted judge's word is left out; Bryan's answers and the checks still count.
  const judged = judge?.calibration?.trusted ? judge.judged : [];
  const compared = judged.length || Object.keys(bryan).length;
  const tally = tallies(scored, baseline, judged, bryan);
  const arms = armScores(scored);
  const base = arms.find((a) => a.arm === baseline)!;
  const noBrowser = scored.filter((s) => !s.browser && s.pass).length;
  console.log(`\n${run.id} (today's: ${baseline})`);
  if (noBrowser)
    console.log(
      `  ${noBrowser} passing tools have no browser check, so only their code was read.`,
    );
  for (const a of arms) {
    console.log(scoreLine(a));
    if (a.arm === baseline) continue;
    const v = verdict(
      a,
      base,
      compared ? tally.find((t) => t.arm === a.arm) : undefined,
    );
    console.log(`    ${v.verdict}: ${v.why}`);
  }
  console.log("\nCheaper one first, today's when the checks fail:");
  for (const a of arms.filter(
    (x) => x.arm !== baseline && x.coldPerTool < base.coldPerTool,
  )) {
    const both = cascade(scored, a.arm, baseline);
    if (both) console.log(scoreLine(both));
  }
  console.log("\nFailed checks:");
  for (const s of scored.filter((x: Scored) => x.fails.length))
    console.log(`  ${s.arm} ${s.fixtureId}: ${s.fails.join(", ")}`);
}

/** For a dry judge: reads both tools' length and prefers the longer, whatever the order. */
const fakeJudge: ChatModel = {
  complete(request) {
    const text = String(request.messages[0]!.content);
    const part = (name: string) =>
      text.split(`<${name}>`)[1]!.split(`</${name}>`)[0]!.length;
    const [x, y] = [part("first_tool"), part("second_tool")];
    return Promise.resolve({
      text: JSON.stringify({
        better: x === y ? "same" : x > y ? "first" : "second",
        why: "Dry run.",
      }),
      finishReason: "stop",
      usage: {
        model: request.model,
        promptTokens: 0,
        completionTokens: 0,
        cachedTokens: 0,
        cost: 0,
      },
    });
  },
};

async function judgeSuite(dry: boolean) {
  const judgeModel = argument("model") ?? JUDGE_MODEL;
  const dir = join(resultsDir(), "judge");
  const calibrationPath = join(
    dir,
    `calibration-${judgeModel.replace(/[^a-z0-9.]+/gi, "-")}${dry ? "-dry" : ""}.json`,
  );
  const { rates } = await pricesFor([judgeModel], dry);
  const { model, state } = await paidOrFake(dry, fakeJudge, rates);
  const judgeAll = async (pairs: readonly JudgePair[], saveTo: string) => {
    const judged: Judged[] = [];
    mkdirSync(dir, { recursive: true });
    for (const pair of pairs) {
      try {
        judged.push(await judgePair(pair, model, judgeModel));
      } catch (error) {
        console.log(`Stopped: ${(error as Error).message}`);
        break;
      }
      writeFileSync(saveTo, JSON.stringify({ judged }, null, 2));
    }
    return judged;
  };
  const chars = (pairs: readonly JudgePair[]) =>
    pairs.reduce(
      (n, p) => n + 2 * (p.a.html.length + p.b.html.length + 2500),
      0,
    );
  const price = (pairs: readonly JudgePair[]) => {
    const r = rates(judgeModel);
    return (
      ((chars(pairs) / 2.3) * r.input + pairs.length * 2 * 2_500 * r.output) /
      1e6
    );
  };
  if (flag("calibrate")) {
    const files = join(resultsDir(), "prompt");
    // The rated copies end in "-local"; a run without ratings adds nothing.
    const rated = readdirSync(files)
      .filter((f) => f.endsWith(".json") && !f.includes("close-calls"))
      .map((f) => readJson(join(files, f)) as SharedPromptRun)
      .filter((r) => Object.keys(r.ratings ?? {}).length);
    const pairs = calibrationPairs(rated);
    console.log(
      `${pairs.length} pairs with a known answer, two calls each, about ${usd(price(pairs))} (at most ${JUDGE_MAX_TOKENS} output tokens a call).`,
    );
    const judged = await judgeAll(pairs, calibrationPath);
    const calibration = calibrate(pairs, judged);
    writeFileSync(
      calibrationPath,
      JSON.stringify({ judged, calibration }, null, 2),
    );
    console.log(calibration);
    if (flag("must-pass") && !calibration.trusted) {
      console.log("The judge can't be trusted, so nothing more is spent.");
      process.exitCode = 1;
    }
  } else {
    const { run, scored, baseline, judgePath: path, closeId } = readRun();
    const only = argument("arms")?.split(",");
    const pairs = pairsAgainst(run, baseline, scored).filter(
      (p) => !only || only.includes(p.arm),
    );
    console.log(`${pairs.length} pairs, about ${usd(price(pairs))}.`);
    const judged = await judgeAll(pairs, path);
    const calibration = existsSync(calibrationPath)
      ? ((readJson(calibrationPath) as JudgeFile).calibration ?? null)
      : null;
    if (!calibration?.trusted)
      console.log(
        `The judge hasn't earned trust (${calibration?.why ?? "not calibrated yet"}): its verdicts won't count.`,
      );
    writeFileSync(path, JSON.stringify({ judged, calibration }, null, 2));
    const arms = armScores(scored);
    const base = arms.find((a) => a.arm === baseline)!;
    const tally = tallies(scored, baseline, judged);
    const undecided = arms
      .filter(
        (a) =>
          a.arm !== baseline &&
          (!only || only.includes(a.arm)) &&
          verdict(
            a,
            base,
            tally.find((t) => t.arm === a.arm),
          ).verdict === "undecided",
      )
      .map((a) => a.arm);
    const close = closeCallRun(run, pairs, judged, undecided, closeId);
    if (close) {
      writeFileSync(
        join(resultsDir(), "prompt", `${close.id}.json`),
        JSON.stringify(close, null, 2),
      );
      console.log(
        `${close.fixtures.length} close calls for Bryan: npm run dev, then Admin → System → Prompt comparison.`,
      );
    } else console.log("No close calls: nothing for Bryan to compare.");
  }
  console.log(`Counted spend ${usd(state.spentUsd)}.`);
}

// ---------------------------------------------------------------- model suite (unchanged)

async function modelSuite(dry: boolean) {
  const key = apiKey(dry);
  const only = argument("only")
    ?.split(",")
    .map((s) => s.trim());
  const promptNumbers = argument("prompts")?.split(",").map(Number);
  const custom = argument("prompt")?.trim();
  const setups = BENCH_SETUPS.filter((s) => !only || only.includes(s.id));
  // --prompt "…" compares the setups on your own prompt instead of the built-in ones.
  const prompts = custom
    ? [{ id: "custom", text: custom }]
    : BENCH_PROMPTS.filter(
        (_, i) => !promptNumbers || promptNumbers.includes(i + 1),
      );
  if (!setups.length || !prompts.length)
    throw new Error(
      `Nothing to run. Setups: ${BENCH_SETUPS.map((s) => s.id).join(", ")}; prompts 1-${BENCH_PROMPTS.length}.`,
    );

  const chat = dry
    ? fakeChat(200)
    : createOpenRouterModel({
        apiKey: key!,
        appTitle: "Practice Lab benchmark",
      });
  const sources = await loadSources();
  const startedAt = new Date();
  const id = runId(startedAt, dry ? "-dry" : "");
  mkdirSync(RESULTS, { recursive: true });
  const run: BenchRun = {
    id,
    title: custom ? `Custom: ${custom.slice(0, 60)}` : "Built-in prompts",
    startedAt: startedAt.toISOString(),
    source: "cli",
    dry,
    prompts,
    setups,
    results: [],
  };
  const save = () =>
    writeFileSync(join(RESULTS, `${id}.json`), JSON.stringify(run, null, 2));

  const jobs = prompts.flatMap((prompt) =>
    setups.map((setup) => ({ prompt, setup })),
  );
  console.log(
    `Run ${id}: ${jobs.length} generations (${prompts.length} prompts × ${setups.length} setups)${dry ? ", dry" : ""}.`,
  );

  let next = 0;
  let spent = 0;
  async function worker() {
    while (next < jobs.length) {
      const { prompt, setup } = jobs[next++]!;
      const started = performance.now();
      let attempts = 0;
      try {
        const result = await generateTool(
          {
            mode: "create",
            prompt: prompt.text,
            model: setup.model,
            effort: setup.effort,
          },
          {
            chat,
            sources,
            onEvent: (event) => {
              if (event.type === "status") attempts += 1;
            },
          },
        );
        const seconds = (performance.now() - started) / 1000;
        spent += result.usage?.cost ?? 0;
        run.results.push({
          promptId: prompt.id,
          setupId: setup.id,
          ok: true,
          seconds,
          attempts,
          usage: result.usage,
          summary: result.summary,
          tool: result.tool,
        });
        console.log(
          `✓ ${setup.label.padEnd(30)} ${prompt.id.padEnd(24)} ${seconds.toFixed(0).padStart(4)}s  $${(result.usage?.cost ?? 0).toFixed(3)}  ${attempts > 1 ? "(fixed once)" : ""}`,
        );
      } catch (error) {
        const seconds = (performance.now() - started) / 1000;
        run.results.push({
          promptId: prompt.id,
          setupId: setup.id,
          ok: false,
          error: (error as Error).message,
          seconds,
          attempts,
        });
        console.log(
          `✗ ${setup.label.padEnd(30)} ${prompt.id.padEnd(24)} ${seconds.toFixed(0).padStart(4)}s  ${(error as Error).message.slice(0, 120)}`,
        );
      }
      save();
    }
  }
  // A few at a time: fast enough, and gentle on rate limits.
  const parallel = Number(argument("parallel") ?? 3);
  await Promise.all(
    Array.from(
      { length: Math.min(Math.max(1, parallel), jobs.length) },
      worker,
    ),
  );
  save();
  console.log(
    `\nDone. Reported cost: $${spent.toFixed(2)}. Results: bench/results/${id}.json`,
  );
  console.log(
    "Compare them at http://localhost:5173/dev/models (with npm run dev running).",
  );
}

/**
 * --key-check: which key a paid run would use, asked of OpenRouter (its limit, usage and what's left;
 * GET /key costs nothing), and whether the runner would accept it for the planned runs. The key itself
 * is never printed.
 */
async function keyCheck() {
  // Not a dry run, so apiKey returns a key or throws.
  const key = apiKey(false, true)!;
  const info = await keyInfo(key);
  const planned = Number(argument("cap-usd") ?? 19);
  const limit =
    info.limit === null ? "no limit" : `limit $${info.limit.toFixed(2)}`;
  const reset = info.limitReset ? ` (resets ${info.limitReset})` : "";
  const left =
    info.limitRemaining === null
      ? ""
      : `, $${info.limitRemaining.toFixed(2)} left`;
  console.log(`Key: ${limit}${reset}, $${info.usage.toFixed(2)} used${left}.`);
  const problem = paidKeyProblem(info, planned);
  console.log(
    problem
      ? `Not usable for $${planned} of runs: ${problem}.`
      : `Usable: paid runs with caps up to $${planned} in all would go ahead.`,
  );
}

async function main() {
  if (flag("key-check")) return keyCheck();
  const dry = flag("dry");
  // The old flags (--only, --prompts, --prompt) still mean the model comparison.
  const legacy = ["only", "prompts", "prompt"].some((name) => flag(name));
  const suite = argument("suite") ?? (legacy ? "models" : "prompt");
  if (suite === "models") return modelSuite(dry);
  if (suite === "prompt") return promptSuite(dry);
  if (suite === "savings") return savingsSuite(dry);
  if (suite === "score") return scoreSuite();
  if (suite === "judge") return judgeSuite(dry);
  throw new Error(
    `Unknown suite ${suite}: prompt, savings, score, judge or models.`,
  );
}

main().catch((error: unknown) => {
  console.error((error as Error).message);
  process.exit(1);
});
