/**
 * Scores a reader's answers to the test set:
 *   npx tsx tests/bench/lesson-pictures/trial.ts                      the saved stand-in answers, made up by hand
 *   npx tsx tests/bench/lesson-pictures/trial.ts --answers <folder>   <name>.json for each page, as files.ts says
 * It asks no AI. Asking one goes through ask.ts, which refuses without both of these, and has no reader yet:
 *   --ask <model> --yes-spend-money --limit <dollars, at most 5>
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { askModel } from "./ask";
import { names, pictureOf, savedAnswer, STAND_INS } from "./files";
import { scoreSet } from "./run";
import type { Score, Tally } from "./score";
import { judge } from "./targets";

const { values } = parseArgs({
  options: {
    answers: { type: "string" },
    ask: { type: "string" },
    "yes-spend-money": { type: "boolean", default: false },
    limit: { type: "string" },
  },
});
const folder = values.answers ? resolve(values.answers) : STAND_INS;

if (values.ask) {
  if (!values.answers)
    throw new Error("--ask needs --answers <folder>, to save what comes back");
  let spentUsd = 0;
  for (const name of names) {
    if (savedAnswer(folder, name)) continue;
    const { reading, seconds, usd } = await askModel(
      // Ten cents: twice the price the investigation worked out for a picture, and a little.
      { model: values.ask, picture: pictureOf(name), mostUsd: 0.1 },
      {
        go: values["yes-spend-money"],
        limitUsd: Number(values.limit),
        spentUsd,
      },
    );
    spentUsd += usd;
    mkdirSync(folder, { recursive: true });
    const saved = { model: values.ask, seconds, usd, reading };
    writeFileSync(
      join(folder, `${name}.json`),
      JSON.stringify(saved, null, 2) + "\n",
    );
  }
}

const COLUMNS: [string, (t: Tally) => number][] = [
  ["on page", (t) => t.onPage],
  ["right", (t) => t.right],
  ["(marked)", (t) => t.needlessMark],
  ["wrong+marked", (t) => t.wrongMarked],
  ["WRONG UNSAID", (t) => t.wrongSilent + t.inventedSilent],
  ["missing", (t) => t.missing],
  ["as picture", (t) => t.asPicture],
  ["invented", (t) => t.invented],
];
function table(score: Score) {
  const row = (cells: (string | number)[]) =>
    cells
      .map((c, i) =>
        i
          ? String(c).padStart(COLUMNS[i - 1]![0].length)
          : String(c).padEnd(11),
      )
      .join("  ");
  return [
    row(["", ...COLUMNS.map(([name]) => name)]),
    ...Object.entries(score.kinds).map(([kind, tally]) =>
      row([kind, ...COLUMNS.map(([, of]) => of(tally))]),
    ),
  ].join("\n");
}

const set = scoreSet(names, (name) => savedAnswer(folder, name));
console.log(`Answers: ${folder}\n`);
if (set.unanswered.length)
  console.log(`No answer saved for: ${set.unanswered.join(", ")}\n`);
if (!set.pages.length) process.exit(1);

console.log("With our checks, as a musician would see it\n");
console.log(table(set.checked));
console.log("\nBy the reader's own word alone\n");
console.log(table(set.own));

console.log("\nPage by page, with our checks");
for (const { name, score } of set.pages) {
  const { remarks, mustNot } = score.checked;
  const back = mustNot.filter((m) => m.found);
  const fine = !score.unusable && !remarks.length && !back.length;
  console.log(`\n${name}${fine ? ": all right" : ""}`);
  if (score.unusable) console.log("  the answer doesn't fit the format");
  for (const { kind, outcome, want, got } of remarks)
    console.log(
      `  ${outcome}: ${kind}${want ? `, page "${want}"` : ""}${got ? `, answer "${got}"` : ""}`,
    );
  for (const { code, what } of score.problems)
    console.log(`  our check: ${code} (${what})`);
  for (const { why, text } of back)
    console.log(`  came back, ${why}: "${text}"`);
}

console.log("\nGood enough to switch on?");
for (const v of judge(set.checked)) {
  const goal = v.oneIn === null ? "none" : `at most 1 in ${v.oneIn}`;
  const verdict = !v.met ? "NO" : v.tooFew ? "yes, but too few to tell" : "yes";
  console.log(`  ${v.what}: ${v.count} of ${v.of} (${goal}): ${verdict}`);
}
const at = (share: number) =>
  set.seconds[Math.ceil(set.seconds.length * share) - 1]!;
console.log(
  `  Time: half within ${at(0.5)} s (20), nine in ten within ${at(0.9)} s (45)`,
);
console.log(`  Cost: $${set.usd.toFixed(2)}`);
