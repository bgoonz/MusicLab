// Builder benchmarks. Two suites:
//
// Prompt comparison (default; Investigation 07, docs/proposals/reduce-ai-token-spend.md): the same
// fixtures (create, refine, repair) through each prompt arm at one fixed model and effort.
//   npm run bench -- --dry                    no API calls: the report (arm sizes, selection coverage,
//                                             call matrix, cost ceiling), then every fixture × arm
//                                             through a fake model to check the plumbing
//   npm run bench -- --cap-usd 40             the paid pilot (12 fixtures × 2 arms). Spends OpenRouter
//                                             credit: only with Bryan's OK for that cap. Stops before
//                                             any call whose worst case would pass the cap.
//   options: --arms full,curated-v1  --fixtures id,id | --all-fixtures  --reps 1  --parallel 1
//
// Model comparison (the older suite, shown at /dev/models):
//   npm run bench -- --suite models [--only opus-medium,kimi-k3] [--prompts 1,3] [--prompt "…"] [--dry]
//
// Results go to bench/results/ (models) and bench/results/prompt/ (prompts), written after each
// generation so a stopped run keeps what it has. Fixtures are synthetic; nothing personal is sent.
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  createOpenRouterModel,
  generateTool,
  isPromptVariant,
  PROMPT_VARIANTS,
  type AttemptRecord,
  type ChatModel,
  type GenerateResult,
  type PromptVariant,
} from "@practice-lab/generator";
import type { GenerateUsage } from "@practice-lab/protocol";
import {
  BENCH_PROMPTS,
  BENCH_SETUPS,
  runId,
  type BenchRun,
} from "../apps/web/src/admin/bench-config";
import { ENV_FILE, loadSources } from "../apps/server/src/sources";
import { BENCH_FIXTURES, PILOT, type BenchFixture } from "./bench-fixtures";
import {
  armSizes,
  capChat,
  CapReached,
  costPlan,
  coverageRows,
  coverageSummary,
  fixtureRequest,
  OPUS_55_RATES,
  PILOT_SETTINGS,
  unknownCapabilities,
  type ArmSize,
  type CostPlan,
  type PilotSettings,
} from "./bench-plan";

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);
const RESULTS = join(import.meta.dirname, "..", "bench", "results");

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

function apiKey(dry: boolean) {
  if (dry) return undefined;
  try {
    process.loadEnvFile(ENV_FILE);
  } catch {
    // no .env: the key may be in the environment
  }
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key)
    throw new Error(
      "Set OPENROUTER_API_KEY in .env (or the environment), or use --dry.",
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
  arm: PromptVariant;
  rep: number;
  ok: boolean;
  error?: string;
  seconds: number;
  attempts: AttemptRecord[];
  prompt?: GenerateResult["prompt"];
  usage?: GenerateUsage;
  summary?: string;
  tool?: GenerateResult["tool"];
}

