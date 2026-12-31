/**
 * The chord test set (tests/fixtures/chords/): short recordings made with the app's own instruments
 * (the ms-basic samples in apps/sandbox/public/sounds, MIT / CC0 / CC-BY, so they may stay in the repo),
 * each with its chords written down as a chart. Task 11 of docs/plans/template-reduction.md.
 *
 *   npx tsx scripts/sounds/scores/render-chord-fixtures.ts [--only <id>]
 *
 * Every recording is a chart ("C | Am | F G" at a tempo, four beats a bar) played by a part: a strummed
 * guitar, a fingerpicked one, piano chords or arpeggios, with or without a "voice" (a choir or clarinet
 * line). "Phone" ones are band-limited, noisy, squashed and roomy; one is tuned 35 cents flat. Output is
 * mono MP3 at 22 050 Hz, 32 kbps (afconvert decodes the samples, so this runs on a Mac), and
 * `<id>.json` beside it holds the chart and its timed chords: the answers scripts/bench/chord-accuracy.ts uses.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Mp3Encoder } from "@breezystack/lamejs";
import { Chord, Note } from "tonal";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SOUNDS = `${ROOT}apps/sandbox/public/sounds/ms-basic/`;
const OUT = `${ROOT}tests/fixtures/chords/`;
const RATE = 22_050;
const KBPS = 32;
const WORK = join(tmpdir(), "practice-lab-chord-fixtures");

type Part =
  | "strum"
  | "fingerpick"
  | "piano-block"
  | "piano-arpeggio"
  | "strum+voice"
  | "piano+voice";

export interface FixtureSpec {
  id: string;
  title: string;
  part: Part;
  instrument: string;
  bpm: number;
  /** Bars separated by "|"; two chords in a bar split it in half. Repeated `repeat` times. */
  chart: string;
  repeat: number;
  phone?: boolean;
  /** Cents off A = 440 (a detuned guitar). */
  cents?: number;
  seed: number;
}

