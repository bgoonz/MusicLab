/**
 * Replaces the MS Basic renders of ten orchestral instruments with real recordings from the Versilian
 * Community Sample Library (VSCO 2 CE, CC0), each with a soft and a loud layer where the library has
 * both: violin, viola, string ensemble, French horn, trombone, tuba, bassoon, flute, oboe and piccolo.
 *
 * Why (21 Dec 2026): Bryan chose to re-render the band from a fuller sound set because MS Basic sounds
 * thin. MuseScore's own fuller set (MuseScore_General-HQ) only differs from MS Basic in the string
 * ensemble, and every MS Basic preset has one loudness layer and 6–18 samples, so VSCO's recordings are
 * the fuller set we can ship (CC0). The saxes, electric piano, organ, choir, banjo, vibraphone, marimba
 * and clean guitar have no VSCO recording and stay MS Basic.
 *
 * Each recorded note in the instrument's range: cut from just before its attack, a fixed length with a
 * fade, scaled so its steady part matches the MS Basic instrument it replaces (times the layer's
 * velocity, as render-band-samples.ts does), encoded as the other samples are. The loud layer's file is
 * also the plain sample (`<id>/<midi>.mp3`), which plays if the layers fail to load. Where the library
 * stops short of the instrument's range by more than two semitones, the MS Basic notes past it stay, so
 * no note is stretched further than before. A note measured more than half a semitone from its name is
 * left out; retune-samples.ts then brings the rest within 10 cents.
 *
 *   npx tsx scripts/sounds/samples/render-vsco-samples.ts [--probe] [--only violin]
 *
 * Sources (not committed), unpacked under ~/.cache/practice-lab-band-sound/src/vsco/ with the
 * repository's own paths (https://github.com/sgossner/VSCO-2-CE): the folders in BUILDS below, about
 * 510 MB. Run it after render-new-samples.ts and before shape-samples.ts and retune-samples.ts.
 * --probe prints each source file's measured pitch and level and writes nothing. Needs macOS's afconvert.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { decode, encode, RATE } from "./sample-io";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SOURCES = join(homedir(), ".cache/practice-lab-band-sound/src/vsco");
const OUT = join(ROOT, "apps/sandbox/public/sounds/ms-basic");
const PEAK = 0.95;
const PROBE = process.argv.includes("--probe");
const ONLY = process.argv.includes("--only")
  ? process.argv[process.argv.indexOf("--only") + 1]
  : undefined;

const PITCH: Record<string, number> = {
  C: 0,
  "C#": 1,
  D: 2,
  "D#": 3,
  E: 4,
  F: 5,
  "F#": 6,
  G: 7,
  "G#": 8,
  A: 9,
  "A#": 10,
  B: 11,
};

interface Part {
  folder: string;
  /** Captures the note name (1) and the loudness tag (2) of a file. */
  pattern: RegExp;
  /** Octaves the library's names sit below sounding pitch (most VSCO folders call middle C "C3"). */
  octavesBelow: number;
  /** Only this part's notes from..to (MIDI) are used; for the ensemble, made of three sections. */
  from?: number;
  to?: number;
}

interface Build {
  id: string;
  parts: Part[];
  /** Soft to loud. Each layer takes the first of its tags a note has. A single layer means no layers. */
  layers: { velocity: number; tags: string[] }[];
  /** Lowest and highest notes the instrument plays (sound-catalog.ts); recordings ±3 outside are kept. */
  range: [number, number];
  seconds: number;
  /**
   * Median RMS of the MS Basic instrument's notes 0.5–2.5 s in, measured 21 Dec 2026 before this ran.
   * A layer is scaled to this × its velocity there, so the band keeps its balance.
   */
  reference: number;
  credit: string;
}

const SOFT_LOUD = (soft: string[], loud: string[]) => [
  { velocity: 0.5, tags: soft },
  { velocity: 0.9, tags: loud },
];