export interface PromptBenchRun {
  id: string;
  suite: "prompt";
  commit: string;
  startedAt: string;
  dry: boolean;
  capUsd: number | null;
  settings: PilotSettings;
  arms: ArmSize[];
  fixtures: string[];
  plan: Omit<CostPlan, "rows">;
  results: PromptBenchResult[];
  stoppedBecause?: string;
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
  console.log(
    `\nCost at ${OPUS_55_RATES.input}/${OPUS_55_RATES.output} $ per M in/out, ${OPUS_55_RATES.cacheRead} read, ${OPUS_55_RATES.cacheWrite1h} 1-hour write (check the routed endpoint before a paid run)`,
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
  const key = apiKey(dry);
  const arms = (argument("arms")?.split(",") ?? ["full", "curated-v1"]).map(
    (a) => a.trim(),
  );
  const badArm = arms.find((a) => !isPromptVariant(a));
  if (badArm)
    throw new Error(
      `Unknown arm ${badArm}. Arms: ${PROMPT_VARIANTS.join(", ")}`,
    );
  const ids = argument("fixtures")
    ?.split(",")
    .map((s) => s.trim());
  const fixtures = ids
    ? BENCH_FIXTURES.filter((f) => ids.includes(f.id))
    : flag("all-fixtures")
      ? BENCH_FIXTURES
      : PILOT;
  if (!fixtures.length)
    throw new Error(
      `No fixtures. Ids: ${BENCH_FIXTURES.map((f) => f.id).join(", ")}`,
    );
  const settings: PilotSettings = {
    ...PILOT_SETTINGS,
    repetitions: Number(argument("reps") ?? PILOT_SETTINGS.repetitions),
  };

  const sources = await loadSources();
  const unknown = unknownCapabilities(fixtures, sources.templates);
  if (unknown.length)
    throw new Error(
      `Fixture capabilities no template shows: ${unknown.join("; ")}`,
    );
  const variants = arms as PromptVariant[];
  const sizes = await armSizes(sources, variants, settings);
  const plan = costPlan(fixtures, sizes, sources, settings);
  const coverage = coverageRows(fixtures, sources, variants);
  printReport(
    sizes,
    plan,
    coverageSummary(coverage),
    coverage.filter((c) => c.missing.length),
    fixtures,
    settings,
  );
  if (capUsd !== null && capUsd < plan.typicalUsd)
    console.log(
      `\nNote: the cap ${usd(capUsd)} is below the estimate; the run will likely stop early.`,
    );

  const startedAt = new Date();
  const id = runId(startedAt, dry ? "-prompt-dry" : "-prompt");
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
    arms: sizes,
    fixtures: fixtures.map((f) => f.id),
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
  });

  // Counterbalanced: odd fixtures run the arms in reverse, so neither arm always goes first.
  const jobs = fixtures.flatMap((fixture, i) =>
    Array.from({ length: settings.repetitions }, (_, rep) =>
      (i % 2 ? [...variants].reverse() : variants).map((arm) => ({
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
      try {
        const result = await generateTool(
          fixtureRequest(fixture, sources.templates, settings),
          {
            chat: guarded.model,
            sources,
            promptVariant: arm,
            maxAttempts: settings.maxAttempts,
            transientRetries: settings.transientRetries,
            auto: false,
            onAttempt: (a) => attempts.push(a),
          },
        );
        run.results.push({
          fixtureId: fixture.id,
          arm,
          rep,
          ok: true,
          seconds: (performance.now() - started) / 1000,
          attempts,
          ...(result.prompt ? { prompt: result.prompt } : {}),
          ...(result.usage ? { usage: result.usage } : {}),
          summary: result.summary,
          tool: result.tool,
        });
        console.log(
          `✓ ${arm.padEnd(11)} ${fixture.id.padEnd(22)} ${attempts.length} call(s)  ${usd(result.usage?.cost ?? 0)}`,
        );
      } catch (error) {
        if (error instanceof CapReached) stop = error.message;
        run.results.push({
          fixtureId: fixture.id,
          arm,
          rep,
          ok: false,
          error: (error as Error).message,
          seconds: (performance.now() - started) / 1000,
          attempts,
        });
        console.log(
          `✗ ${arm.padEnd(11)} ${fixture.id.padEnd(22)} ${(error as Error).message.slice(0, 120)}`,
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
  save();
  console.log(
    `\n${stop ? `Stopped: ${stop}\n` : ""}Done. Counted spend ${usd(guarded.state.spentUsd)} over ${guarded.state.calls} calls (${guarded.state.unknownCalls} without a reported cost, counted at worst case). Results: bench/results/prompt/${id}.json`,
  );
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

async function main() {
  const dry = flag("dry");
  // The old flags (--only, --prompts, --prompt) still mean the model comparison.
  const legacy = ["only", "prompts", "prompt"].some((name) => flag(name));
  const suite = argument("suite") ?? (legacy ? "models" : "prompt");
  if (suite === "models") return modelSuite(dry);
  if (suite === "prompt") return promptSuite(dry);
  throw new Error(`Unknown suite ${suite}: prompt or models.`);
}

main().catch((error: unknown) => {
  console.error((error as Error).message);
  process.exit(1);
});
