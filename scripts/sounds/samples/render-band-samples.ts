/**
 * Builds the band's recorded basses and guitar from free sample libraries, replacing the MS Basic
 * renders of the same instruments: each note at a soft and a loud layer, twice (two takes of every
 * note, so a repeated note never sounds stamped out). The SDK picks the layer nearest a note's
 * velocity and alternates the takes (samples.ts).
 *
 *   npx tsx scripts/sounds/samples/render-band-samples.ts [--probe] [--only electric-bass]
 *
 * Sources (not committed; see docs/features/tools/band-sound.md for where to get them), unpacked under
 * ~/.cache/practice-lab-band-sound/src/:
 *   fashionbass/ Karoryfer Samples "Fashionbass" (a Jazz-style bass), CC0: the p and f takes 1 and 2 of
 *                d1 f1 ab1 b1 d2 f2 ab2 b2 d3 f3 ab3 b3 d4 from its notes/ folder (58 MB). It replaced
 *                Growlybass (sound review round 1: "Weird fret buzz on this... replace it").
 *   doublebass/  D. Smolken's 1958 Otto Rubner double bass, pizzicato, CC0
 *   gretsch/     Karoryfer Samples "Black And Green Guitars" (the green Gretsch Anniversary), CC0
 * Run it after render-sounds.ts (that script rewrites the manifest and these folders) and before
 * build-grooves.ts. --probe only prints each source note's measured pitch; --only builds one instrument
 * (the others keep their files, retuned since by retune-samples.ts).
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { Mp3Encoder } from "@breezystack/lamejs";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SOURCES = `${homedir()}/.cache/practice-lab-band-sound/src/`;
const OUT = `${ROOT}apps/sandbox/public/sounds/ms-basic/`;
const RATE = 44_100;
const PEAK = 0.95;
const PROBE = process.argv.includes("--probe");
const ONLY = process.argv.includes("--only")
  ? process.argv[process.argv.indexOf("--only") + 1]
  : undefined;

const NAMES: Record<string, number> = {
  c: 0,
  db: 1,
  d: 2,
  eb: 3,
  e: 4,
  f: 5,
  gb: 6,
  g: 7,
  ab: 8,
  a: 9,
  bb: 10,
  b: 11,
};
/** "eb3" → MIDI, with C4 = 60. */
const midiOf = (name: string) => {
  const match = /^([a-g]b?)(-?\d)$/.exec(name)!;
  return NAMES[match[1]!]! + (Number(match[2]) + 1) * 12;
};

interface Layer {
  /** The velocity (0–1) this layer was played at; the SDK picks the nearest. */
  velocity: number;
  /** Folder under the instrument, e.g. "soft". */
  dir: string;
  /** Source file for a note name and take number (1, 2). */
  file: (note: string, take: number) => string;
  takes: number;
}

interface Build {
  id: string;
  folder: string;
  /** Source note names, and how many semitones the library's names sit above sounding pitch. */
  notes: string[];
  namedAbove: number;
  layers: Layer[];
  seconds: number;
  kbps: number;
  /**
   * Loudness of the MS Basic instrument this replaces (mean RMS of each note's first 500 ms at full
   * gain, measured 10 Dec 2026), so the band's mix keeps its balance. A layer is scaled to this × its
   * velocity and the SDK plays it at (note velocity ÷ layer velocity).
   */
  reference: number;
  credit: string;
}

