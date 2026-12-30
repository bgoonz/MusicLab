/**
 * How often the chord chart is right on the test set (tests/fixtures/chords/): the share of time with
 * the right root and quality, Task 11 of docs/plans/template-reduction.md.
 *
 *   npx tsx scripts/bench/chord-accuracy.ts [--engine basic-pitch|features|both] [--only <id>] [--verbose] [--realism clean|room|phone]
 *
 * - majmin: root and major/minor right (C7 and Cmaj7 count as C, Am7 as Am; a sus, dim or no chord
 *   against a major or minor answer is wrong). The headline number.
 * - sevenths: root and the exact quality among maj, min, 7, maj7, m7 (a C7 answer needs C7).
 * - exact: root and the whole name (a Gm6 answer needs Gm6, a C answer must not come out as Cadd9).
 * Times are sampled every 50 ms across the written chords. "Charted" says the engine gave any chords.
 *
 * Engines:
 * - basic-pitch: today's (before Task 11) path, Basic Pitch's notes → lab.theory.chordTimeline, in
 *   90-second passages as the tool allows. Runs TensorFlow.js on the CPU: about a minute a recording.
 * - features: the chroma, bass and beat front end (apps/web/src/sandbox/chord-chart/chord-features.ts) →
 *   chordTimeline on its beat features.
 * Decoding uses macOS's afconvert, so this runs on a Mac.
 * `--realism room|phone` decodes, then degrades the audio (tests/bench/realism: detune, room, noise, and for
 * phone the band-limit, compression, clipping and an AAC round trip) before the engine hears it; the answers'
 * times move with the detune. Several fixtures are phone recordings already, so "phone" is a second pass on those.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { degradeMix, planOf } from "../../tests/bench/realism";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const FIXTURES = `${ROOT}tests/fixtures/chords/`;
const RATE = 22_050;
const WORK = join(tmpdir(), "practice-lab-chord-accuracy");

export interface Answer {
  file: string;
  title: string;
  bpm: number;
  bars: number;
  seconds: number;
  chords: { time: number; end: number; chord: string }[];
}

export interface Estimate {
  time: number;
  end: number;
  root: number;
  quality: string;
}

const ROOTS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

/** "F#m7" → { root: 6, quality: "m7" } (no slash chords in the answers). */
export function parseChord(symbol: string): { root: number; quality: string } {
  const match = /^([A-G])([b#]?)(.*)$/.exec(symbol.split("/")[0]!);
  if (!match) throw new Error(`Can't read ${symbol}`);
  const shift = match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0;
  return { root: (ROOTS[match[1]!]! + shift + 12) % 12, quality: match[3]! };
}

/** A quality as maj/min, or null when it's neither (sus, dim, aug). */
export function majmin(quality: string): "maj" | "min" | null {
  if (["", "maj", "7", "maj7", "6", "add9", "9", "maj9"].includes(quality))
    return "maj";
  if (["m", "min", "m7", "m6", "m9", "m(add9)"].includes(quality)) return "min";
  return null;
}

/** A quality as one of maj, min, 7, maj7, m7 (sixths and add9 read as their triad, ninths as their seventh), or null. */
export function sevenths(quality: string): string | null {
  if (["", "maj", "6", "add9"].includes(quality)) return "maj";
  if (["m", "min", "m6", "m(add9)"].includes(quality)) return "min";
  if (["7", "maj7", "m7"].includes(quality)) return quality;
  if (quality === "9") return "7";
  if (quality === "maj9") return "maj7";
  if (quality === "m9") return "m7";
  return null;
}

/** Share of the answer's time the estimate gets right, both ways. */
export function score(answer: Answer, estimate: readonly Estimate[]) {
  let total = 0;
  let mm = 0;
  let sev = 0;
  let exact = 0;
  const step = 0.05;
  let k = 0;
  const sorted = [...estimate].sort((a, b) => a.time - b.time);
  for (const ref of answer.chords) {
    const want = parseChord(ref.chord);
    for (let t = ref.time + step / 2; t < ref.end; t += step) {
      total++;
      while (k > 0 && sorted[k]!.time > t) k--;
      while (k < sorted.length - 1 && sorted[k + 1]!.time <= t) k++;
      const got = sorted[k];
      if (!got || got.time > t || got.end <= t || got.root !== want.root)
        continue;
      if (
        majmin(got.quality) !== null &&
        majmin(got.quality) === majmin(want.quality)
      )
        mm++;
      if (
        sevenths(got.quality) !== null &&
        sevenths(got.quality) === sevenths(want.quality)
      )
        sev++;
      if (got.quality === want.quality) exact++;
    }
  }
  return {
    majmin: total ? mm / total : 0,
    sevenths: total ? sev / total : 0,
    exact: total ? exact / total : 0,
  };
}

/** Mono samples at 22 050 Hz, decoded by afconvert. */
export function decodeFile(path: string): Float32Array {
  mkdirSync(WORK, { recursive: true });
  const wav = join(WORK, "decoded.wav");
  execFileSync("afconvert", [
    "-f",
    "WAVE",
    "-d",
    `LEF32@${RATE}`,
    "-c",
    "1",
    path,
    wav,
  ]);
  const bytes = readFileSync(wav);
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    if (id === "data") {
      const out = new Float32Array(Math.floor(size / 4));
      for (let i = 0; i < out.length; i++)
        out[i] = bytes.readFloatLE(offset + 8 + i * 4);
      return out;
    }
    offset += 8 + size + (size % 2);
  }
  throw new Error("no data chunk");
}

// ---------- engines ----------

async function basicPitchEngine(samples: Float32Array): Promise<Estimate[]> {
  const tf = await import("@tensorflow/tfjs");
  const bp = await import("@spotify/basic-pitch");
  const { chordTimeline } = await import("../../packages/sdk/src/recordings/chord-timeline");
  const { toNotes } = await import("../../apps/web/src/sandbox/transcription/transcribe");
  const { decodePoly } = await import("../../apps/web/src/sandbox/transcription/note-lines");
  await tf.setBackend("cpu");
  const dir = `${ROOT}apps/web/public/models/basic-pitch/`;
  const json = JSON.parse(readFileSync(`${dir}model.json`, "utf8"));
  const weights = readFileSync(`${dir}group1-shard1of1.bin`);
  const model = new bp.BasicPitch(
    tf.loadGraphModel(
      tf.io.fromMemory({
        modelTopology: json.modelTopology,
        weightSpecs: json.weightsManifest[0].weights,
        weightData: weights.buffer.slice(
          weights.byteOffset,
          weights.byteOffset + weights.byteLength,
        ),
        format: json.format,
        generatedBy: json.generatedBy,
        convertedBy: json.convertedBy,
      }),
    ),
  );
  const out: Estimate[] = [];
  // The tool hears at most 90 seconds at a time: chart each passage and put them end to end.
  for (let from = 0; from < samples.length / RATE; from += 90) {
    const part = samples.subarray(
      from * RATE,
      Math.min(samples.length, (from + 90) * RATE),
    );
    const frames: number[][] = [];
    const onsets: number[][] = [];
    await model.evaluateModel(
      part,
      (f, o) => {
        frames.push(...f);
        onsets.push(...o);
      },
      () => {},
    );
    const notes = decodePoly({
      frames: Float32Array.from(frames.flat()),
      onsets: Float32Array.from(onsets.flat()),
      length: frames.length,
    });
    for (const item of chordTimeline(toNotes(notes, from))) out.push(item);
  }
  return out;
}

async function featuresEngine(samples: Float32Array): Promise<Estimate[]> {
  const { analyseChords } =
    await import("../../apps/web/src/sandbox/chord-chart/chord-features");
  const { chordTimeline } = await import("../../packages/sdk/src/recordings/chord-timeline");
  const analysis = await analyseChords(samples, RATE);
  return chordTimeline(analysis).map((item) => ({ ...item }));
}

const ENGINES = { "basic-pitch": basicPitchEngine, features: featuresEngine };

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = (name: string) =>
    process.argv.includes(name)
      ? process.argv[process.argv.indexOf(name) + 1]
      : undefined;
  const which = arg("--engine") ?? "both";
  const only = arg("--only");
  const verbose = process.argv.includes("--verbose");
  const realism = arg("--realism") ?? "clean";
  const plan = planOf(realism);
  const names = (
    which === "both" ? ["basic-pitch", "features"] : [which]
  ) as (keyof typeof ENGINES)[];
  const files = readdirSync(FIXTURES).filter(
    (f) => f.endsWith(".json") && (!only || f.startsWith(only)),
  );
  const totals: Record<
    string,
    { mm: number; sev: number; exact: number; seconds: number; charted: number }
  > = {};
  for (const name of names)
    totals[name] = { mm: 0, sev: 0, exact: 0, seconds: 0, charted: 0 };
  for (const file of files.sort()) {
    let answer = JSON.parse(readFileSync(FIXTURES + file, "utf8")) as Answer;
    let samples = decodeFile(FIXTURES + answer.file);
    if (realism !== "clean") {
      const degraded = degradeMix(samples, RATE, plan, answer.file);
      samples = degraded.audio;
      answer = { ...answer, chords: answer.chords.map((c) => ({ ...c, time: c.time / degraded.ratio, end: c.end / degraded.ratio })) };
    }
    const line = [file.replace(".json", "").padEnd(28)];
    for (const name of names) {
      const started = performance.now();
      const estimate = await ENGINES[name](samples);
      const ms = performance.now() - started;
      const result = score(answer, estimate);
      const t = totals[name]!;
      const weight = answer.chords.at(-1)!.end - answer.chords[0]!.time;
      t.mm += result.majmin * weight;
      t.sev += result.sevenths * weight;
      t.exact += result.exact * weight;
      t.seconds += weight;
      if (estimate.length) t.charted++;
      line.push(
        `${name}: majmin ${(result.majmin * 100).toFixed(1)}% sevenths ${(result.sevenths * 100).toFixed(1)}% exact ${(result.exact * 100).toFixed(1)}% (${estimate.length} chords, ${(ms / 1000).toFixed(1)} s)`,
      );
      if (verbose) {
        const names12 = [
          "C",
          "Db",
          "D",
          "Eb",
          "E",
          "F",
          "F#",
          "G",
          "Ab",
          "A",
          "Bb",
          "B",
        ];
        console.log(
          `  ${name}: ` +
            estimate
              .slice(0, 40)
              .map((e) => `${e.time.toFixed(1)} ${names12[e.root]}${e.quality}`)
              .join(", "),
        );
      }
    }
    console.log(line.join("  |  "));
  }
  for (const name of names) {
    const t = totals[name]!;
    console.log(
      `${name.padEnd(12)} time-weighted majmin ${((t.mm / t.seconds) * 100).toFixed(1)}%, sevenths ${((t.sev / t.seconds) * 100).toFixed(1)}%, exact ${((t.exact / t.seconds) * 100).toFixed(1)}%, charted ${t.charted}/${files.length}`,
    );
  }
}
