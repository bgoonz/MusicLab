/**
 * Real recordings for the instruments Bryan asked for in sound review round 1
 * (docs/plans/sound-fixes-round-1.md), replacing their MS Basic renders:
 *
 * - **Nylon-string guitar** ("If you can find a better sound font for this do it"): FreePats' Spanish
 *   classical guitar, CC0.
 * - **Steel-string guitar** ("sounds like a keyboard"): a 2017 Martin HD28 sampled by Jeff Learman for the
 *   Discord SFZ GM Bank, CC0.
 * - **Trumpet** ("Find better sound font"): VSCO 2 Community Edition's trumpet, held notes, CC0.
 *
 * One loudness layer, every source note at least three semitones from the last (the SDK plays the nearest
 * and changes its speed), each from just before its attack, cut to a fixed length with a fade, scaled to
 * the loudness of the instrument it replaces (so the band's balance holds) and encoded as the rest are.
 * Notes more than half a semitone from their name are left out; retune-samples.ts then puts the rest
 * within 10 cents.
 *
 *   npx tsx scripts/sounds/samples/render-new-samples.ts [--probe] [--only trumpet]
 *
 * Sources (not committed) under ~/.cache/practice-lab-band-sound/src/ (see docs/features/tools/band-sound.md):
 *   nylon/SpanishClassicalGuitar-SFZ+FLAC-20190618/samples/<note>.flac   (the 7z from FreePats, 4.5 MB)
 *   martin/MartinGM2_<midi>_<note>_1.wav  (Discord-SFZ-GM-Bank, "026-Acoustic Guitar (steel)", 3 MB)
 *   trumpet/Sum_SHTrumpet_sus_<note>_v3_rr1.wav  (VSCO-2-CE, Brass/Trumpet/sus, 13 MB)
 * Run it after render-sounds.ts (which rewrites the manifest and these folders), then retune-samples.ts.
 * Needs macOS's afconvert to decode.
 */
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { decode, encode, RATE } from "./sample-io";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SOURCES = join(homedir(), ".cache/practice-lab-band-sound/src");
const OUT = join(ROOT, "apps/sandbox/public/sounds/ms-basic");
const PEAK = 0.95;
const PROBE = process.argv.includes("--probe");
const ONLY = process.argv.includes("--only")
  ? process.argv[process.argv.indexOf("--only") + 1]
  : undefined;

