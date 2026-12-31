/**
 * Replaces the MS Basic renders of the cello, double bass and clarinet with real recordings of held
 * notes from the Versilian Community Sample Library (VSCO 2 CE, CC0). The MS Basic ones are nearly
 * pure tones in the middle of their range, so as drones they sounded like a sine wave (Bryan, 11 Dec).
 * One loudness layer, the notes the library recorded (the manifest lists them; the SDK picks the
 * nearest and changes its speed), each note shortened to the length of the other sustaining samples.
 *
 *   npx tsx scripts/sounds/samples/render-orchestra-samples.ts [--probe]
 *
 * Sources (not committed) under .cache/soundfonts/vsco2/, from https://github.com/sgossner/VSCO-2-CE:
 *   Strings/Cello Section/susvib/susvib_<note>_v3_1.wav
 *   Strings/Solo Contrabass/SusVib/BKCtbss_SusVib_<note>_v3_rr1.wav
 *   Woodwinds/Clarinet/susLong/DCClar_susLong_<note>_v2_rr1_sum.wav
 * Run it after render-sounds.ts (that script rewrites the manifest and these folders).
 * --probe only prints each source note's measured pitch.
 */
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Mp3Encoder } from "@breezystack/lamejs";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SOURCES = `${ROOT}.cache/soundfonts/vsco2/`;
const OUT = `${ROOT}apps/sandbox/public/sounds/ms-basic/`;
const RATE = 44_100;
const PEAK = 0.95;
const KBPS = 80;
/** As long as the MS Basic sustaining renders (4 s held and a release), which the drone loop expects. */
const SECONDS = 4.8;
/**
 * Loudness of the MS Basic renders these replace: median RMS of 0.5–2.5 s, measured 11 Dec 2026.
 * Each note is scaled to this, so tools and the band keep their balance.
 */
const REFERENCE = 0.31;
const PROBE = process.argv.includes("--probe");

const NAMES: Record<string, number> = {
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

interface Build {
  id: string;
  folder: string;
  /** The library's file name for each recorded note; the note name is the first capture. */
  pattern: RegExp;
  /** Octaves the library's note names sit below sounding pitch (it calls middle C "C3"). */
  octavesBelow: number;
  credit: string;
}

const BUILDS: Build[] = [
  {
    id: "cello",
    folder: "Strings/Cello Section/susvib",
    pattern: /^susvib_([A-G]#?\d)_v3_1\.wav$/,
    octavesBelow: 1,
    credit: `# Cello, double bass and clarinet: VSCO 2 Community Edition

The cello (cello/), double bass (contrabass/) and clarinet (clarinet/) samples are held notes from the
**Versilian Community Sample Library 2, Community Edition** by **Versilian Studios** (cello section with
vibrato, solo double bass with vibrato, clarinet; https://github.com/sgossner/VSCO-2-CE), released under
**CC0 1.0** (public domain; no credit required, given anyway). Changes: one loudness layer, shortened
to 4.8 s with a fade, levelled, encoded as mono MP3.`,
  },
  {
    id: "contrabass",
    folder: "Strings/Solo Contrabass/SusVib",
    pattern: /^BKCtbss_SusVib_([A-G]#?\d)_v3_rr1\.wav$/,
    octavesBelow: 1,
    credit: "",
  },
  {
    id: "clarinet",
    folder: "Woodwinds/Clarinet/susLong",
    pattern: /^DCClar_susLong_([A-G]#?\d)_v2_rr1_sum\.wav$/,
    octavesBelow: 1,
    credit: "",
  },
];

/** A WAV file (16/24/32-bit PCM or 32-bit float) as mono samples, at 44.1 kHz. */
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
      return rate === RATE ? mono : resample(mono, rate);
    }
    p += 8 + size + (size % 2);
  }
  throw new Error("no audio in the WAV file");
}

/** Linear resampling to 44.1 kHz (the library is 44.1 or 48 kHz). */
function resample(samples: Float32Array, rate: number) {
  const out = new Float32Array(Math.floor((samples.length * RATE) / rate));
  for (let i = 0; i < out.length; i++) {
    const at = (i * rate) / RATE;
    const j = Math.floor(at);
    const f = at - j;
    out[i] = samples[j]! * (1 - f) + (samples[j + 1] ?? 0) * f;
  }
  return out;
}

/** The pitch (MIDI, fractional) of a held note, from the autocorrelation of 1.0–1.3 s in. */
function pitchOf(samples: Float32Array) {
  const start = Math.floor(1.0 * RATE);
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
  for (let lag = minLag + 1; lag < maxLag; lag++)
    if (
      lags[lag]! >= best * 0.92 &&
      lags[lag]! >= lags[lag - 1]! &&
      lags[lag]! >= lags[lag + 1]!
    )
      return 69 + 12 * Math.log2(RATE / lag / 440);
  return NaN;
}

/** From just before the bow or breath starts, SECONDS long, fading out over the last 0.4 s. */
function shape(samples: Float32Array) {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  let first = 0;
  while (first < samples.length && Math.abs(samples[first]!) < peak * 0.01)
    first++;
  first = Math.max(0, first - 64);
  const cut = samples.slice(
    first,
    Math.min(samples.length, first + Math.floor(SECONDS * RATE)),
  );
  const fadeIn = Math.min(44, cut.length);
  for (let i = 0; i < fadeIn; i++) cut[i]! *= i / fadeIn;
  const fadeOut = Math.min(Math.floor(0.4 * RATE), cut.length);
  for (let i = 0; i < fadeOut; i++) cut[cut.length - 1 - i]! *= i / fadeOut;
  return cut;
}

/** RMS of the held part, 0.5–2.5 s in (as the reference was measured). */
const heldRms = (samples: Float32Array) => {
  const from = Math.floor(0.5 * RATE);
  const to = Math.min(samples.length, Math.floor(2.5 * RATE));
  let sum = 0;
  for (let i = from; i < to; i++) sum += samples[i]! * samples[i]!;
  return Math.sqrt(sum / Math.max(1, to - from));
};
const peakOf = (samples: Float32Array) =>
  samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0);

