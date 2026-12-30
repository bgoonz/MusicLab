import { expect, test } from "@playwright/test";
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MUTE_SCRIPT } from "../mute";
import {
  LoadError,
  PROBES,
  fakeMicrophone,
  fitsCheck,
  loadTool,
  reload,
  stubMidi,
  type Expect,
  type ProbeResult,
} from "./probes";

/**
 * Runs the acceptance corpus's probes (README.md here). With no variables it validates the probes on
 * the corpus's fixtures: existing templates must pass, known-bad tools must fail at the named check,
 * and the benchmark's dry-run tool must fail. With ACCEPTANCE_TOOLS or ACCEPTANCE_BENCH it grades those
 * tools instead and only records results (ACCEPTANCE_STRICT=1 makes a failed check fail the test).
 */

interface Case {
  id: string;
  probe: string;
  prompt: string;
  expect: Expect;
}
type Verdict = "pass" | { fails: string[] } | "record";
interface Input {
  label: string;
  caseId: string;
  source: string;
  verdict: Verdict;
  /** Only in these Playwright projects; every project when absent. */
  projects?: string[];
  /** Settings saved before the probe runs (a template whose defaults differ from the case's ask). */
  seed?: Record<string, unknown>;
  /** From a benchmark run: which arm built it and whether it needed a fix (kept apart in reports). */
  bench?: { run: string; promptId: string; setupId: string; step?: string };
}
/** A benchmark run's file, as scripts/bench/benchmark.ts and scripts/bench/acceptance-bench.ts write it. */
interface BenchFile {
  id: string;
  prompts: { id: string; text: string }[];
  results: {
    promptId: string;
    setupId: string;
    step?: string;
    tool?: { manifest: unknown; html: string };
  }[];
}

const here = fileURLToPath(new URL(".", import.meta.url));
const root = join(here, "..", "..");
const corpus = JSON.parse(readFileSync(join(here, "corpus.json"), "utf8")) as {
  version: number;
  cases: Case[];
  fixtures: {
    case: string;
    template?: string;
    file?: string;
    seed?: Record<string, unknown>;
    /** Only in these Playwright projects (a phone-only check such as `fits`). */
    projects?: string[];
    verdict: Exclude<Verdict, "record">;
  }[];
};
const cases = new Map(corpus.cases.map((c) => [c.id, c]));
const out =
  process.env.ACCEPTANCE_OUT ?? join(root, "test-results", "acceptance");
const snapshot = (() => {
  try {
    return execSync("git rev-parse --short HEAD", { cwd: root })
      .toString()
      .trim();
  } catch {
    return "unknown";
  }
})();

const toolFile = (tool: { manifest: unknown; html: string }) =>
  `<script type="application/lab-manifest">${JSON.stringify(tool.manifest)}</script>\n${tool.html}`;

/** The case a tool file is for: "<case>.html" or "<case>--anything.html". */
function caseFor(name: string) {
  return cases.get(name.replace(/\.html$/, "").split("--")[0]!) ?? null;
}

/**
 * The case a benchmark result is graded as: built from the case's own prompt, by its id or its exact
 * text (`npm run bench -- --prompt "<case prompt>"`). The bench's own prompts ask for other things.
 */
function benchCase(run: BenchFile, promptId: string) {
  const text = run.prompts.find((p) => p.id === promptId)?.text;
  return (
    cases.get(promptId) ?? corpus.cases.find((k) => k.prompt === text) ?? null
  );
}

function inputs(): Input[] {
  const dir = process.env.ACCEPTANCE_TOOLS;
  const bench = process.env.ACCEPTANCE_BENCH;
  if (dir)
    return readdirSync(dir)
      .filter((f) => f.endsWith(".html"))
      .flatMap((f) => {
        const c = caseFor(f);
        return c
          ? [
              {
                label: f,
                caseId: c.id,
                source: readFileSync(join(dir, f), "utf8"),
                verdict: "record" as const,
              },
            ]
          : [];
      });
  if (bench) {
    const run = JSON.parse(readFileSync(bench, "utf8")) as BenchFile;
    return run.results.flatMap((r) => {
      const c = benchCase(run, r.promptId);
      return c && r.tool
        ? [
            {
              label: `${run.id}--${r.promptId}--${r.setupId}`,
              caseId: c.id,
              source: toolFile(r.tool),
              verdict: "record" as const,
              bench: {
                run: run.id,
                promptId: r.promptId,
                setupId: r.setupId,
                ...(r.step ? { step: r.step } : {}),
              },
            },
          ]
        : [];
    });
  }
  return corpus.fixtures.map((f) => ({
    label: `${f.case}: ${f.template ?? basename(f.file!)}`,
    caseId: f.case,
    source: readFileSync(
      f.template
        ? join(root, "templates", `${f.template}.html`)
        : join(here, f.file!),
      "utf8",
    ),
    verdict: f.verdict,
    ...(f.seed ? { seed: f.seed } : {}),
    ...(f.projects ? { projects: f.projects } : {}),
  }));
}

