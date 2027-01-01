// The acceptance corpus as a benchmark set (tests/acceptance/README.md; docs/plans/ai-and-money/build-reliability.md,
// "Test musical usefulness"). Every corpus case is built through the real generator (prompt, lesson
// notes, pasted picture or the tool to repair, as the case gives them), saved with the case id as its
// prompt id, and then graded by the acceptance probes:
//
//   npx tsx scripts/bench/acceptance-bench.ts --dry [--setups opus-medium] [--dry-repair]
//   ACCEPTANCE_BENCH=bench/results/acceptance/<run>.json E2E_APP_PORT=5393 E2E_SANDBOX_PORT=5394 \
//     scripts/heavy.sh pnpm exec playwright test -c playwright.acceptance.config.ts --workers=3
//   npx tsx scripts/bench/acceptance-bench.ts --dry --repair-from bench/results/acceptance/<run>.json \
//     --graded <ACCEPTANCE_OUT dir>       a second, repaired pass for every tool the probes failed
//   npx tsx scripts/bench/acceptance-report.ts --run … --graded …   counts, first pass and repaired apart
//   npx tsx scripts/bench/acceptance-bench.ts --plan [--setups opus-medium,sonnet-medium] [--reps 3]
//                                       what a paid run would cost, from the real prompt sizes
//
// Only fake models run here: --dry answers with a placeholder tool, so a run is free and checks the
// plumbing (each case's inputs reach the model, the grader matches every case, results are kept apart
// by step). A paid run needs Bryan's approval and a cap and is not wired up: see the plan's proposal.
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  BRIEF_MAX_TOKENS,
  BRIEF_MODEL,
  generateTool,
  type AttemptRecord,
  type ChatMessage,
  type ChatModel,
} from "@practice-lab/generator";
import {
  parseToolFile,
  type GenerateRequest,
  type GenerateUsage,
  type Tool,
} from "@practice-lab/protocol";
import { BENCH_SETUPS, runId } from "../../apps/web/src/admin/models/bench-config";
import { loadSources } from "../../apps/server/src/sources";
import { knownPrice, PILOT_SETTINGS, ratesFor } from "./bench-plan";

const ROOT = join(import.meta.dirname, "../..");
const ACCEPTANCE = join(ROOT, "tests", "acceptance");
const RESULTS = join(ROOT, "bench", "results", "acceptance");

/** Arms a run can use: the model bench's setups, plus Sonnet, whose price the plan table knows. */
const SETUPS = [
  ...BENCH_SETUPS,
  {
    id: "sonnet-medium",
    label: "Sonnet 5.5 · medium",
    model: "anthropic/claude-sonnet-5.5",
    effort: "medium" as const,
  },
];

export interface CorpusCase {
  id: string;
  prompt: string;
  context?: string;
  image?: string;
  base?: string;
  errors?: string[];
  reviewer: string[];
  expect: Record<string, unknown>;
}
export interface Corpus {
  version: number;
  cases: CorpusCase[];
}

export const readCorpus = (): Corpus =>
  JSON.parse(readFileSync(join(ACCEPTANCE, "corpus.json"), "utf8"));

/** Which of the case's own inputs reached the model, read from the messages it was sent. */
export interface InputsSeen {
  image: boolean;
  lesson: boolean;
  base: boolean;
}

/** One build of one case by one arm. `step` keeps a first pass apart from a repaired one. */
export interface AcceptanceResult {
  promptId: string;
  setupId: string;
  ok: boolean;
  /**
   * `first_pass`: the first answer validated. `validation_repair`: the generator sent an unusable
   * answer back before it validated. `runtime_repair`: a second build that fixed what the probes
   * found when the first one ran (--repair-from).
   */
  step: "first_pass" | "validation_repair" | "runtime_repair";
  /** For a runtime repair: the result label it repaired. */
  repairOf?: string;
  attempts: AttemptRecord[];
  usage?: GenerateUsage;
  tool?: Tool;
  error?: string;
  seconds: number;
  /** Did the case's picture, lesson notes or tool to repair reach the model? (null: none to send.) */
  inputs: { [K in keyof InputsSeen]: boolean | null };
  /** Characters the model was sent over all calls (a dry run measures real prompt sizes this way). */
  promptChars: number;
}

export interface AcceptanceRun {
  id: string;
  title: string;
  startedAt: string;
  dry: boolean;
  corpus: number;
  snapshot: string;
  /** The benchmark set: the corpus case ids this run was asked to build. */
  set: string[];
  prompts: { id: string; text: string }[];
  setups: { id: string; label: string; model: string; effort: string }[];
  results: AcceptanceResult[];
}

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