export const FIXTURES: FixtureSpec[] = [
  {
    id: "01-strum-pop-c",
    title: "Steel guitar strummed, C G Am F, clean",
    part: "strum",
    instrument: "steel-guitar",
    bpm: 96,
    chart: "C | G | Am | F",
    repeat: 4,
    seed: 1,
  },
  {
    id: "02-strum-em-phone",
    title: "Steel guitar strummed in E minor, phone",
    part: "strum",
    instrument: "steel-guitar",
    bpm: 112,
    chart: "Em | C | G | D | Em | C | D | D",
    repeat: 3,
    phone: true,
    seed: 2,
  },
  {
    id: "03-fingerpick-am",
    title: "Nylon guitar fingerpicked, A minor with E7, clean",
    part: "fingerpick",
    instrument: "nylon-guitar",
    bpm: 84,
    chart: "Am | Dm | G | C | F | Dm | E7 | Am",
    repeat: 2,
    seed: 3,
  },
  {
    id: "04-fingerpick-d-phone",
    title: "Nylon guitar fingerpicked in D, phone",
    part: "fingerpick",
    instrument: "nylon-guitar",
    bpm: 92,
    chart: "D | A | Bm | G | D | A | G | A",
    repeat: 2,
    phone: true,
    seed: 4,
  },
  {
    id: "05-piano-sevenths",
    title: "Piano chords, sevenths (ii–V–I), clean",
    part: "piano-block",
    instrument: "piano",
    bpm: 88,
    chart: "Cmaj7 | Am7 | Dm7 | G7 | Em7 | A7 | Dm7 G7 | Cmaj7",
    repeat: 2,
    seed: 5,
  },
  {
    id: "06-piano-arpeggio-f-phone",
    title: "Piano arpeggios in F, phone",
    part: "piano-arpeggio",
    instrument: "piano",
    bpm: 100,
    chart: "F | Bb | C | Dm | Bb | C | F | F",
    repeat: 2,
    phone: true,
    seed: 6,
  },
  {
    id: "07-guitar-voice-g",
    title: "Guitar and voice in G, clean",
    part: "strum+voice",
    instrument: "steel-guitar",
    bpm: 100,
    chart: "G | D | Em | C",
    repeat: 4,
    seed: 7,
  },
  {
    id: "08-guitar-voice-a-phone",
    title: "Guitar and voice in A, phone",
    part: "strum+voice",
    instrument: "steel-guitar",
    bpm: 104,
    chart: "A | E | F#m | D | A | E | D | E",
    repeat: 2,
    phone: true,
    seed: 8,
  },
  {
    id: "09-strum-detuned",
    title: "Steel guitar 35 cents flat, G with D7",
    part: "strum",
    instrument: "steel-guitar",
    bpm: 108,
    chart: "G | C | D | G | Em | Am | D7 | G",
    repeat: 2,
    cents: -35,
    seed: 9,
  },
  {
    id: "10-electric-bb",
    title: "Clean electric guitar strummed in Bb",
    part: "strum",
    instrument: "electric-guitar",
    bpm: 120,
    chart: "Bb | Gm | Eb | F",
    repeat: 4,
    seed: 10,
  },
  {
    id: "11-piano-voice-half-bars",
    title: "Piano and voice, two chords a bar, C minor",
    part: "piano+voice",
    instrument: "piano",
    bpm: 84,
    chart: "Cm Ab | Eb Bb | Fm G7 | Cm Cm | Ab Bb | Eb Cm | Fm G | Cm",
    repeat: 2,
    seed: 11,
  },
  {
    id: "12-long-song",
    title: "A four-minute song: verse and chorus, steel guitar",
    part: "strum",
    instrument: "steel-guitar",
    bpm: 100,
    chart:
      "C | Am | F | G | C | Am | F G | C | F | G | Em | Am | F | G | C | C",
    repeat: 6,
    seed: 12,
  },
  // Sixths, added ninths, ninths and diminished sevenths (19 December 2026: Bryan's Gm6 came out as Gm).
  {
    id: "13-strum-minor-sixths",
    title: "Clean electric guitar, G minor with sixths and an added ninth",
    part: "strum",
    instrument: "electric-guitar",
    bpm: 120,
    chart:
      "Gm6 | Gm6 | Cm(add9) | Cm(add9) | D7 | D7 | Gm6 | Gm6 | Ebmaj7 | Ebmaj7 | Cm6 | D7 | F#dim7 | D7 | Gm6 | Gm6",
    repeat: 2,
    seed: 13,
  },
  {
    id: "14-piano-sixths-ninths",
    title: "Piano chords in C: sixths, ninths and a passing diminished seventh",
    part: "piano-block",
    instrument: "piano",
    bpm: 92,
    chart: "C6 | Am9 | Dm9 | G9 | Cmaj9 | C#dim7 | Dm7 G7sus4 | Cadd9",
    repeat: 3,
    seed: 14,
  },
  {
    id: "15-fingerpick-add9-phone",
    title: "Steel guitar fingerpicked in D with added ninths and sixths, phone recording",
    part: "fingerpick",
    instrument: "steel-guitar",
    bpm: 88,
    chart: "Dadd9 | A7sus4 | Bm7 | G6 | Dadd9 | A7 | G6 | D",
    repeat: 3,
    phone: true,
    seed: 15,
  },
  {
    id: "16-guitar-voice-sixths",
    title: "Nylon guitar and voice in A minor: sixths under a sung line",
    part: "strum+voice",
    instrument: "nylon-guitar",
    bpm: 104,
    chart: "Am6 | Am6 | Dm6 | Dm6 | E7 | E7 | Am | Am | F6 | G6 | C | E7",
    repeat: 3,
    seed: 16,
  },
];

// ---------- the instruments: the app's samples, pitched like the SDK does ----------

const manifest = JSON.parse(readFileSync(`${SOUNDS}manifest.json`, "utf8")) as {
  instruments: Record<string, { notes: number[] }>;
};
const decoded = new Map<string, Float32Array>();

/** A sample file as mono samples at RATE (afconvert resamples). */
function sampleFile(path: string): Float32Array {
  let samples = decoded.get(path);
  if (samples) return samples;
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
  samples = new Float32Array(0);
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    if (id === "data") {
      samples = new Float32Array(Math.floor(size / 4));
      for (let i = 0; i < samples.length; i++)
        samples[i] = bytes.readFloatLE(offset + 8 + i * 4);
      break;
    }
    offset += 8 + size + (size % 2);
  }
  decoded.set(path, samples);
  return samples;
}

