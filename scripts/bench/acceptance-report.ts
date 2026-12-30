// Counts from graded acceptance results (tests/acceptance/README.md): whether the grader matched every
// case, how many tools passed the probes and the musician's review, first pass and repaired apart, and
// what wasn't covered. Reads files only; calls nothing.
//
//   npx tsx scripts/bench/acceptance-report.ts --graded <ACCEPTANCE_OUT dir>              fixture validation
//   npx tsx scripts/bench/acceptance-report.ts --graded <dir> --run <run.json>[,<repair-run.json>] \
//     [--reviews <answers.json>] [--out <file.md>]                                   a benchmark run
import { readFileSync, writeFileSync } from "node:fs";
import {
  readCorpus,
  readGraded,
  type AcceptanceRun,
  type Graded,
} from "./acceptance-bench";
import {
  answersByLabel,
  buildPacket,
  scoreReviews,
  type Reviewed,
} from "./acceptance-review";

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

type Verdict = "pass" | { fails: string[] };
interface Fixture {
  case: string;
  template?: string;
  file?: string;
  projects?: string[];
  verdict: Verdict;
}

const passed = (g: Graded) => g.fails.length === 0;
const notJudged = (g: Graded) =>
  g.checks.filter((k) => k.pass === null).map((k) => k.id);
const browsers = (graded: Graded[]) =>
  [...new Set(graded.map((g) => g.browser ?? "chromium"))].sort();

/** Fixture validation: each fixture's grading against its expected verdict in corpus.json. */
export function validation(graded: Graded[], fixtures: Fixture[]) {
  const lines: string[] = [];
  const rows: string[] = [];
  let mismatches = 0;
  for (const browser of browsers(graded)) {
    const mine = graded.filter((g) => (g.browser ?? "chromium") === browser);
    let expected = 0;
    let ok = 0;
    for (const f of fixtures) {
      if (f.projects && !f.projects.includes(browser)) continue;
      expected++;
      const label = `${f.case}: ${f.template ?? f.file!.split("/").pop()}`;
      const g = mine.find((x) => x.tool === label);
      const good =
        !!g &&
        (f.verdict === "pass"
          ? !g.checks.some((k) => k.pass === false)
          : f.verdict.fails.every((id) => g.fails.includes(id)));
      if (good) ok++;
      else {
        mismatches++;
        lines.push(
          `- ${browser}, ${label}: expected ${f.verdict === "pass" ? "pass" : `fails ${f.verdict.fails.join(", ")}`}, got ${g ? g.fails.join(", ") || "pass" : "no result"}`,
        );
      }
    }
    rows.push(`| ${browser} | ${expected} | ${ok} |`);
  }
  return {
    mismatches,
    text: [
      "| Browser | Fixtures | Graded as expected |",
      "| --- | --- | --- |",
      ...rows,
      ...(lines.length ? ["", ...lines] : []),
    ].join("\n"),
  };
}

/** Did the grader match every case of the run, in every browser? A dry tool must fail at start. */
export function matching(graded: Graded[], runs: AcceptanceRun[]) {
  const lines: string[] = [];
  let problems = 0;
  for (const run of runs) {
    const mine = graded.filter((g) => g.bench?.run === run.id);
    const built = new Set(
      run.results
        .filter((r) => r.tool)
        .map((r) => `${r.promptId}--${r.setupId}`),
    );
    for (const browser of browsers(mine.length ? mine : graded)) {
      const here = mine.filter((g) => (g.browser ?? "chromium") === browser);
      const missing = [...built].filter(
        (id) =>
          !here.some((g) => `${g.bench?.promptId}--${g.bench?.setupId}` === id),
      );
      const wrongCase = here.filter((g) => g.case !== g.bench?.promptId);
      // A dry run's placeholder must be graded as the broken tool it is: refused, or failing at start
      // (or, for the repair case, at the settings it dropped).
      const dryMiss = run.dry
        ? here.filter(
            (g) =>
              !["load", "start", "preserved"].some((id) =>
                g.fails.includes(id),
              ),
          )
        : [];
      problems += missing.length + wrongCase.length + dryMiss.length;
      lines.push(
        `- ${run.id}, ${browser}: ${here.length} graded of ${built.size} built (set: ${run.set.length} cases)` +
          (missing.length ? `; not graded: ${missing.join(", ")}` : "") +
          (wrongCase.length
            ? `; graded as the wrong case: ${wrongCase.map((g) => g.tool).join(", ")}`
            : "") +
          (run.dry
            ? dryMiss.length
              ? `; dry tools that didn't fail where a placeholder must: ${dryMiss.map((g) => g.tool).join(", ")}`
              : "; every dry placeholder failed where it must"
            : ""),
      );
      const unbuilt = run.set.filter(
        (id) => !run.results.some((r) => r.promptId === id && r.tool),
      );
      if (unbuilt.length) {
        problems += unbuilt.length;
        lines.push(`  - built nothing for: ${unbuilt.join(", ")}`);
      }
    }
  }
  return { problems, text: lines.join("\n") };
}