const imageDataUrl = (file: string) =>
  `data:image/jpeg;base64,${readFileSync(join(ACCEPTANCE, file)).toString("base64")}`;

/** The case as the request a musician's build would send. */
export function requestFor(
  c: CorpusCase,
  setup: { model: string; effort: "low" | "medium" | "high" },
): GenerateRequest {
  const images = c.image ? { images: [imageDataUrl(c.image)] } : {};
  if (c.base)
    return {
      mode: "repair",
      base: parseToolFile(readFileSync(join(ACCEPTANCE, c.base), "utf8")),
      errors: c.errors ?? ["The tool doesn't work."],
      prompt: c.prompt,
      model: setup.model,
      effort: setup.effort,
      ...images,
    };
  return {
    mode: "create",
    prompt: c.prompt,
    ...(c.context ? { lesson: c.context } : {}),
    model: setup.model,
    effort: setup.effort,
    ...images,
  };
}

const textOf = (messages: ChatMessage[]) =>
  messages
    .map((m) =>
      typeof m.content === "string"
        ? m.content
        : m.content.map((p) => (p.type === "text" ? p.text : "")).join(""),
    )
    .join("\n");

/** What a dry run's fake model saw, per job. */
interface Seen {
  calls: number;
  /** Build calls (not the brief's): the first one is the first pass. */
  builds: number;
  chars: number;
  /** Of `chars`, what the brief call was sent (a smaller model, priced apart). */
  briefChars: number;
  image: boolean;
  text: string;
}
const newSeen = (): Seen => ({
  calls: 0,
  builds: 0,
  chars: 0,
  briefChars: 0,
  image: false,
  text: "",
});

/** The brief call plans the tool before the build (packages/generator/src/brief.ts). */
const isBrief = (messages: ChatMessage[]) =>
  textOf(messages.slice(0, 1)).startsWith("You plan a music-practice tool");

/**
 * A fake model for --dry: answers with a small valid placeholder tool, records what it was sent, and
 * with `invalidFirst` answers the first call of each job with no file, so the generator's own
 * correction runs (a validation repair, free).
 */
export function dryChat(seen: Seen, invalidFirst = false): ChatModel {
  return {
    async complete(request) {
      seen.calls += 1;
      const text = textOf(request.messages);
      const brief = isBrief(request.messages);
      if (brief) seen.briefChars += text.length;
      else seen.builds += 1;
      seen.chars += text.length;
      seen.text += text;
      seen.image ||= request.messages.some(
        (m) =>
          typeof m.content !== "string" &&
          m.content.some((p) => p.type === "image_url"),
      );
      const answer =
        invalidFirst && !brief && seen.builds === 1
          ? "Here is the idea, without the file."
          : `A test tool.\n\`\`\`html\n<script type="application/lab-manifest">${JSON.stringify({ id: "x", version: 1, sdkVersion: "0", title: `Dry run (${request.model})`, description: "A placeholder from a dry run.", category: "Rhythm", instructions: "Nothing to do; this checks the benchmark plumbing." })}</script>\n<p style="padding:24px">Dry run for ${request.model} at ${request.effort} effort.</p>\n<script>lab.clock.bpm = 90;</script>\n\`\`\``;
      const usage: GenerateUsage = {
        model: request.model,
        promptTokens: Math.round(text.length / 4),
        completionTokens: 200,
        cachedTokens: 0,
        cost: 0,
      };
      return { text: answer, finishReason: "stop", usage };
    },
  };
}

/** A first answer that didn't validate makes the build a repaired one, whatever came after. */
export const stepOf = (attempts: AttemptRecord[]): AcceptanceResult["step"] =>
  attempts.some(
    (a) => a.role === "correction" || (a.attempt !== null && a.attempt > 1),
  )
    ? "validation_repair"
    : "first_pass";

/** Did each of the case's own inputs reach the model? Null when the case has none of that kind. */
export function inputsSeen(
  c: CorpusCase,
  seen: Seen,
): AcceptanceResult["inputs"] {
  const snippet = (s: string) => s.slice(0, 80);
  const base = c.base
    ? parseToolFile(readFileSync(join(ACCEPTANCE, c.base), "utf8"))
    : null;
  return {
    image: c.image ? seen.image : null,
    lesson: c.context ? seen.text.includes(snippet(c.context)) : null,
    base: base ? seen.text.includes(snippet(base.html.trim())) : null,
  };
}