const BUILDS: Build[] = [
  {
    id: "electric-bass",
    folder: "fashionbass",
    notes: "d1 f1 ab1 b1 d2 f2 ab2 b2 d3 f3 ab3 b3 d4".split(" "),
    namedAbove: 0,
    layers: [
      {
        velocity: 0.5,
        dir: "soft",
        takes: 2,
        file: (note, take) => `${note}_p_rr${take}.wav`,
      },
      {
        velocity: 0.9,
        dir: "loud",
        takes: 2,
        file: (note, take) => `${note}_f_rr${take}.wav`,
      },
    ],
    seconds: 2.8,
    kbps: 64,
    reference: 0.227,
    credit: `# Electric bass: Fashionbass

The electric bass samples (electric-bass/) are from **Fashionbass** by **Karoryfer Samples** (a Jazz-style
bass played by D. Smolken, recorded direct; https://github.com/sfzinstruments/karoryfer.fashionbass),
released under **CC0 1.0** (public domain; no credit required, given anyway). Changes: a soft and a loud
layer and two takes of every minor third, shortened with a fade, levelled, encoded as mono MP3.`,
  },
  {
    id: "acoustic-bass",
    folder: "doublebass",
    notes: "c1 eb1 g1 bb1 d2 f2 a2 c3 e3 g3 a3".split(" "),
    namedAbove: 0,
    layers: [
      {
        velocity: 0.5,
        dir: "soft",
        takes: 2,
        file: (note, take) => `pizz_${note}_p${"ab"[take - 1]}.wav`,
      },
      {
        velocity: 0.9,
        dir: "loud",
        takes: 2,
        file: (note, take) => `pizz_${note}_f${"ab"[take - 1]}.wav`,
      },
    ],
    seconds: 2.8,
    kbps: 64,
    reference: 0.207,
    credit: `# Upright bass: D. Smolken's double bass

The upright bass samples (acoustic-bass/) are pizzicato notes of a 1958 Otto Rubner double bass played
and recorded by **D. Smolken** (https://github.com/sfzinstruments/dsmolken.double-bass), released under
**CC0 1.0** (public domain; no credit required, given anyway). Changes: a soft and a loud layer and two
takes of each sampled note, shortened with a fade, levelled, encoded as mono MP3.`,
  },
  {
    id: "electric-guitar",
    folder: "gretsch",
    notes: "e3 g3 bb3 db4 e4 g4 bb4 db5 e5 g5 bb5 db6 e6 g6 bb6 db7".split(" "),
    namedAbove: 12,
    layers: [
      {
        velocity: 0.6,
        dir: "soft",
        takes: 2,
        file: (note, take) => `twang_${note}_mf_rr${take}.wav`,
      },
      {
        velocity: 0.95,
        dir: "loud",
        takes: 1,
        file: (note, take) => `twang_${note}_f_rr${take}.wav`,
      },
    ],
    seconds: 3.2,
    kbps: 80,
    reference: 0.141,
    credit: `# Clean electric guitar: Black And Green Guitars

The clean electric guitar samples (electric-guitar/) are the green Gretsch Anniversary from **Black And
Green Guitars** by **Karoryfer Samples**, recorded by Brian Wood
(https://github.com/sfzinstruments/karoryfer.black-and-green-guitars), released under **CC0 1.0**
(public domain; no credit required, given anyway). Changes: two layers of every minor third (two takes
of the softer one), shortened with a fade, levelled, encoded as mono MP3.`,
  },
];

/** A WAV file (16/24/32-bit PCM or 32-bit float) as mono samples. */
function readWav(data: Buffer): Float32Array {
  let p = 12;
  let format = 1;
  let channels = 1;
  let bits = 16;
  let rate = RATE;
  while (p + 8 <= data.length) {
    const id = data.toString("latin1", p, p + 4);
    const size = data.readUInt32LE(p + 4);
    if (id === "fmt ") {
      format = data.readUInt16LE(p + 8);
      channels = data.readUInt16LE(p + 10);
      rate = data.readUInt32LE(p + 12);
      bits = data.readUInt16LE(p + 22);
      if (format === 0xfffe) format = data.readUInt16LE(p + 32);
    } else if (id === "data") {
      if (rate !== RATE) throw new Error(`expected ${RATE} Hz, got ${rate}`);
      const bytes = bits / 8;
      const frames = Math.floor(
        Math.min(size, data.length - p - 8) / (bytes * channels),
      );
      const mono = new Float32Array(frames);
      for (let i = 0; i < frames; i++) {
        let sum = 0;
        for (let c = 0; c < channels; c++) {
          const at = p + 8 + (i * channels + c) * bytes;
          sum +=
            format === 3
              ? data.readFloatLE(at)
              : bits === 16
                ? data.readInt16LE(at) / 32768
                : bits === 24
                  ? data.readIntLE(at, 3) / 8388608
                  : data.readInt32LE(at) / 2147483648;
        }
        mono[i] = sum / channels;
      }
      return mono;
    }
    p += 8 + size + (size % 2);
  }
  throw new Error("no audio in the WAV file");
}