/**
 * Counts, first pass and repaired apart: one table by step, arm and browser, one by case and step (all
 * arms and browsers). A tool "works" when it passed every probe and a musician judged it right.
 */
export function counts(
  graded: Graded[],
  runs: AcceptanceRun[],
  reviewed: Reviewed[],
) {
  const review = new Map(reviewed.map((r) => [r.tool, r]));
  const costOf = (g: Graded) => {
    const run = runs.find((r) => r.id === g.bench?.run);
    const result = run?.results.find(
      (r) => r.promptId === g.bench?.promptId && r.setupId === g.bench?.setupId,
    );
    return { dry: run?.dry ?? false, cost: result?.usage?.cost ?? null };
  };
  const bench = graded.filter((g) => g.bench);
  const step = (g: Graded) => g.bench!.step ?? "first_pass";
  const table = (heads: string[], keyOf: (g: Graded) => string[]) => {
    const groups = new Map<string, Graded[]>();
    for (const g of bench) {
      const key = keyOf(g).join("|");
      groups.set(key, [...(groups.get(key) ?? []), g]);
    }
    const rows = [...groups.entries()]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, list]) => {
        const probe = list.filter(passed).length;
        const reviews = list.map((g) => review.get(g.tool)?.musical ?? null);
        const judged = reviews.filter((r) => r !== null).length;
        const musical = reviews.filter((r) => r === true).length;
        const works = list.filter(
          (g, i) => passed(g) && reviews[i] === true,
        ).length;
        const gaps = [...new Set(list.flatMap(notJudged))];
        const costs = list.map(costOf);
        const known = costs.every((x) => x.cost !== null);
        const total = costs.reduce((sum, x) => sum + (x.cost ?? 0), 0);
        const cost = costs.some((x) => x.dry)
          ? "dry ($0)"
          : known && works
            ? `$${(total / works).toFixed(2)}`
            : "unknown";
        const failsAt = [...new Set(list.flatMap((g) => g.fails))].sort();
        return `| ${key.split("|").join(" | ")} | ${list.length} | ${probe} | ${failsAt.join(", ") || "-"} | ${judged ? `${musical}/${judged}` : "unreviewed"} | ${works} | ${gaps.join(", ") || "-"} | ${cost} |`;
      });
    return [
      `| ${heads.join(" | ")} | Graded | Probes passed | Failed checks | Musically right (reviewed) | Works (both) | Not judged by probes | Cost per working tool |`,
      `| ${heads.map(() => "---").join(" | ")} | --- | --- | --- | --- | --- | --- | --- |`,
      ...rows,
    ].join("\n");
  };
  return [
    table(["Step", "Arm", "Browser"], (g) => [
      step(g),
      g.bench!.setupId,
      g.browser ?? "chromium",
    ]),
    "",
    table(["Case", "Step"], (g) => [g.case, step(g)]),
  ].join("\n");
}