function playNote(
  out: Float32Array,
  instrument: string,
  midi: number,
  time: number,
  duration: number,
  velocity: number,
  cents: number,
) {
  const notes = manifest.instruments[instrument]!.notes;
  const nearest = notes.reduce((a, b) =>
    Math.abs(b - midi) < Math.abs(a - midi) ? b : a,
  );
  const source = sampleFile(`${SOUNDS}${instrument}/${nearest}.mp3`);
  const rate = 2 ** ((midi - nearest + cents / 100) / 12);
  const start = Math.round(time * RATE);
  const length = Math.round((duration + 0.25) * RATE);
  const fade = 0.25 * RATE;
  const gain = velocity ** 1.5;
  for (let i = 0; i < length; i++) {
    const at = i * rate;
    const k = Math.floor(at);
    if (k + 1 >= source.length) break;
    const o = start + i;
    if (o < 0) continue;
    if (o >= out.length) break;
    const value = source[k]! + (source[k + 1]! - source[k]!) * (at - k);
    const release = i > length - fade ? (length - i) / fade : 1;
    out[o]! += value * gain * release;
  }
}

// ---------- voicings ----------

const pc = (name: string) => Note.chroma(name)!;

/** Chord tones as pitch classes, root first. */
function tones(symbol: string): number[] {
  const chord = Chord.get(symbol);
  if (chord.empty) throw new Error(`Unknown chord ${symbol}`);
  return chord.notes.map(pc);
}

/** A guitar-like voicing: the root low (E2–D#3), then chord tones upward, six strings at most. */
export function guitarVoicing(symbol: string): number[] {
  const t = tones(symbol);
  const bass = 40 + ((t[0]! - 4 + 12) % 12);
  const notes = [bass];
  for (let next = bass + 1; notes.length < 6 && next < 72; next++)
    if (t.includes(next % 12) && next - notes.at(-1)! >= 3) notes.push(next);
  // A sixth or a ninth can fall between two strings: it takes the place of the highest doubled note, as
  // on a guitar (Gm6 as G2 Bb2 D3 G3 Bb3 E4, Cm(add9) as C3 Eb3 G3 C4 D4 G4).
  for (const tone of t) {
    if (notes.some((m) => m % 12 === tone)) continue;
    const doubled = (m: number) =>
      m !== bass && notes.filter((o) => o % 12 === m % 12).length > 1;
    for (const at of notes.filter(doubled).sort((x, y) => y - x)) {
      const others = notes.filter((m) => m !== at);
      const places = [at - 6, at - 5, at - 4, at - 3, at - 2, at - 1, at + 1, at + 2, at + 3, at + 4, at + 5]
        .filter((m) => m % 12 === tone && m > bass && m < 72)
        .filter((m) => others.every((o) => Math.abs(o - m) >= 2))
        .sort((x, y) => Math.abs(x - at) - Math.abs(y - at));
      if (places.length) {
        notes[notes.indexOf(at)] = places[0]!;
        notes.sort((x, y) => x - y);
        break;
      }
    }
  }
  return notes;
}

/** Piano: the root in octave 2–3 for the left hand, the chord close in octave 4. */
function pianoVoicing(symbol: string): { left: number[]; right: number[] } {
  const t = tones(symbol);
  const root = 36 + t[0]!;
  const left = [root, root + 12];
  const right: number[] = [];
  for (let m = 55; right.length < t.length && m < 80; m++)
    if (t.includes(m % 12)) right.push(m);
  return { left, right };
}

// ---------- parts ----------

