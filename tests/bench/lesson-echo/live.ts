/**
 * Live removal, simulated: what is left of the echo, and what it does to the playing, for a linear canceller
 * (canceller.ts) and WebRTC's own (aec3.py). `AEC3=<python with livekit> npx tsx tests/bench/lesson-echo/live.ts`
 *
 * Both halves of the microphone's sound are known, so "echo" is measured where nobody plays and "harm" is
 * the difference from the playing alone (which counts the echo left in it too), over the last 12 of 20 s.
 */
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { fft } from "../../../apps/web/src/sandbox/looper-fft";
import { cancel } from "./canceller";
import * as S from "./sounds";

const run = promisify(execFile);
const LONG = 20;
const n = LONG * S.RATE;
const dir = mkdtempSync(join(tmpdir(), "lesson-echo-"));
const bytes = (x: Float32Array) =>
  new Uint8Array(x.buffer, x.byteOffset, x.byteLength);

let files = 0;
async function browser(
  mic: Float32Array,
  played: Float32Array,
  filters: boolean,
) {
  const [a, b, c] = ["m", "p", "o"].map((k) => join(dir, `${files}-${k}`)) as [
    string,
    string,
    string,
  ];
  files++;
  writeFileSync(a, bytes(mic));
  writeFileSync(b, bytes(played));
  await run(process.env.AEC3!, [
    new URL("./aec3.py", import.meta.url).pathname,
    a,
    b,
    c,
    ...(filters ? ["filters"] : []),
  ]);
  return new Float32Array(new Uint8Array(readFileSync(c)).buffer);
}

const power = (x: Float32Array) => S.rms(x.subarray(8 * S.RATE)) ** 2;
const ratio = (a: number, b: number) =>
  10 * Math.log10((a + 1e-14) / (b + 1e-14));
/**
 * How far under the playing the change to it is (dB), by loudness in each short moment and band, so a filter
 * bank's harmless shift of phase doesn't count; and how much of the playing's loudness was lost where it sounds.
 */
function harm(out: Float32Array, clean: Float32Array) {
  let [best, shift] = [0, 0];
  for (let d = 0; d <= 960; d += 2) {
    let xy = 0;
    for (let i = 8 * S.RATE; i < n - 960; i += 7) xy += out[i + d]! * clean[i]!;
    if (xy > best) [best, shift] = [xy, d];
  }
  const size = 2048;
  let [change, whole, kept] = [0, 0, 0];
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let at = 8 * S.RATE; at + size + 960 < n; at += size / 2) {
    for (let i = 0; i < size; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
      re[i] = clean[at + i]! * w;
      im[i] = out[at + shift + i]! * w;
    }
    fft(re, im);
    for (let k = 4; k < size / 2; k++) {
      const c = Math.hypot(re[k]! + re[size - k]!, im[k]! - im[size - k]!) / 2;
      const o = Math.hypot(im[k]! + im[size - k]!, re[size - k]! - re[k]!) / 2;
      change += (o - c) ** 2;
      whole += c * c;
      kept += Math.min(o, c) ** 2;
    }
  }
  return { under: ratio(whole, change), level: ratio(kept, whole) };
}

const notes = S.phrase(4, LONG);
const held = Array.from({ length: 5 }, (_, i) => ({
  at: i * 4 + 0.2,
  midi: [60, 64, 62, 67, 60][i]!,
  seconds: 3.7,
}));
const quiet = S.hush(1, n, -65);
/** `echo`: only the echo itself, from many instruments, with nobody playing. */
const echo = process.argv.includes("echo");
const remotes: Record<string, Float32Array> = {
  tune: S.at(S.play("piano", notes, LONG), -20),
  speech: S.at(S.speech(1, LONG), -22),
  silence: S.hush(3, n, -60),
};
if (echo)
  for (const [i, name] of [
    "flute",
    "nylon-guitar",
    "alto-sax",
    "cello",
    "violin",
    "steel-guitar",
  ].entries())
    remotes[name] = S.at(
      S.play(
        name,
        name.includes("guitar") ? S.chords(i, LONG) : S.phrase(i + 20, LONG),
        LONG,
      ),
      -20,
    );
const mines: Record<string, Float32Array | null> = {
  nobody: null,
  "held notes": S.at(S.play("organ", held, LONG), -20),
  "another part": S.at(
    S.play("nylon-guitar", S.phrase(9, LONG, 52), LONG),
    -20,
  ),
  unison: S.at(S.play("alto-sax", S.byHand(notes, 2, 0.02), LONG), -20),
  "same instrument, unison": S.at(
    S.play("piano", S.byHand(notes, 2, 0.012), LONG),
    -20,
  ),
};
/** `settled`: nobody plays for the first 8 s, so the filter learns the echo undisturbed (its best case). */
const settled = process.argv.includes("settled");
if (settled)
  for (const mine of Object.values(mines)) mine?.fill(0, 0, 8 * S.RATE);
const conditions: Record<string, Partial<S.Leak> & { level: number }> = {
  "easy: clean speaker, one clock": {
    delay: 0.04,
    bent: 0,
    drift: 0,
    level: -6,
  },
  "laptop: distorts, one clock": {
    delay: 0.04,
    bent: 0.6,
    drift: 0,
    level: -6,
  },
  "USB mic: distorts, clocks 60 ppm apart": {
    delay: 0.04,
    bent: 0.6,
    drift: 60,
    level: -6,
  },
  "Bluetooth speaker: 220 ms, 100 ppm": {
    delay: 0.22,
    bent: 0.6,
    drift: 100,
    level: -6,
  },
  "headphones: no leak": { delay: 0.04, level: -200 },
};

const jobs: (() => Promise<void>)[] = [];
const rows: object[] = [];
for (const [remote, x] of Object.entries(remotes))
  for (const [condition, { level, ...path }] of Object.entries(conditions)) {
    const played = S.opus(x);
    const e = S.leak(played, { seed: 7, delay: 0.04, ...path }).map(
      (v) => v * S.db(level),
    );
    for (const [over, mine] of Object.entries(mines)) {
      if (echo && mine) continue;
      if (settled && (!mine || remote === "silence")) continue;
      if (remote === "silence" && condition !== "headphones: no leak") continue;
      if (!mine && condition === "headphones: no leak") continue;
      if (remote === "speech" && over.includes("unison")) continue;
      jobs.push(async () => {
        const clean = mine ? S.mix(mine, quiet) : quiet;
        const mic = S.mix(clean, e);
        const ways: Record<string, Float32Array> = {
          today: mic,
          linear: cancel(mic, played, { delay: path.delay! > 0.1 ? 8640 : 0 }),
        };
        ways["linear, gentle"] = cancel(mic, played, {
          delay: path.delay! > 0.1 ? 8640 : 0,
          step: 0.1,
        });
        if (process.env.AEC3) {
          ways["browser AEC"] = await browser(mic, played, false);
          ways["music mode off"] = await browser(mic, played, true);
        }
        const row: Record<string, unknown> = { remote, condition, over };
        for (const [way, out] of Object.entries(ways)) {
          if (!mine) row[way] = +ratio(power(e), power(out)).toFixed(1);
          else {
            const h = harm(out, clean);
            row[way] = `${h.under.toFixed(1)} (${h.level.toFixed(1)})`;
          }
        }
        rows.push(row);
      });
    }
  }
const next = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await job();
};
await Promise.all([next(), next(), next(), next()]);
rmSync(dir, { recursive: true });
rows.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
console.log(
  "Nobody playing: dB of echo taken out. Otherwise: how far (dB) the difference is under the playing (and how much of it was lost).",
);
console.table(rows);