function mp3(samples: Float32Array, gain: number) {
  const encoder = new Mp3Encoder(1, RATE, KBPS);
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

async function main() {
  const manifestPath = `${OUT}manifest.json`;
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    source: string;
    license: string;
    instruments: Record<
      string,
      { name: string; release: number; notes: number[] }
    >;
  };
  let license = await readFile(`${OUT}LICENSE.md`, "utf8");
  let total = 0;
  for (const build of BUILDS) {
    const entry = manifest.instruments[build.id];
    if (!entry) throw new Error(`the manifest has no ${build.id}`);
    const sources = (await readdir(`${SOURCES}${build.folder}`))
      .map((file) => ({ file, match: build.pattern.exec(file) }))
      .filter((source) => source.match)
      .map(({ file, match }) => {
        const [, letter, octave] = /^([A-G]#?)(\d)$/.exec(match![1]!)!;
        const midi =
          NAMES[letter!]! + (Number(octave) + 1 + build.octavesBelow) * 12;
        return { file, midi };
      })
      .sort((a, b) => a.midi - b.midi);
    if (!sources.length) throw new Error(`no ${build.id} sources`);
    if (!PROBE) {
      await rm(`${OUT}${build.id}`, { recursive: true, force: true });
      await mkdir(`${OUT}${build.id}`, { recursive: true });
    }
    let bytes = 0;
    const kept: number[] = [];
    for (const { file, midi } of sources) {
      const source = readWav(
        await readFile(`${SOURCES}${build.folder}/${file}`),
      );
      const pitch = pitchOf(source);
      if (PROBE) {
        console.log(
          `${build.id} ${file.padEnd(38)} wants ${midi}  measures ${pitch.toFixed(2)}  ${(source.length / RATE).toFixed(1)} s`,
        );
        continue;
      }
      // A note that isn't the pitch its name says is left out (the nearest other note plays instead).
      if (!Number.isFinite(pitch) || Math.abs(pitch - midi) > 0.6) {
        console.warn(
          `  ${build.id} ${file}: measured ${pitch.toFixed(2)}, expected ${midi}; left out`,
        );
        continue;
      }
      const cut = shape(source);
      const gain = Math.min(
        REFERENCE / Math.max(heldRms(cut), 1e-6),
        PEAK / Math.max(peakOf(cut), 1e-6),
      );
      const encoded = mp3(cut, gain);
      bytes += encoded.length;
      await writeFile(`${OUT}${build.id}/${midi}.mp3`, encoded);
      kept.push(midi);
    }
    if (PROBE) continue;
    entry.notes = kept;
    total += bytes;
    console.log(
      `${build.id.padEnd(12)} ${kept.length} notes (${entry.notes[0]}–${entry.notes.at(-1)}), ${(bytes / 1024).toFixed(0)} KB`,
    );
    if (!build.credit) continue;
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
  if (!manifest.source.includes("VSCO")) {
    manifest.source +=
      "; cello, double bass and clarinet from the Versilian Community Sample Library (VSCO 2 CE)";
    manifest.license += "; VSCO 2 CE CC0";
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  await writeFile(`${OUT}LICENSE.md`, license);
  console.log(`total ${(total / 1024).toFixed(0)} KB`);
}

await main();