async function build(
  c: CorpusCase,
  request: GenerateRequest,
  setup: (typeof SETUPS)[number],
  invalidFirst: boolean,
  sources: Awaited<ReturnType<typeof loadSources>>,
) {
  const seen = newSeen();
  const attempts: AttemptRecord[] = [];
  const started = performance.now();
  const base = {
    promptId: c.id,
    setupId: setup.id,
    attempts,
  };
  try {
    const result = await generateTool(request, {
      chat: dryChat(seen, invalidFirst),
      sources,
      onAttempt: (a) => attempts.push(a),
    });
    return {
      ...base,
      ok: true,
      step: stepOf(attempts),
      ...(result.usage ? { usage: result.usage } : {}),
      tool: result.tool,
      seconds: (performance.now() - started) / 1000,
      inputs: inputsSeen(c, seen),
      promptChars: seen.chars,
    } satisfies AcceptanceResult;
  } catch (error) {
    return {
      ...base,
      ok: false,
      step: stepOf(attempts),
      error: (error as Error).message,
      seconds: (performance.now() - started) / 1000,
      inputs: inputsSeen(c, seen),
      promptChars: seen.chars,
    } satisfies AcceptanceResult;
  }
}

const snapshot = () => {
  try {
    return execSync("git rev-parse --short HEAD", { cwd: ROOT })
      .toString()
      .trim();
  } catch {
    return "unknown";
  }
};

function pickSetups(fallback: string) {
  const ids = (argument("setups") ?? fallback).split(",").map((s) => s.trim());
  const setups = ids.map((id) => SETUPS.find((s) => s.id === id));
  if (setups.some((s) => !s))
    throw new Error(
      `Unknown setup in ${ids.join(",")}. Known: ${SETUPS.map((s) => s.id).join(", ")}.`,
    );
  return setups as (typeof SETUPS)[number][];
}

/** One graded result file (tests/acceptance/acceptance.spec.ts writes them). */
export interface Graded {
  corpus: number;
  case: string;
  tool: string;
  browser?: string;
  bench?: { run: string; promptId: string; setupId: string; step?: string };
  checks: { id: string; pass: boolean | null; note: string }[];
  fails: string[];
  errors: string[];
}

export const readGraded = (dir: string): Graded[] =>
  readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as Graded);

/** What a runtime repair is sent: the console's errors, else the failed checks' notes. */
export function repairErrors(graded: Graded): string[] {
  if (graded.errors.length) return graded.errors.slice(0, 20);
  return graded.checks
    .filter((k) => k.pass === false)
    .map((k) => `Acceptance check "${k.id}" failed: ${k.note}`)
    .slice(0, 20);
}

async function dryRun() {
  const corpus = readCorpus();
  const setups = pickSetups("opus-medium");
  const only = argument("cases")?.split(",");
  const set = corpus.cases.filter((c) => !only || only.includes(c.id));
  const sources = await loadSources();
  const startedAt = new Date();
  const run: AcceptanceRun = {
    id: runId(startedAt, "-acceptance-dry"),
    title: `Acceptance corpus v${corpus.version}, dry`,
    startedAt: startedAt.toISOString(),
    dry: true,
    corpus: corpus.version,
    snapshot: snapshot(),
    set: set.map((c) => c.id),
    prompts: set.map((c) => ({ id: c.id, text: c.prompt })),
    setups: setups.map(({ id, label, model, effort }) => ({
      id,
      label,
      model,
      effort,
    })),
    results: [],
  };

  const repairFrom = argument("repair-from");
  if (repairFrom) {
    const gradedDir = argument("graded");
    if (!gradedDir)
      throw new Error("--repair-from needs --graded <dir of graded results>.");
    const first = JSON.parse(readFileSync(repairFrom, "utf8")) as AcceptanceRun;
    run.id = runId(startedAt, "-acceptance-dry-repair");
    run.title = `Runtime repairs of ${first.id}`;
    run.set = first.set;
    run.prompts = first.prompts;
    run.setups = first.setups;
    // One repair per failed tool, from one browser's grading (the first project found).
    const graded = readGraded(gradedDir).filter(
      (g) => g.bench?.run === first.id,
    );
    const browser = graded[0]?.browser;
    for (const g of graded.filter(
      (g) => g.browser === browser && g.fails.length,
    )) {
      const original = first.results.find(
        (r) =>
          r.promptId === g.bench!.promptId && r.setupId === g.bench!.setupId,
      );
      const c = corpus.cases.find((k) => k.id === g.case);
      const setup = SETUPS.find((s) => s.id === g.bench!.setupId);
      if (!original?.tool || !c || !setup) continue;
      const request: GenerateRequest = {
        mode: "repair",
        base: original.tool,
        errors: repairErrors(g),
        prompt: c.prompt,
        model: setup.model,
        effort: setup.effort,
      };
      const result = await build(c, request, setup, false, sources);
      run.results.push({ ...result, step: "runtime_repair", repairOf: g.tool });
    }
  } else {
    for (const c of set)
      for (const setup of setups)
        run.results.push(
          await build(
            c,
            requestFor(c, setup),
            setup,
            flag("dry-repair"),
            sources,
          ),
        );
  }

  mkdirSync(RESULTS, { recursive: true });
  const file = join(RESULTS, `${run.id}.json`);
  writeFileSync(file, JSON.stringify(run, null, 2));
  for (const r of run.results)
    console.log(
      `${r.ok ? "✓" : "✗"} ${r.promptId.padEnd(16)} ${r.setupId.padEnd(14)} ${r.step.padEnd(17)} ${r.attempts.length} call(s)  inputs ${JSON.stringify(r.inputs)}${r.error ? `  ${r.error.slice(0, 100)}` : ""}`,
    );
  console.log(`\n${run.results.length} builds, no model was paid. ${file}`);
}

