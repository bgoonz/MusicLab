/** The sound check before a lesson: is the test sound told from no test sound? `npx tsx tests/bench/lesson-echo/check.ts` */
import { checkEcho } from "../../../apps/web/src/live/echo/echo-match";
import {
  TEST_LISTEN_S,
  testSound,
} from "../../../apps/web/src/live/mic-and-camera/test-sound";
import * as S from "./sounds";

const n = Math.round(TEST_LISTEN_S * S.RATE);
const played = new Float32Array(n);
played.set(testSound(S.RATE));
const table = [];
for (const over of ["quiet room", "talking", "playing", "synth"])
  for (const level of [null, 0, -10, -20, -30, -40]) {
    const clear: number[] = [];
    let right = 0;
    for (let seed = 0; seed < 12; seed++) {
      const all =
        over === "talking"
          ? S.speech(seed, 12)
          : over === "synth"
            ? S.synth(S.phrase(seed, 12), 12)
            : S.play(
                ["flute", "piano", "cello", "nylon-guitar"][seed % 4]!,
                S.phrase(seed, 12),
                12,
              );
      const mine =
        over === "quiet room"
          ? new Float32Array(n)
          : S.at(all.slice(3 * S.RATE, 3 * S.RATE + n), -26);
      const delay = [0.03, 0.08, 0.2, 0.35, 0.5][seed % 5]!;
      const came = S.leak(played, { seed, delay, bent: (seed % 3) / 2 }).map(
        (v) => (level === null ? 0 : v * S.db(level)),
      );
      const check = checkEcho(
        S.mix(came, mine, S.hush(seed, n, -62)),
        played,
        S.RATE,
      );
      clear.push(check.clear);
      if (Math.abs(check.delay - delay) < 0.004) right++;
    }
    clear.sort((a, b) => a - b);
    table.push({
      over,
      "leak (dB)": level ?? "none",
      least: +clear[0]!.toFixed(1),
      median: +clear[6]!.toFixed(1),
      most: +clear[11]!.toFixed(1),
      "right delay": right,
    });
  }
console.table(table);