/** A small deterministic random source. */
function random(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface Segment {
  time: number;
  end: number;
  chord: string;
}

function chartSegments(
  spec: FixtureSpec,
  lead: number,
): { bars: string[][]; segments: Segment[] } {
  const once = spec.chart.split("|").map((bar) => bar.trim().split(/\s+/));
  const bars = Array.from({ length: spec.repeat }, () => once).flat();
  const beat = 60 / spec.bpm;
  const segments: Segment[] = [];
  bars.forEach((bar, b) => {
    bar.forEach((chord, h) => {
      const time = lead + (b * 4 + (h * 4) / bar.length) * beat;
      const end = time + (4 / bar.length) * beat;
      const last = segments.at(-1);
      if (last && last.chord === chord && Math.abs(last.end - time) < 1e-6)
        last.end = end;
      else segments.push({ time, end, chord });
    });
  });
  return { bars, segments };
}

function render(spec: FixtureSpec) {
  const lead = 0.6;
  const { bars, segments } = chartSegments(spec, lead);
  const beat = 60 / spec.bpm;
  const seconds = lead + bars.length * 4 * beat + 2;
  const out = new Float32Array(Math.ceil(seconds * RATE));
  const rand = random(spec.seed);
  const jitter = () => (rand() - 0.5) * 0.02;
  const cents = spec.cents ?? 0;
  const play = (inst: string, midi: number, t: number, d: number, v: number) =>
    playNote(
      out,
      inst,
      midi,
      t + jitter(),
      d,
      Math.min(1, v * (0.88 + rand() * 0.24)),
      cents,
    );

  // Each beat's chord: a bar of two chords gives each one two beats.
  const beatChords: string[] = [];
  for (const bar of bars)
    for (let k = 0; k < 4; k++)
      beatChords.push(bar[Math.floor((k * bar.length) / 4)]!);

  beatChords.forEach((chord, i) => {
    const t = lead + i * beat;
    const inBar = i % 4;
    const changes = i === 0 || beatChords[i - 1] !== chord;
    if (spec.part === "strum" || spec.part === "strum+voice") {
      const voicing = guitarVoicing(chord);
      // Down on the beat, up on the "and" (upper strings only), with a little strum spread.
      const down = (at: number, v: number) =>
        voicing.forEach((m, s) =>
          play(
            spec.instrument,
            m,
            at + s * 0.012,
            beat * 1.1,
            v * (s === 0 ? 1 : 0.85),
          ),
        );
      const up = (at: number, v: number) =>
        voicing
          .slice(2)
          .reverse()
          .forEach((m, s) =>
            play(spec.instrument, m, at + s * 0.01, beat * 0.6, v),
          );
      down(t, inBar === 0 || changes ? 0.85 : 0.7);
      if (inBar % 2 === 1 || rand() < 0.4) up(t + beat / 2, 0.5);
    } else if (spec.part === "fingerpick") {
      const voicing = guitarVoicing(chord);
      const bass = voicing[0]!;
      const fifth =
        voicing.find((m) => m > bass && (m - bass) % 12 === 7) ?? voicing[1]!;
      const treble = voicing.slice(2);
      play(spec.instrument, inBar % 2 === 0 ? bass : fifth, t, beat * 2, 0.8);
      play(
        spec.instrument,
        treble[(inBar * 2) % treble.length]!,
        t + beat / 2,
        beat * 1.5,
        0.6,
      );
      if (inBar === 0 || changes)
        play(spec.instrument, treble.at(-1)!, t, beat * 2, 0.55);
      play(
        spec.instrument,
        treble[(inBar * 2 + 1) % treble.length]!,
        t + beat * 0.75,
        beat,
        0.5,
      );
    } else if (spec.part === "piano-block" || spec.part === "piano+voice") {
      const { left, right } = pianoVoicing(chord);
      if (changes || inBar === 0)
        left.forEach((m) => play("piano", m, t, beat * 2, 0.7));
      if (inBar === 2 && !changes) play("piano", left[0]!, t, beat * 2, 0.55);
      right.forEach((m) =>
        play("piano", m, t + 0.005, beat * 0.95, inBar === 0 ? 0.65 : 0.5),
      );
    } else if (spec.part === "piano-arpeggio") {
      const { left, right } = pianoVoicing(chord);
      if (inBar === 0 || changes) play("piano", left[0]!, t, beat * 4, 0.7);
      const line = [...right, right[1]!];
      for (let k = 0; k < 2; k++)
        play(
          "piano",
          line[(inBar * 2 + k) % line.length]!,
          t + (k * beat) / 2,
          beat,
          0.55,
        );
    }
  });

  if (spec.part.endsWith("+voice")) {
    // A sung line: mostly chord tones on the beat, a passing note now and then, held over beats.
    const voice = spec.part === "piano+voice" ? "clarinet" : "choir";
    let previous = 67;
    for (let i = 0; i < beatChords.length; i += 1) {
      if (rand() < 0.3) continue;
      const t = tones(beatChords[i]!);
      const choices: number[] = [];
      for (let m = 60; m <= 74; m++) if (t.includes(m % 12)) choices.push(m);
      let midi = choices.reduce((a, b) =>
        Math.abs(b - previous) < Math.abs(a - previous) ? b : a,
      );
      if (rand() < 0.2) midi += rand() < 0.5 ? 2 : -1; // a passing note
      const held = rand() < 0.5 ? 2 : 1;
      play(voice, midi, lead + i * beat + 0.03, beat * held * 0.95, 0.75);
      previous = midi;
      i += held - 1;
    }
  }

  // Normalise, then make a phone recording of it if asked.
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i]! *= 0.8 / peak;
  if (spec.phone) phone(out, spec.seed);
  return { samples: out, bars, segments, seconds };
}