/**
 * --plan: what a paid run of the set would cost, from the prompt sizes a dry build really sends and
 * the plan table's prices. Typical: one call of typical output, plus a correction at the pilot's rate.
 * Worst: every allowed attempt, each at the output ceiling. No cache discount is assumed.
 */
async function plan() {
  const corpus = readCorpus();
  const setups = pickSetups("opus-medium,sonnet-medium");
  const reps = Number(argument("reps") ?? 1);
  const sources = await loadSources();
  const s = PILOT_SETTINGS;
  const briefPrice = knownPrice(BRIEF_MODEL);
  if (!briefPrice)
    throw new Error(`No table price for the brief's model ${BRIEF_MODEL}.`);
  const rows: string[] = [];
  let typicalAll = 0;
  let worstAll = 0;
  for (const setup of setups) {
    const price = knownPrice(setup.model);
    if (!price) {
      rows.push(
        `${setup.id}: no price in the plan table; read it from OpenRouter before planning.`,
      );
      continue;
    }
    let typical = 0;
    let worst = 0;
    for (const c of corpus.cases) {
      const seen = newSeen();
      await generateTool(requestFor(c, setup), {
        chat: dryChat(seen),
        sources,
      });
      const buildChars = seen.chars - seen.briefChars;
      const promptTokens = buildChars / s.typicalCharsPerToken;
      const worstPrompt = buildChars / s.worstCharsPerToken;
      const r = ratesFor(price.rates, promptTokens);
      const call = (p: number, out: number) =>
        (p * r.input + out * r.output) / 1e6;
      // An image adds about 1,600 input tokens at most for a picture this size.
      const image = c.image ? 1_600 : 0;
      // The brief runs on its own model, at most BRIEF_MAX_TOKENS out.
      const b = briefPrice.rates;
      const brief = (chars: number, perToken: number) =>
        ((chars / perToken + image) * b.input + BRIEF_MAX_TOKENS * b.output) /
        1e6;
      typical +=
        call(promptTokens + image, s.typicalOutputTokens) *
          (1 + s.typicalCorrectionRate) +
        (seen.briefChars ? brief(seen.briefChars, s.typicalCharsPerToken) : 0);
      worst +=
        call(worstPrompt + image, s.maxTokens) *
          s.maxAttempts *
          (1 + s.transientRetries) +
        (seen.briefChars
          ? brief(seen.briefChars, s.worstCharsPerToken) *
            (1 + s.transientRetries)
          : 0);
    }
    typical *= reps;
    worst *= reps;
    typicalAll += typical;
    worstAll += worst;
    rows.push(
      `${setup.label.padEnd(22)} ${corpus.cases.length} cases × ${reps} rep: typical $${typical.toFixed(2)}, worst $${worst.toFixed(2)}`,
    );
  }
  console.log(
    `Acceptance corpus v${corpus.version}, builds only (no runtime repairs):`,
  );
  for (const row of rows) console.log(`  ${row}`);
  console.log(
    `  All arms: typical $${typicalAll.toFixed(2)}, worst $${worstAll.toFixed(2)}`,
  );
  console.log(
    `Prices: the plan table (${setups.map((x) => knownPrice(x.model)?.checkedAt ?? "?").join(", ")}); a paid run must read live prices first.`,
  );
}

if (
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].split("/").pop()!)
) {
  const main = flag("plan") ? plan : flag("dry") ? dryRun : null;
  if (!main) {
    console.error(
      "Use --dry (free, fake model) or --plan (cost estimate, no calls). Paid runs need Bryan's approval and aren't wired here.",
    );
    process.exit(1);
  }
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