const vscoCredit = (title: string, folder: string, what: string) => `# ${title}: VSCO 2 Community Edition

The ${title.toLowerCase()} samples (${folder}/) are ${what} from the **Versilian Community Sample Library 2,
Community Edition** by **Versilian Studios** (https://github.com/sgossner/VSCO-2-CE), released under
**CC0 1.0** (public domain; no credit required, given anyway). Changes: a soft and a loud layer where the
library has both, shortened with a fade, levelled, encoded as mono MP3.`;

const BUILDS: Build[] = [
  {
    id: "violin",
    parts: [
      {
        folder: "Strings/Solo Violin/Arco Vib",
        pattern: /^LLVln_ArcoVib_([A-G]#?\d)_([pf])\.wav$/,
        octavesBelow: 0,
      },
    ],
    layers: SOFT_LOUD(["p"], ["f"]),
    range: [55, 100],
    seconds: 4.8,
    reference: 0.265,
    credit: vscoCredit("Violin", "violin", "a solo violin's held notes with vibrato"),
  },
  {
    id: "viola",
    parts: [
      {
        folder: "Strings/Viola Section/susvib",
        pattern: /^ViolaEns_susvib_([A-G]#?\d)_(v\d)_1\.wav$/,
        octavesBelow: 1,
      },
    ],
    layers: SOFT_LOUD(["v1"], ["v2"]),
    range: [48, 88],
    seconds: 4.8,
    reference: 0.271,
    credit: vscoCredit("Viola", "viola", "a viola section's held notes with vibrato"),
  },
  {
    id: "strings",
    // Cellos below the violas, violas below the violins, a solo violin above the violin section's top.
    parts: [
      {
        folder: "Strings/Cello Section/susvib",
        pattern: /^susvib_([A-G]#?\d)_(v\d)_1\.wav$/,
        octavesBelow: 1,
        to: 47,
      },
      {
        folder: "Strings/Viola Section/susvib",
        pattern: /^ViolaEns_susvib_([A-G]#?\d)_(v\d)_1\.wav$/,
        octavesBelow: 1,
        from: 48,
        to: 54,
      },
      {
        folder: "Strings/Violin Section/susVib",
        pattern: /^VlnEns_susVib_([A-G]#?\d)_(v\d)\.wav$/,
        octavesBelow: 1,
        from: 55,
      },
    ],
    layers: SOFT_LOUD(["v1"], ["v3", "v2"]),
    range: [36, 96],
    seconds: 4.8,
    reference: 0.151,
    credit: vscoCredit(
      "String ensemble",
      "strings",
      "the cello, viola and violin sections' held notes with vibrato",
    ),
  },
  {
    id: "french-horn",
    parts: [
      {
        folder: "Brass/F Horn/sus",
        pattern: /^MOHorn_sus_([A-G]#?\d)_(v\d)_1\.wav$/,
        octavesBelow: 1,
      },
    ],
    layers: SOFT_LOUD(["v1"], ["v3", "v2"]),
    range: [34, 77],
    seconds: 4.8,
    reference: 0.214,
    credit: vscoCredit("French horn", "french-horn", "a horn's held notes"),
  },
  {
    id: "trombone",
    parts: [
      {
        folder: "Brass/Tenor Trombone/sus",
        pattern: /^tenortbn_sus_([A-G]#?\d)_(v\d)_1\.wav$/,
        octavesBelow: 1,
      },
    ],
    layers: SOFT_LOUD(["v1"], ["v3", "v2"]),
    range: [40, 77],
    seconds: 4.8,
    reference: 0.298,
    credit: vscoCredit("Trombone", "trombone", "a tenor trombone's held notes"),
  },
  {
    id: "tuba",
    parts: [
      {
        folder: "Brass/Tuba/sus",
        pattern: /^Tuba3_sus_([A-G]#?\d)_(v\d)_rr1_Mid\.wav$/,
        octavesBelow: 1,
      },
    ],
    // The loudest takes (v3) start with a blow twice their steady level, which caps their gain at
    // the peak limit (4.7 dB under the MS Basic tuba); the middle takes are the loud layer.
    layers: SOFT_LOUD(["v1"], ["v2", "v3"]),
    range: [26, 65],
    seconds: 4.8,
    reference: 0.351,
    credit: vscoCredit("Tuba", "tuba", "a tuba's held notes"),
  },
  {
    id: "bassoon",
    parts: [
      {
        folder: "Woodwinds/Bassoon/sus",
        pattern: /^PSBassoon_([A-G]#?\d)_(v\d)_1\.wav$/,
        octavesBelow: 1,
      },
    ],
    layers: SOFT_LOUD(["v1"], ["v2"]),
    range: [34, 75],
    seconds: 4.8,
    reference: 0.277,
    credit: vscoCredit("Bassoon", "bassoon", "a bassoon's held notes"),
  },
  {
    id: "flute",
    parts: [
      {
        folder: "Woodwinds/Flute/susNV",
        pattern: /^LDFlute_susNV_([A-G]#?\d)_(v\d)_1\.wav$/,
        octavesBelow: 1,
      },
    ],
    layers: SOFT_LOUD(["v1"], ["v3", "v2"]),
    range: [60, 96],
    seconds: 4.8,
    reference: 0.307,
    credit: vscoCredit("Flute", "flute", "a flute's held notes without vibrato"),
  },
  {
    id: "oboe",
    parts: [
      {
        folder: "Woodwinds/Oboe/Sus",
        pattern: /^Oboe_Sus_([A-G]#?\d)_(v\d)_Main\.wav$/,
        octavesBelow: 1,
      },
    ],
    layers: SOFT_LOUD(["v1"], ["v3"]),
    range: [58, 91],
    seconds: 4.8,
    reference: 0.3,
    credit: vscoCredit("Oboe", "oboe", "an oboe's held notes"),
  },
  {
    id: "piccolo",
    parts: [
      {
        folder: "Woodwinds/Piccolo/Sus",
        pattern: /^piccolo_([A-G]#?\d)_(sustain1)\.wav$/,
        octavesBelow: 1,
      },
    ],
    layers: [{ velocity: 0.9, tags: ["sustain1"] }],
    range: [74, 108],
    seconds: 4.8,
    reference: 0.412,
    credit: vscoCredit("Piccolo", "piccolo", "a piccolo's held notes (one loudness)"),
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
    const v = (x[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    re += v * Math.cos(w * i);
    im += v * Math.sin(w * i);
  }
  return re * re + im * im;
}

/**
 * The note a recording sounds, as MIDI with cents: the named note refined ±70 cents by its first four
 * harmonics, then moved an octave if the harmonics say the file is named an octave off.
 */
export function measurePitch(x: Float32Array, from: number, named: number) {
  const to = Math.min(x.length, from + Math.round(0.4 * RATE));
  const fit = (m: number) => {
    let best = { cents: 0, power: -1 };
    for (let c = -70; c <= 70; c += 5) {
      const f = hz(m) * 2 ** (c / 1200);
      if (f * 4 > RATE / 2) continue;
      const p = [1, 2, 3, 4].reduce((s, k) => s + power(x, from, to, f * k), 0);
      if (p > best.power) best = { cents: c, power: p };
    }
    return best;
  };
  const here = fit(named);
  const f = hz(named) * 2 ** (here.cents / 1200);
  const sum = (ks: number[]) =>
    ks.reduce((s, k) => (f * k < RATE / 2 ? s + power(x, from, to, f * k) : s), 0);
  // An octave up: the odd harmonics of the named note (1, 3, 5) are all but missing. A weak
  // fundamental alone (low brass, a bassoon) keeps its 3rd and 5th.
  if (sum([1, 3, 5]) < sum([2, 4, 6]) * 0.03) return named + 12 + here.cents / 100;
  // An octave down: lines halfway between the named note's harmonics carry real energy.
  if (sum([0.5, 1.5, 2.5]) > sum([1, 2, 3]) * 0.25) return named - 12 + here.cents / 100;
  return named + here.cents / 100;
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

/** Cut from the attack to `seconds`, fade in 1 ms and out 0.4 s. */
function cut(x: Float32Array, seconds: number) {
  const start = onset(x);
  const out = x.slice(start, start + Math.round(seconds * RATE));
  const fadeIn = Math.min(44, out.length);
  for (let i = 0; i < fadeIn; i++) out[i]! *= i / fadeIn;
  const fadeOut = Math.min(Math.round(0.4 * RATE), out.length);
  for (let i = 0; i < fadeOut; i++) out[out.length - 1 - i]! *= i / fadeOut;
  return out;
}

/** Scale to `level` RMS over 0.5–2.5 s, never past PEAK. */
function level(x: Float32Array, target: number) {
  const now = rms(x, Math.round(0.5 * RATE), Math.round(2.5 * RATE));
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const gain = Math.min(target / Math.max(now, 1e-6), PEAK / Math.max(peak, 1e-6));
  for (let i = 0; i < x.length; i++) x[i]! *= gain;
  return x;
}

interface Source {
  midi: number;
  /** Tag → file path. */
  files: Map<string, string>;
}

function sourcesOf(build: Build): Source[] {
  const byNote = new Map<number, Source>();
  for (const part of build.parts) {
    for (const file of readdirSync(join(SOURCES, part.folder))) {
      const match = part.pattern.exec(file);
      if (!match) continue;
      const [, name, tag] = match;
      const [, letter, octave] = /^([A-G]#?)(-?\d)$/.exec(name!)!;
      const midi = PITCH[letter!]! + (Number(octave) + 1 + part.octavesBelow) * 12;
      if (part.from !== undefined && midi < part.from) continue;
      if (part.to !== undefined && midi > part.to) continue;
      if (midi < build.range[0] - 3 || midi > build.range[1] + 3) continue;
      const source = byNote.get(midi) ?? { midi, files: new Map() };
      source.files.set(tag!, join(SOURCES, part.folder, file));
      byNote.set(midi, source);
    }
  }
  return [...byNote.values()].sort((a, b) => a.midi - b.midi);
}

interface ManifestLayer {
  velocity: number;
  files: Record<string, string[]>;
}

function main() {
  const manifestPath = join(OUT, "manifest.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    source: string;
    license: string;
    instruments: Record<string, { notes: number[]; layers?: ManifestLayer[] }>;
  };
  let license = readFileSync(join(OUT, "LICENSE.md"), "utf8");
  let total = 0;
  for (const build of BUILDS) {
    if (ONLY && build.id !== ONLY) continue;
    const entry = manifest.instruments[build.id];
    if (!entry) throw new Error(`the manifest has no ${build.id}`);
    const sources = sourcesOf(build);
    if (!sources.length) throw new Error(`no ${build.id} sources`);

    if (PROBE) {
      for (const source of sources)
        for (const [tag, path] of source.files) {
          const x = decode(path);
          const start = onset(x);
          const sounded = measurePitch(x, start + Math.round(0.3 * RATE), source.midi);
          console.log(
            `${build.id.padEnd(12)} ${String(source.midi).padStart(3)} ${tag.padEnd(9)} measures ${sounded.toFixed(2)}  rms ${rms(x, start + Math.round(0.5 * RATE), start + Math.round(2.5 * RATE)).toFixed(3)}  ${(x.length / RATE).toFixed(1)} s  ${path.split("/").pop()}`,
          );
        }
      continue;
    }

    // The MS Basic notes, kept where the library doesn't reach (below).
    const old = new Map<number, Buffer>();
    for (const midi of entry.notes)
      old.set(midi, readFileSync(join(OUT, build.id, `${midi}.mp3`)));

    rmSync(join(OUT, build.id), { recursive: true, force: true });
    mkdirSync(join(OUT, build.id), { recursive: true });
    const layered = build.layers.length > 1;
    const loud = build.layers.at(-1)!;
    const layers: ManifestLayer[] = build.layers.map((layer) => ({
      velocity: layer.velocity,
      files: {},
    }));
    const notes: number[] = [];
    let bytes = 0;
    const write = (path: string, samples: Float32Array) => {
      const file = encode(samples);
      bytes += file.length;
      writeFileSync(join(OUT, path), file);
    };
    for (const source of sources) {
      const plainPath = `${build.id}/${source.midi}.mp3`;
      let plain = false;
      // Loud first, so a note the loud layer lacks can take its plain sample from a softer one.
      for (let index = build.layers.length - 1; index >= 0; index--) {
        const layer = build.layers[index]!;
        // The first of the layer's tags this note has that sounds its name.
        let x: Float32Array | undefined;
        for (const tag of layer.tags.filter((t) => source.files.has(t))) {
          const take = decode(source.files.get(tag)!);
          const sounded = measurePitch(
            take,
            onset(take) + Math.round(0.3 * RATE),
            source.midi,
          );
          if (Math.abs(sounded - source.midi) <= 0.5) {
            x = take;
            break;
          }
          console.warn(
            `  ${build.id} ${source.midi} ${tag}: sounds ${sounded.toFixed(2)}; left out`,
          );
        }
        if (!x) continue;
        const shaped = cut(x, build.seconds);
        if (layer === loud || !plain) {
          // The plain sample plays at the loud layer's level.
          write(plainPath, level(shaped.slice(), build.reference * loud.velocity));
          plain = true;
          if (layer === loud) {
            if (layered) layers[index]!.files[source.midi] = [plainPath];
            continue;
          }
        }
        if (!layered) continue;
        mkdirSync(join(OUT, build.id, "soft"), { recursive: true });
        const path = `${build.id}/soft/${source.midi}-1.mp3`;
        write(path, level(shaped, build.reference * layer.velocity));
        layers[index]!.files[source.midi] = [path];
      }
      if (plain) notes.push(source.midi);
    }
    if (!notes.length) throw new Error(`no ${build.id} note kept`);
    // MS Basic notes more than two semitones past the recorded ends stay, so no note stretches further.
    const lowest = Math.min(...notes);
    const highest = Math.max(...notes);
    const kept: number[] = [];
    for (const [midi, file] of old) {
      if (midi >= lowest - 2 && midi <= highest + 2) continue;
      writeFileSync(join(OUT, build.id, `${midi}.mp3`), file);
      bytes += file.length;
      notes.push(midi);
      kept.push(midi);
    }
    entry.notes = notes.sort((a, b) => a - b);
    if (layered) entry.layers = layers;
    else delete entry.layers;
    total += bytes;
    console.log(
      `${build.id.padEnd(12)} ${notes.length - kept.length} recorded notes (${lowest}–${highest})${kept.length ? `, MS Basic kept: ${kept.join(", ")}` : ""}, ${(bytes / 1024).toFixed(0)} KB`,
    );

    const heading = build.credit.split("\n")[0]!;
    const marker = `\n\n---\n\n${heading}\n`;
    const at = license.indexOf(marker);
    if (at < 0) license = `${license.trimEnd()}\n\n---\n\n${build.credit}\n`;
    else {
      const rest = license.slice(at + marker.length);
      const next = rest.indexOf("\n\n---\n\n# ");
      license =
        license.slice(0, at) +
        `\n\n---\n\n${build.credit}` +
        (next < 0 ? "\n" : rest.slice(next));
    }
  }
  if (PROBE) return;
  const line =
    "violin, viola, string ensemble, French horn, trombone, tuba, bassoon, flute, oboe and piccolo from VSCO 2 CE with soft and loud layers";
  if (!manifest.source.includes(line)) {
    manifest.source += `; ${line}`;
    manifest.license += "; VSCO 2 CE orchestra CC0";
  }
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(OUT, "LICENSE.md"), license);
  console.log(`total ${(total / 1024).toFixed(0)} KB`);
}

main();
