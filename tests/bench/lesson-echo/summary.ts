/** `npx tsx tests/bench/lesson-echo/summary.ts <file.jsonl>`: what detect.ts found, per kind of scene. */
import { readFileSync } from "node:fs";
import {
  EchoVerdict,
  LIMIT,
  type EchoCheck,
} from "../../../apps/web/src/live/echo/echo-match";

type Row = EchoCheck & {
  seed: number;
  leak: boolean;
  from: string;
  over: string;
  level: number | null;
  found: number;
  ms: number;
};
const rows = readFileSync(process.argv[2]!, "utf8")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l) as Row);
/** Whether its checks, one after the other, would have shown the notice. */
function told(checks: Row[]) {
  const verdict = new EchoVerdict();
  return checks.some((r, i) => verdict.add({ ...r, delay: r.found }, i * 5));
}
const groups = new Map<string, Row[]>();
for (const r of rows) {
  const key = `${r.leak ? "LEAK" : "none"} | ${r.from} | ${r.over}${r.level === null ? "" : ` | ${r.level} dB`}`;
  groups.set(key, [...(groups.get(key) ?? []), r]);
}
console.table(
  [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([scene, all]) => {
      const heard = all.filter((r) => !r.quiet);
      const clear = heard.map((r) => r.clear).sort((a, b) => a - b);
      const lessons = new Map<string, Row[]>();
      for (const r of all) {
        const key = `${r.seed}/${r.over}/${r.level}`;
        lessons.set(key, [...(lessons.get(key) ?? []), r]);
      }
      const hits = heard.filter((r) => r.clear >= LIMIT && !r.theirs);
      return {
        scene,
        checks: heard.length,
        median: clear[clear.length >> 1],
        most: clear.at(-1),
        "over the limit": hits.length,
        "right delay": hits.filter(
          (r) => r.leak && Math.abs(r.found - r.delay) < 0.005,
        ).length,
        "lessons told": `${[...lessons.values()].filter(told).length}/${lessons.size}`,
      };
    }),
);
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
console.log("ms a check: median", ms[ms.length >> 1], "most", ms.at(-1));
