/**
 * Cleaning a lesson's recording afterwards with the Looper's removal, if it had kept the two people's sound
 * apart: `npx tsx tests/bench/lesson-echo/recording.ts` (SHARD=0..2 for a third of it each), or `... cost` for time and memory by length.
 * KNOWN=1: as if the delay were known from clearer moments of the lesson, the best it could do.
 * The parts of the Looper's cleaning are used one by one, because `cleanTake` treats a take as a loop: it
 * joins its end to its start and moves it into time.
 */
import {
  findLoop,
  fitEcho,
  followDelay,
  followed,
} from "../../../apps/web/src/sandbox/looper/looper-bleed";
import { suppressResidual } from "../../../apps/web/src/sandbox/looper/looper-dsp";
import { harm, ratio } from "./measure";
import * as S from "./sounds";

/** `delay` (s): already known from clearer moments of the same lesson, so only its neighbourhood is searched. */
function clean(mic: Float32Array, played: Float32Array, delay?: number) {
  const found =
    delay === undefined
      ? findLoop(mic, played, S.RATE)
      : followDelay(mic, played, S.RATE, {
          earliest: delay - 0.03,
          latest: delay + 0.03,
        });
  // As the Looper has it: nothing is touched unless the echo is clearly there.
  if (!found || (delay === undefined && !found.sure))
    return { found, fitted: mic, both: mic };
  const echo = fitEcho(mic, followed(mic, played, S.RATE, found), S.RATE, {
    silentBefore: true,
  });
  const fitted = mic.map((v, i) => v - echo[i]!);
  const rest = suppressResidual(fitted, echo, S.RATE);
  return { found, fitted, both: rest?.data ?? fitted };
}

if (process.argv.includes("cost")) {
  for (const seconds of [15, 30, 60, 120]) {
    const n = seconds * S.RATE;
    const played = S.at(S.play("piano", S.phrase(4, seconds), seconds), -20);
    const mic = S.mix(
      S.leak(played, { seed: 7, delay: 0.08, bent: 0.6 }).map((v) => v * 0.3),
      S.at(S.play("nylon-guitar", S.phrase(9, seconds, 52), seconds), -20),
      S.hush(1, n, -65),
    );
    const start = performance.now();
    clean(mic, played);
    const took = (performance.now() - start) / 1000;
    console.log(
      `${seconds} s of sound: ${took.toFixed(1)} s, an hour ${((took * 3600) / seconds / 60).toFixed(0)} min; most memory so far ${Math.round(process.resourceUsage().maxRSS / 1024)} MB`,
    );
  }
  process.exit();
}

const LONG = 20;
const n = LONG * S.RATE;
const shard = process.env.SHARD === undefined ? -1 : Number(process.env.SHARD);
const quiet = S.hush(1, n, -65);
const paths: Record<string, Partial<S.Leak> | null> = {
  "laptop, one clock": { delay: 0.08, bent: 0.6 },
  "Bluetooth speaker, clocks 100 ppm apart": {
    delay: 0.22,
    bent: 0.6,
    drift: 100,
  },
  "no leak": null,
};
const rows: Record<string, unknown>[] = [];
let job = 0;
for (const seed of [4, 11]) {
  const notes = S.phrase(seed, LONG);
  const mines: Record<string, Float32Array | null> = {
    nobody: null,
    "another part": S.at(
      S.play("nylon-guitar", S.phrase(seed + 5, LONG, 52), LONG),
      -20,
    ),
    "same notes": S.at(
      S.play("alto-sax", S.byHand(notes, seed, 0.02), LONG),
      -20,
    ),
    "same notes, same instrument": S.at(
      S.play("piano", S.byHand(notes, seed, 0.012), LONG),
      -20,
    ),
  };
  const remotes = {
    tune: S.at(S.play("piano", notes, LONG), -20),
    speech: S.at(S.speech(seed, LONG), -22),
  };
  for (const [from, x] of Object.entries(remotes)) {
    const played = S.opus(x);
    for (const [path, way] of Object.entries(paths))
      for (const level of way ? [-10, -25] : [0])
        for (const [over, mine] of Object.entries(mines)) {
          if (from === "speech" && over.startsWith("same")) continue;
          if (!way && !mine) continue;
          if (shard >= 0 && job++ % 3 !== shard) continue;
          const echo = way
            ? S.leak(played, { seed: 7, delay: 0.08, ...way }).map(
                (v) => v * S.db(level),
              )
            : new Float32Array(n);
          const alone = mine ? S.mix(mine, quiet) : quiet;
          const mic = S.mix(alone, echo);
          const { found, fitted, both } = clean(
            mic,
            played,
            process.env.KNOWN ? (way?.delay ?? 0.08) : undefined,
          );
          const show = (out: Float32Array) => {
            if (!mine)
              return ratio(S.rms(echo) ** 2, S.rms(out) ** 2).toFixed(1);
            const h = harm(out, alone);
            return `${h.under.toFixed(1)} (${h.level.toFixed(1)})`;
          };
          rows.push({
            seed,
            from,
            path,
            level,
            over,
            found: found?.sure ?? false,
            ms: found && Math.round((1000 * found.delay) / S.RATE),
            before: show(mic),
            fitted: show(fitted),
            both: show(both),
          });
        }
  }
}
console.log(
  "Nobody playing: dB of echo taken out. Otherwise: how far (dB) the difference is under the playing (and how much of it was lost).",
);
console.table(rows);