const PITCH: Record<string, number> = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
};
/** "G#1" → MIDI with C4 = 60, `octavesBelow` octaves up. */
const midiOf = (name: string, octavesBelow = 0) => {
  const [, letter, octave] = /^([A-G][#b]?)(-?\d)$/.exec(name)!;
  return PITCH[letter!]! + (Number(octave) + 1 + octavesBelow) * 12;
};

interface Build {
  id: string;
  /** Every source note: its file and its MIDI note. */
  sources: () => { path: string; midi: number }[];
  /** Lowest and highest notes to keep. */
  range: [number, number];
  /** Seconds kept of each note (the sustaining ones as long as the other sustaining samples). */
  seconds: number;
  /** Where loudness is measured, in seconds after the attack, and the RMS it is scaled to there. */
  window: [number, number];
  reference: number;
  /** For the manifest's source and licence lines, and the section in LICENSE.md. */
  source: string;
  license: string;
  credit: string;
}

const list = (folder: string) => readdirSync(join(SOURCES, folder));

const BUILDS: Build[] = [
  {
    id: "nylon-guitar",
    sources: () => {
      const folder = "nylon/SpanishClassicalGuitar-SFZ+FLAC-20190618/samples";
      return list(folder)
        .filter((file) => file.endsWith(".flac"))
        .map((file) => ({
          path: join(SOURCES, folder, file),
          midi: midiOf(file.replace(".flac", "")),
        }));
    },
    range: [40, 86],
    seconds: 4,
    window: [0.02, 0.5],
    // The MS Basic nylon guitar's median, measured 12 December 2026.
    reference: 0.172,
    source: "nylon guitar from FreePats' Spanish classical guitar",
    license: "FreePats Spanish classical guitar CC0",
    credit: `# Nylon-string guitar: FreePats Spanish classical guitar

The nylon-string guitar samples (nylon-guitar/) are from the **Spanish classical guitar** sound bank of
the **FreePats project** (recorded by Roberto, https://freepats.zenvoid.org/Guitar/acoustic-guitar.html),
released under **CC0 1.0** (public domain; no credit required, given anyway). Changes: about every third
note, shortened to 4 s with a fade, levelled, encoded as mono MP3.`,
  },
  {
    id: "steel-guitar",
    sources: () =>
      list("martin")
        .map((file) => /^MartinGM2_(\d{3})_/.exec(file))
        .filter((match) => match !== null)
        .map((match) => ({
          path: join(SOURCES, "martin", match!.input),
          midi: Number(match![1]),
        })),
    range: [40, 86],
    seconds: 4,
    window: [0.02, 0.5],
    reference: 0.179,
    source:
      "steel-string guitar from a Martin HD28 sampled for the Discord SFZ GM Bank",
    license: "Martin HD28 (Jeff Learman) CC0",
    credit: `# Steel-string guitar: Martin HD28, Discord SFZ GM Bank

The steel-string guitar samples (steel-guitar/) are a 2017 **Martin HD28 Vintage Series** sampled by
**Jeff Learman** for the **Discord SFZ GM Bank** (https://github.com/sfzinstruments/Discord-SFZ-GM-Bank,
"026-Acoustic Guitar (steel)"), released under **CC0 1.0** (public domain; no credit required, given
anyway). Changes: shortened to 4 s with a fade, levelled, encoded as mono MP3.`,
  },
  {
    id: "trumpet",
    sources: () =>
      list("trumpet")
        .map((file) => /^Sum_SHTrumpet_sus_([A-G]#?\d)_v3_rr1\.wav$/.exec(file))
        .filter((match) => match !== null)
        .map((match) => ({
          path: join(SOURCES, "trumpet", match!.input),
          // The library calls middle C "C3".
          midi: midiOf(match![1]!, 1),
        })),
    range: [50, 86],
    seconds: 4.8,
    window: [0.5, 2.5],
    // The MS Basic trumpet's median was 0.176 (its clip 3 LU under the other instruments); a little louder.
    reference: 0.22,
    source: "trumpet from the Versilian Community Sample Library (VSCO 2 CE)",
    license: "VSCO 2 CE trumpet CC0",
    credit: `# Trumpet: VSCO 2 Community Edition

The trumpet samples (trumpet/) are held notes from the **Versilian Community Sample Library 2, Community
Edition** by **Versilian Studios** (trumpet, sustained, loud; https://github.com/sgossner/VSCO-2-CE),
released under **CC0 1.0** (public domain; no credit required, given anyway). Changes: one loudness
layer, shortened to 4.8 s with a fade, levelled, encoded as mono MP3.`,
  },
];

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Power at `freq` over x[from, to) with a Hann window. */
function power(x: Float32Array, from: number, to: number, freq: number) {
  const w = (2 * Math.PI * freq) / RATE;
  const n = to - from;
  let re = 0;
  let im = 0;
  for (let i = 0; i < n; i++) {
    const v =
      (x[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    re += v * Math.cos(w * i);
    im += v * Math.sin(w * i);
  }
  return re * re + im * im;
}

/** Cents from `midi` by the first three harmonics, searched ±70 cents, and whether the octave above or
 * below fits better (a library that names its notes an octave off). */
function measure(x: Float32Array, from: number, midi: number) {
  const to = Math.min(x.length, from + Math.round(0.3 * RATE));
  const fit = (m: number) => {
    let best = { cents: 0, power: -1 };
    for (let c = -70; c <= 70; c += 5) {
      const f = hz(m) * 2 ** (c / 1200);
      const p = [1, 2, 3].reduce((s, k) => s + power(x, from, to, f * k), 0);
      if (p > best.power) best = { cents: c, power: p };
    }
    return best;
  };
  const here = fit(midi);
  // An octave below shares every harmonic; it only wins when the fundamental is really there.
  const below = fit(midi - 12);
  return { cents: here.cents, octaveLow: below.power > here.power * 1.6 };
}

function onset(x: Float32Array) {
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return Math.max(0, x.findIndex((v) => Math.abs(v) > peak * 0.01) - 64);
}

function rms(x: Float32Array, from: number, to: number) {
  let sum = 0;
  const end = Math.min(x.length, to);
  for (let i = from; i < end; i++) sum += x[i]! ** 2;
  return Math.sqrt(sum / Math.max(1, end - from));
}

function main() {
  const manifestPath = join(OUT, "manifest.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    source: string;
    license: string;
    instruments: Record<string, { notes: number[]; layers?: unknown }>;
  };
  let license = readFileSync(join(OUT, "LICENSE.md"), "utf8");
  for (const build of BUILDS) {
    if (ONLY && build.id !== ONLY) continue;
    const entry = manifest.instruments[build.id];
    if (!entry) throw new Error(`the manifest has no ${build.id}`);
    const sources = build
      .sources()
      .filter(
        ({ midi }) => midi >= build.range[0] - 2 && midi <= build.range[1],
      )
      .sort((a, b) => a.midi - b.midi);
    if (!sources.length) throw new Error(`no ${build.id} sources`);
    if (!PROBE) {
      rmSync(join(OUT, build.id), { recursive: true, force: true });
      mkdirSync(join(OUT, build.id), { recursive: true });
    }
    const kept: number[] = [];
    let bytes = 0;
    for (const { path, midi } of sources) {
      if (kept.length && midi < kept.at(-1)! + 3) continue;
      const x = decode(path);
      const start = onset(x);
      const { cents, octaveLow } = measure(
        x,
        start + Math.round(0.15 * RATE),
        midi,
      );
      const name = path.split("/").pop()!;
      if (PROBE) {
        console.log(
          `${build.id} ${name.padEnd(40)} ${midi}  ${cents >= 0 ? "+" : ""}${cents} cents${octaveLow ? "  (an octave lower fits better)" : ""}  ${(x.length / RATE).toFixed(1)} s`,
        );
        continue;
      }
      if (Math.abs(cents) > 50 || octaveLow) {
        console.warn(
          `  ${build.id} ${name}: ${cents} cents off ${midi}${octaveLow ? ", octave low" : ""}; left out`,
        );
        continue;
      }
      const cut = x.slice(start, start + Math.round(build.seconds * RATE));
      const fadeIn = Math.min(44, cut.length);
      for (let i = 0; i < fadeIn; i++) cut[i]! *= i / fadeIn;
      const fadeOut = Math.min(Math.round(0.4 * RATE), cut.length);
      for (let i = 0; i < fadeOut; i++) cut[cut.length - 1 - i]! *= i / fadeOut;
      const level = rms(
        cut,
        Math.round(build.window[0] * RATE),
        Math.round(build.window[1] * RATE),
      );
      const peak = cut.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      const gain = Math.min(
        build.reference / Math.max(level, 1e-6),
        PEAK / Math.max(peak, 1e-6),
      );
      for (let i = 0; i < cut.length; i++) cut[i]! *= gain;
      const encoded = encode(cut);
      bytes += encoded.length;
      writeFileSync(join(OUT, build.id, `${midi}.mp3`), encoded);
      kept.push(midi);
    }
    if (PROBE) continue;
    entry.notes = kept;
    delete entry.layers;
    console.log(
      `${build.id.padEnd(14)} ${kept.length} notes (${kept[0]}–${kept.at(-1)}), ${(bytes / 1024).toFixed(0)} KB`,
    );
    if (!manifest.source.includes(build.source)) {
      manifest.source += `; ${build.source}`;
      manifest.license += `; ${build.license}`;
    }
    const heading = build.credit.split("\n")[0]!;
    const marker = `\n\n---\n\n${heading}\n`;
    const start = license.indexOf(marker);
    if (start < 0) license = `${license.trimEnd()}\n\n---\n\n${build.credit}\n`;
    else {
      const rest = license.slice(start + marker.length);
      const next = rest.indexOf("\n\n---\n\n# ");
      license =
        license.slice(0, start) +
        `\n\n---\n\n${build.credit}` +
        (next < 0 ? "\n" : rest.slice(next));
    }
  }
  if (PROBE) return;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(OUT, "LICENSE.md"), license);
}

main();