// WebKit has no mute switch (tests/mute.ts); the other browsers are muted by the base config.
test.beforeEach(async ({ page, browserName }) => {
  if (browserName === "webkit") await page.addInitScript(MUTE_SCRIPT);
});

for (const input of inputs()) {
  test(input.label, async ({ page }, info) => {
    test.skip(
      !!input.projects && !input.projects.includes(info.project.name),
      `Only in ${input.projects?.join(", ")}.`,
    );
    const c = cases.get(input.caseId)!;
    await stubMidi(page);
    if (typeof c.expect.hz === "number")
      await page.addInitScript(fakeMicrophone(c.expect.hz));
    let result: ProbeResult;
    try {
      const probe = await loadTool(page, input.source);
      if (input.seed) {
        await probe.eval(`lab.save(${JSON.stringify(input.seed)})`);
        await page.waitForTimeout(500);
        await reload(probe);
      }
      await fitsCheck(probe);
      await PROBES[c.probe]!(probe, c.expect);
      await probe.noErrors();
      result = await probe.result();
    } catch (error) {
      if (!(error instanceof LoadError)) throw error;
      result = {
        checks: [
          {
            id: "load",
            pass: false,
            note: `The app refused the file: ${error.message}`,
          },
        ],
        fails: ["load"],
        errors: [],
      };
    }

    mkdirSync(out, { recursive: true });
    writeFileSync(
      join(
        out,
        `${`${info.project.name}--${input.label}`.replace(/[^a-z0-9.-]+/gi, "_")}.json`,
      ),
      JSON.stringify(
        {
          corpus: corpus.version,
          snapshot,
          case: c.id,
          tool: input.label,
          browser: info.project.name,
          viewport: page.viewportSize(),
          ...(input.bench ? { bench: input.bench } : {}),
          ...result,
        },
        null,
        2,
      ),
    );
    test.info().annotations.push({
      type: "checks",
      description: result.checks
        .map(
          (k) =>
            `${k.pass === null ? "·" : k.pass ? "✓" : "✗"} ${k.id}: ${k.note}`,
        )
        .join("\n"),
    });

    if (input.verdict === "pass")
      expect(result.checks.filter((k) => k.pass === false)).toEqual([]);
    else if (input.verdict === "record") {
      if (process.env.ACCEPTANCE_STRICT) expect(result.fails).toEqual([]);
    } else
      expect(result.fails).toEqual(expect.arrayContaining(input.verdict.fails));
  });
}

/**
 * Graded benchmark runs: before any comparison, every case the run was asked to build must have been
 * matched to its corpus case and graded. A run whose prompts were edited, or whose builds all failed,
 * would otherwise compare nothing and look clean. ACCEPTANCE_EXPECT=id,id names the cases a run must
 * cover (default: every corpus case among the run's prompts).
 */
if (process.env.ACCEPTANCE_BENCH) {
  test("the grader matched every case in the benchmark run", () => {
    const run = JSON.parse(
      readFileSync(process.env.ACCEPTANCE_BENCH!, "utf8"),
    ) as BenchFile;
    const asked = run.prompts.flatMap((p) => {
      const c = benchCase(run, p.id);
      return c ? [c.id] : [];
    });
    const expected = process.env.ACCEPTANCE_EXPECT?.split(",") ?? asked;
    const graded = new Set(inputs().map((i) => i.caseId));
    const missing = expected.filter((id) => !graded.has(id));
    const unknown = expected.filter((id) => !cases.has(id));
    expect(unknown, "case ids that aren't in the corpus").toEqual([]);
    expect(missing, "cases with no graded tool in the run").toEqual([]);
  });
}