/** The pitch (MIDI, fractional) of a note, from the autocorrelation of 0.1–0.4 s in. */
function pitchOf(samples: Float32Array) {
  const start = Math.floor(0.1 * RATE);
  const length = Math.min(
    Math.floor(0.3 * RATE),
    samples.length - start - 2000,
  );
  if (length < 2000) return NaN;
  const lags: number[] = [];
  const minLag = Math.floor(RATE / 1600);
  const maxLag = Math.floor(RATE / 28);
  let best = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    let a = 0;
    let b = 0;
    for (let i = 0; i < length - maxLag; i += 2) {
      const x = samples[start + i]!;
      const y = samples[start + i + lag]!;
      sum += x * y;
      a += x * x;
      b += y * y;
    }
    const value = sum / Math.sqrt(a * b + 1e-12);
    lags[lag] = value;
    best = Math.max(best, value);
  }
  // The shortest lag that is nearly as good as the best is the fundamental (not an octave below).
  for (let lag = minLag + 1; lag < maxLag; lag++)
    if (
      lags[lag]! >= best * 0.92 &&
      lags[lag]! >= lags[lag - 1]! &&
      lags[lag]! >= lags[lag + 1]!
    )
      return 69 + 12 * Math.log2(RATE / lag / 440);
  return NaN;
}

function shape(samples: Float32Array, seconds: number) {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  let first = 0;
  while (first < samples.length && Math.abs(samples[first]!) < peak * 0.01)
    first++;
  first = Math.max(0, first - 64);
  const cut = samples.slice(
    first,
    Math.min(samples.length, first + Math.floor(seconds * RATE)),
  );
  // In from silence over 1 ms (the start is cut just before the pluck), out over the last 0.4 s.
  const fadeIn = Math.min(44, cut.length);
  for (let i = 0; i < fadeIn; i++) cut[i]! *= i / fadeIn;
  const fadeOut = Math.min(Math.floor(0.4 * RATE), cut.length);
  for (let i = 0; i < fadeOut; i++) cut[cut.length - 1 - i]! *= i / fadeOut;
  return cut;
}

const rmsOf = (samples: Float32Array) => {
  const n = Math.min(samples.length, Math.floor(0.5 * RATE));
  let sum = 0;
  for (let i = 0; i < n; i++) sum += samples[i]! * samples[i]!;
  return Math.sqrt(sum / Math.max(1, n));
};
const peakOf = (samples: Float32Array) =>
  samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0);

function mp3(samples: Float32Array, gain: number, kbps: number) {
  const encoder = new Mp3Encoder(1, RATE, kbps);
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++)
    pcm[i] = Math.max(
      -32768,
      Math.min(32767, Math.round(samples[i]! * gain * 32767)),
    );
  const bytes = (chunk: ArrayBufferView) =>
    new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
  const parts: Uint8Array[] = [];
  for (let i = 0; i < pcm.length; i += 1152)
    parts.push(bytes(encoder.encodeBuffer(pcm.subarray(i, i + 1152))));
  parts.push(bytes(encoder.flush()));
  return Buffer.concat(parts);
}

interface ManifestLayer {
  velocity: number;
  /** MIDI note → its takes' paths. */
  files: Record<string, string[]>;
}

