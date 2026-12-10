import { expect, test } from "@playwright/test";
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  LoadError,
  PROBES,
  loadTool,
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
    const run = JSON.parse(readFileSync(bench, "utf8")) as {
      id: string;
      prompts: { id: string; text: string }[];
      results: {
        promptId: string;
        setupId: string;
        tool?: { manifest: unknown; html: string };
      }[];
    };
    // A result is graded only when it was built from the case's own prompt: by its id, or its exact
    // text (`npm run bench -- --prompt "<case prompt>"`). The bench's own prompts ask for other things.
    const text = new Map(run.prompts.map((p) => [p.id, p.text]));
    return run.results.flatMap((r) => {
      const c =
        cases.get(r.promptId) ??
        corpus.cases.find((k) => k.prompt === text.get(r.promptId)) ??
        null;
      return c && r.tool
        ? [
            {
              label: `${run.id}--${r.promptId}--${r.setupId}`,
              caseId: c.id,
              source: toolFile(r.tool),
              verdict: "record" as const,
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
  }));
}

for (const input of inputs()) {
  test(input.label, async ({ page }) => {
    const c = cases.get(input.caseId)!;
    await stubMidi(page);
    let result: ProbeResult;
    try {
      const probe = await loadTool(page, input.source);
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
      join(out, `${input.label.replace(/[^a-z0-9.-]+/gi, "_")}.json`),
      JSON.stringify(
        {
          corpus: corpus.version,
          snapshot,
          case: c.id,
          tool: input.label,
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