/** A phone in a room: high-pass, low-pass, a short room, hiss and a squashing limiter. */
function phone(x: Float32Array, seed: number) {
  const rand = random(seed + 100);
  // Room: three short feedback combs, mixed low.
  const room = new Float32Array(x.length);
  for (const [delay, g] of [
    [0.031, 0.5],
    [0.043, 0.45],
    [0.057, 0.4],
  ] as const) {
    const d = Math.round(delay * RATE);
    const comb = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++)
      comb[i] = x[i]! + (i >= d ? comb[i - d]! * g : 0);
    for (let i = 0; i < x.length; i++) room[i]! += comb[i]! * 0.12;
  }
  for (let i = 0; i < x.length; i++) x[i]! += room[i]!;
  // One-pole high-pass at 180 Hz and two low-passes at 3.4 kHz.
  const hp = Math.exp((-2 * Math.PI * 180) / RATE);
  const lp = Math.exp((-2 * Math.PI * 3400) / RATE);
  let px = 0,
    py = 0,
    l1 = 0,
    l2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = hp * (py + x[i]! - px);
    px = x[i]!;
    py = y;
    l1 = (1 - lp) * y + lp * l1;
    l2 = (1 - lp) * l1 + lp * l2;
    x[i] = l2;
  }
  // Hiss at about -40 dB, then a fast limiter that squashes the strums.
  let env = 0;
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < x.length; i++) {
    const v = x[i]! / peak + (rand() - 0.5) * 0.02;
    env = Math.max(Math.abs(v), env * 0.9995);
    x[i] = (v / Math.max(0.25, env)) * 0.25 * 2.6;
  }
  peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < x.length; i++) x[i]! *= 0.85 / peak;
}

function encode(samples: Float32Array) {
  const encoder = new Mp3Encoder(1, RATE, KBPS);
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++)
    pcm[i] = Math.max(-32768, Math.min(32767, Math.round(samples[i]! * 32767)));
  const parts: Uint8Array[] = [];
  const bytes = (chunk: ArrayBufferView) =>
    new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
  for (let i = 0; i < pcm.length; i += 1152)
    parts.push(bytes(encoder.encodeBuffer(pcm.subarray(i, i + 1152))));
  parts.push(bytes(encoder.flush()));
  return Buffer.concat(parts);
}

/** Seconds the encoder and decoder put before the sound (no gapless header): the answers move by as much. */
function codecDelay() {
  const probe = new Float32Array(RATE * 2);
  probe[10_000] = 0.9;
  mkdirSync(WORK, { recursive: true });
  const path = join(WORK, "probe.mp3");
  writeFileSync(path, encode(probe));
  const back = sampleFile(path);
  decoded.delete(path);
  let at = 0;
  for (let i = 1; i < back.length; i++)
    if (Math.abs(back[i]!) > Math.abs(back[at]!)) at = i;
  return (at - 10_000) / RATE;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const delay = codecDelay();
  console.log(`codec delay ${(delay * 1000).toFixed(1)} ms`);
  const only = process.argv.includes("--only")
    ? process.argv[process.argv.indexOf("--only") + 1]
    : undefined;
  mkdirSync(OUT, { recursive: true });
  for (const spec of FIXTURES) {
    if (only && spec.id !== only) continue;
    const { samples, bars, segments, seconds } = render(spec);
    const mp3 = encode(samples);
    writeFileSync(`${OUT}${spec.id}.mp3`, mp3);
    const round = (v: number) => Math.round(v * 1000) / 1000;
    writeFileSync(
      `${OUT}${spec.id}.json`,
      JSON.stringify(
        {
          file: `${spec.id}.mp3`,
          title: spec.title,
          instrument: spec.instrument,
          part: spec.part,
          phone: spec.phone ?? false,
          tuningCents: spec.cents ?? 0,
          bpm: spec.bpm,
          beatsPerBar: 4,
          seconds: round(seconds),
          bars: bars.length,
          chart: spec.chart,
          repeat: spec.repeat,
          codecDelay: round(delay),
          chords: segments.map((s) => ({
            time: round(s.time + delay),
            end: round(s.end + delay),
            chord: s.chord,
          })),
        },
        null,
        1,
      ) + "\n",
    );
    console.log(
      `${spec.id}: ${seconds.toFixed(1)} s, ${bars.length} bars, ${(mp3.length / 1024).toFixed(0)} KB`,
    );
  }
}