/** What no result covered: cases never graded, checks never judged, tools nobody reviewed. */
export function coverage(graded: Graded[], reviewed: Reviewed[]) {
  const corpus = readCorpus();
  const lines: string[] = [];
  const casesGraded = new Set(graded.map((g) => g.case));
  const none = corpus.cases
    .filter((c) => !casesGraded.has(c.id))
    .map((c) => c.id);
  if (none.length)
    lines.push(`- Cases with no graded tool: ${none.join(", ")}.`);
  const nulls = new Map<string, number>();
  for (const g of graded)
    for (const id of notJudged(g))
      nulls.set(`${g.case}/${id}`, (nulls.get(`${g.case}/${id}`) ?? 0) + 1);
  if (nulls.size)
    lines.push(
      `- Checks a probe couldn't judge: ${[...nulls].map(([k, n]) => `${k} (${n})`).join(", ")}.`,
    );
  const tools = new Set(graded.map((g) => g.tool));
  const unreviewed = [...tools].filter(
    (t) => !reviewed.some((r) => r.tool === t && r.musical !== null),
  );
  lines.push(
    `- Musical review: ${tools.size - unreviewed.length} of ${tools.size} tools have a decided review${
      reviewed.some((r) => r.disputed)
        ? `; disputed: ${reviewed
            .filter((r) => r.disputed)
            .map((r) => r.tool)
            .join(", ")}`
        : ""
    }.`,
  );
  return lines.join("\n");
}

function main() {
  const dir = argument("graded");
  if (!dir)
    throw new Error("--graded <dir> is required (ACCEPTANCE_OUT of the run).");
  const graded = readGraded(dir);
  const corpus = JSON.parse(
    readFileSync(
      new URL("../../tests/acceptance/corpus.json", import.meta.url),
      "utf8",
    ),
  ) as {
    version: number;
    cases: { id: string; prompt: string; reviewer: string[] }[];
    fixtures: Fixture[];
  };
  const runs = (argument("run")?.split(",") ?? []).map(
    (f) => JSON.parse(readFileSync(f, "utf8")) as AcceptanceRun,
  );
  const reviewsFile = argument("reviews");
  let reviewed: Reviewed[] = [];
  if (reviewsFile) {
    const answers = JSON.parse(readFileSync(reviewsFile, "utf8")) as {
      answers: Parameters<typeof answersByLabel>[1];
    };
    const { packet, key } = buildPacket(
      graded,
      corpus.cases,
      argument("seed") ?? "report",
    );
    reviewed = scoreReviews(packet, key, answersByLabel(key, answers.answers));
  }
  const versions = [...new Set(graded.map((g) => g.corpus))];
  const out: string[] = [
    `Corpus v${versions.join(", v")} (current v${corpus.version}); ${graded.length} graded results in ${browsers(graded).join(", ")}.`,
  ];
  if (versions.length > 1)
    out.push(
      "**Mixed corpus versions: compare results only within one version.**",
    );
  let failed = false;
  if (!runs.length) {
    const v = validation(graded, corpus.fixtures);
    failed = v.mismatches > 0;
    out.push("", "## Probe validation (fixtures)", "", v.text);
    if (reviewed.length)
      out.push(
        "",
        "## Musical review of fixtures",
        "",
        ...reviewed
          .filter((r) => r.reviewers > 0)
          .map(
            (r) =>
              `- ${r.tool}: ${r.musical === null ? (r.disputed ? "disputed" : "undecided") : r.musical ? "right" : "wrong"} (${r.reviewers} reviewer${r.reviewers === 1 ? "" : "s"})`,
          ),
      );
  } else {
    const m = matching(graded, runs);
    failed = m.problems > 0;
    out.push(
      "",
      "## Did the grader match every case?",
      "",
      m.text,
      "",
      "## Counts",
      "",
      counts(graded, runs, reviewed),
    );
  }
  out.push("", "## Missing coverage", "", coverage(graded, reviewed));
  const text = out.join("\n");
  const file = argument("out");
  if (file) writeFileSync(file, `${text}\n`);
  console.log(text);
  if (failed) process.exitCode = 1;
}

if (
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].split("/").pop()!)
)
  main();
