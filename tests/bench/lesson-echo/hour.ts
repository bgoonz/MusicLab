/**
 * An hour's lesson, drawn from the checks detect.ts measured: how often it would say "leak" with none, and how
 * soon with one. `npx tsx tests/bench/lesson-echo/hour.ts` after detect.ts with and without NONE=1 and ONLY=synth.
 * Drawn at random, so a rare agreement of delays shows that 24 s of sound can't.
 */
import { existsSync, readFileSync } from "node:fs";
import {
  EchoVerdict,
  type EchoCheck,
} from "../../../apps/web/src/live/echo/echo-match";
import { CACHE, random } from "./sounds";

type Row = EchoCheck & {
  seed: number;
  leak: boolean;
  from: string;
  over: string;
  level: number | null;
  found: number;
};
const rows = ["detect-4s", "detect-none-4s", "detectsynth-4s"]
  .map((name) => `${CACHE}/${name}.jsonl`)
  .filter(existsSync)
  .flatMap((file) => readFileSync(file, "utf8").trim().split("\n"))
  .map((line) => JSON.parse(line) as Row);
function groupBy<T>(all: T[], key: (each: T) => string) {
  const out = new Map<string, T[]>();
  for (const each of all)
    out.set(key(each), [...(out.get(key(each)) ?? []), each]);
  return out;
}
const LESSONS = 1000;
const r = random(1);

/** How far Chromium moved the delay from check to check in a real call (s): mostly 1 or 2 ms, now and then a block. */
const wander = () =>
  (r() - 0.5) * 0.003 + (r() < 0.2 ? (r() < 0.5 ? -0.01 : 0.01) : 0);
/** Seconds until it says so, or null; pauses as in useEchoWatch.ts. */
function lesson(pool: Row[], most: number) {
  const verdict = new EchoVerdict();
  for (let at = 5; at < most; ) {
    const row = pool[Math.floor(r() * pool.length)]!;
    at += 5;
    if (verdict.add({ ...row, delay: row.found + wander() }, at)) return at;
    at += verdict.suspicious ? 1 : 20;
  }
  return null;
}

const none = groupBy(
  rows.filter((row) => !row.leak && row.over !== "the same file"),
  (row) => `${row.from} | ${row.over.replace(/,? -?[\d.]+$/, "")}`,
);
console.log(`No leak: of ${LESSONS} hours, how many said "leak" at least once`);
console.table(
  [...none].map(([scene, pool]) => ({
    scene,
    checks: pool.length,
    wrong: Array.from({ length: LESSONS }, () => lesson(pool, 3600)).filter(
      (at) => at !== null,
    ).length,
  })),
);

const leaks = groupBy(
  rows.filter((row) => row.leak),
  (row) =>
    `${row.level} dB, ${row.over === "nothing" ? "nobody" : "both"} playing`,
);
console.log("A leak: noticed within, of lessons where it goes on");
console.table(
  [...leaks].map(([scene, all]) => {
    // Each lesson keeps its own instruments, room and delay.
    const pools = [
      ...groupBy(all, (row) => `${row.seed} ${row.from} ${row.over}`).values(),
    ];
    const times = Array.from({ length: LESSONS }, (_, i) =>
      lesson(pools[i % pools.length]!, 3600),
    );
    const within = (s: number) =>
      `${Math.round((100 * times.filter((at) => at !== null && at <= s).length) / LESSONS)}%`;
    return {
      scene,
      "1 min": within(60),
      "5 min": within(300),
      "20 min": within(1200),
      "1 hour": within(3600),
    };
  }),
);