async function main() {
  const manifestPath = `${OUT}manifest.json`;
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    source: string;
    license: string;
    instruments: Record<
      string,
      {
        name: string;
        release: number;
        notes: number[];
        layers?: ManifestLayer[];
      }
    >;
  };
  let license = await readFile(`${OUT}LICENSE.md`, "utf8");
  let total = 0;
  for (const build of BUILDS) {
    if (ONLY && build.id !== ONLY) continue;
    const entry = manifest.instruments[build.id];
    if (!entry) throw new Error(`the manifest has no ${build.id}`);
    if (!PROBE) {
      await rm(`${OUT}${build.id}`, { recursive: true, force: true });
      for (const layer of build.layers)
        await mkdir(`${OUT}${build.id}/${layer.dir}`, { recursive: true });
    }
    const layers: ManifestLayer[] = [];
    const notes = build.notes.map((name) => midiOf(name) - build.namedAbove);
    let bytes = 0;
    const loudest = build.layers.reduce((a, b) =>
      b.velocity > a.velocity ? b : a,
    );
    for (const layer of build.layers) {
      const files: Record<string, string[]> = {};
      for (const [index, name] of build.notes.entries()) {
        const midi = notes[index]!;
        for (let take = 1; take <= layer.takes; take++) {
          const source = readWav(
            await readFile(
              `${SOURCES}${build.folder}/${layer.file(name, take)}`,
            ),
          );
          const pitch = pitchOf(source);
          if (PROBE) {
            console.log(
              `${build.id} ${layer.file(name, take).padEnd(24)} wants ${midi}  measures ${pitch.toFixed(2)}  ${(source.length / RATE).toFixed(1)} s`,
            );
            continue;
          }
          if (Number.isFinite(pitch) && Math.abs(pitch - midi) > 0.6)
            console.warn(
              `  ${build.id} ${name} take ${take}: measured ${pitch.toFixed(2)}, expected ${midi}`,
            );
          const cut = shape(source, build.seconds);
          const gain = Math.min(
            (build.reference * layer.velocity) / Math.max(rmsOf(cut), 1e-6),
            PEAK / Math.max(peakOf(cut), 1e-6),
          );
          // The loudest layer's first take is also the instrument's plain sample set (<id>/<note>.mp3),
          // which is what plays if the layers can't be loaded.
          const path =
            layer === loudest && take === 1
              ? `${build.id}/${midi}.mp3`
              : `${build.id}/${layer.dir}/${midi}-${take}.mp3`;
          const file = mp3(cut, gain, build.kbps);
          bytes += file.length;
          await writeFile(`${OUT}${path}`, file);
          (files[midi] ??= []).push(path);
        }
      }
      layers.push({ velocity: layer.velocity, files });
    }
    if (PROBE) continue;
    entry.notes = notes;
    entry.layers = layers.sort((a, b) => a.velocity - b.velocity);
    total += bytes;
    console.log(
      `${build.id.padEnd(16)} ${notes.length} notes, ${(bytes / 1024).toFixed(0)} KB`,
    );
    const marker = `\n\n---\n\n${build.credit.split("\n")[0]}\n`;
    const section = `\n\n---\n\n${build.credit}\n`;
    const start = license.indexOf(marker);
    const rest = start < 0 ? "" : license.slice(start + marker.length);
    const next = rest.indexOf("\n\n---\n\n# ");
    license =
      start < 0
        ? license.trimEnd() + section
        : license.slice(0, start) +
          section.trimEnd() +
          (next < 0 ? "\n" : rest.slice(next));
  }
  if (PROBE) return;
  // Round 1 replaced Growlybass with Fashionbass (and its LICENSE.md section with Fashionbass's).
  manifest.source = manifest.source.replace("Growlybass", "Fashionbass");
  manifest.license = manifest.license.replace("Growlybass", "Fashionbass");
  license = license.replace(
    /\n\n---\n\n# Electric bass: Growlybass\n[\s\S]*?(?=\n\n---\n\n# |$)/,
    "",
  );
  if (!manifest.source.includes("Fashionbass")) {
    manifest.source +=
      "; electric bass from Karoryfer's Fashionbass, upright bass from D. Smolken's double bass, clean electric guitar from Karoryfer's Black And Green Guitars, each with velocity layers and two takes";
    manifest.license +=
      "; Fashionbass, D. Smolken double bass and Black And Green Guitars CC0";
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  await writeFile(`${OUT}LICENSE.md`, license);
  console.log(`total ${(total / 1024).toFixed(0)} KB`);
}

await main();
