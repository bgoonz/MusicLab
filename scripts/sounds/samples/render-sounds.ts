/**
 * Renders the sampled instruments and drum kit from MuseScore's "MS Basic" SoundFont (MIT) into
 * small per-note MP3s served by the sandbox.
 *
 *   npx tsx scripts/sounds/samples/render-sounds.ts            (expects .cache/soundfonts/MS Basic.sf3)
 *
 * Output: apps/sandbox/public/sounds/ms-basic/{<instrument>/<midi>.mp3, drums/<name>.mp3,
 * manifest.json, LICENSE.md}. Rendering is dry (no reverb/chorus) and mono, so tools can add
 * their own effects and files stay small.
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Mp3Encoder } from "@breezystack/lamejs";
import { SoundBankLoader, SpessaSynthProcessor } from "spessasynth_core";
import {
  DRUM_KIT,
  SAMPLED_INSTRUMENTS,
  sampleNotes,
  type SampledInstrument,
} from "../../../packages/sdk/src/sound/sound-catalog";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SOUNDFONT = `${ROOT}.cache/soundfonts/MS Basic.sf3`;
const LICENSE = `${ROOT}.cache/soundfonts/MS Basic_License.md`;
const OUT = `${ROOT}apps/sandbox/public/sounds/ms-basic/`;
const RATE = 44_100;
const KBPS = 80;
const CHUNK = 4_096;
const VELOCITY = 100;
const PEAK = 0.89; // -1 dBFS
const SILENCE = 0.0003;

const only = process.argv.slice(2);

async function main() {
  const bank = SoundBankLoader.fromArrayBuffer(
    (await readFile(SOUNDFONT)).buffer as ArrayBuffer,
  );
  const synth = new SpessaSynthProcessor(RATE, {
    effectsEnabled: false,
    eventsEnabled: false,
    maxBufferSize: CHUNK,
  });
  synth.soundBankManager.addSoundBank(bank, "ms-basic");
  await synth.ready;

  /** Play one note on a channel and capture it: `hold` seconds held, then up to `tail` seconds of release. */
  function render(
    channel: number,
    note: number,
    hold: number,
    tail: number,
  ): Float32Array {
    const total = Math.ceil((hold + tail) * RATE);
    const left = new Float32Array(total);
    const right = new Float32Array(total);
    synth.noteOn(channel, note, VELOCITY);
    const offAt = Math.floor(hold * RATE);
    for (let i = 0; i < total; i += CHUNK) {
      if (i <= offAt && offAt < i + CHUNK) {
        const first = offAt - i;
        if (first > 0) synth.process(left, right, i, first);
        synth.noteOff(channel, note);
        const rest = Math.min(CHUNK, total - i) - first;
        if (rest > 0) synth.process(left, right, offAt, rest);
      } else {
        synth.process(left, right, i, Math.min(CHUNK, total - i));
      }
    }
    synth.stopAll(true);
    // Flush any remaining voices so the next note starts clean.
    const scratchL = new Float32Array(CHUNK);
    const scratchR = new Float32Array(CHUNK);
    synth.process(scratchL, scratchR, 0, CHUNK);

    const mono = new Float32Array(total);
    for (let i = 0; i < total; i++) mono[i] = (left[i]! + right[i]!) / 2;
    let end = total;
    while (end > 0 && Math.abs(mono[end - 1]!) < SILENCE) end--;
    // A short fade so trimming never leaves a click.
    const trimmed = mono.slice(0, Math.min(total, end + 256));
    const fade = Math.min(256, trimmed.length);
    for (let i = 0; i < fade; i++) trimmed[trimmed.length - 1 - i]! *= i / fade;
    return trimmed;
  }

  /** Fundamental frequency of a steady part of the note, by autocorrelation (a "did it render right" check). */
  function detectPitch(samples: Float32Array, expectedHz: number) {
    const start = Math.floor(0.15 * RATE);
    const size = Math.min(8192, samples.length - start);
    if (size < 2048) return null;
    const frame = samples.subarray(start, start + size);
    const minLag = Math.floor(RATE / (expectedHz * 1.5));
    const maxLag = Math.ceil(RATE / (expectedHz / 1.5));
    let bestLag = 0;
    let best = -Infinity;
    for (let lag = minLag; lag <= maxLag && lag < size / 2; lag++) {
      let sum = 0;
      for (let i = 0; i + lag < size; i++) sum += frame[i]! * frame[i + lag]!;
      if (sum > best) {
        best = sum;
        bestLag = lag;
      }
    }
    return bestLag ? RATE / bestLag : null;
  }

  function describe(samples: Float32Array, note: number) {
    const expected = 440 * 2 ** ((note - 69) / 12);
    const hz = detectPitch(samples, expected);
    const cents = hz ? Math.round(1200 * Math.log2(hz / expected)) : null;
    let sum = 0;
    for (const s of samples) sum += s * s;
    const rms = Math.sqrt(sum / samples.length);
    return `note ${note}: ${(samples.length / RATE).toFixed(2)}s, rms ${rms.toFixed(3)}, pitch ${cents === null ? "?" : `${cents >= 0 ? "+" : ""}${cents}¢`}`;
  }

  function peak(buffers: Float32Array[]) {
    let max = 0;
    for (const buffer of buffers)
      for (const s of buffer) max = Math.max(max, Math.abs(s));
    return max;
  }

  function mp3(samples: Float32Array, gain: number) {
    const encoder = new Mp3Encoder(1, RATE, KBPS);
    const pcm = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++)
      pcm[i] = Math.max(
        -32768,
        Math.min(32767, Math.round(samples[i]! * gain * 32767)),
      );
    // lamejs actually returns Int8Arrays despite its types; view them as bytes.
    const bytes = (chunk: ArrayBufferView) =>
      new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
    const parts: Uint8Array[] = [];
    for (let i = 0; i < pcm.length; i += 1152)
      parts.push(bytes(encoder.encodeBuffer(pcm.subarray(i, i + 1152))));
    parts.push(bytes(encoder.flush()));
    return Buffer.concat(parts);
  }

  const manifest: {
    source: string;
    license: string;
    instruments: Record<
      string,
      { name: string; release: number; notes: number[] }
    >;
    drums: Record<string, string>;
  } = {
    source:
      'MuseScore "MS Basic" SoundFont (MuseScore_General by S. Christian Collins), rendered dry and mono',
    license: "MIT — see LICENSE.md",
    instruments: {},
    drums: {},
  };

  if (only.length === 0) await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  let bytes = 0;

  const instruments: readonly SampledInstrument[] = SAMPLED_INSTRUMENTS;
  for (const instrument of instruments) {
    if (only.length && !only.includes(instrument.id)) continue;
    const started = Date.now();
    synth.programChange(0, instrument.program);
    const notes = sampleNotes(instrument);
    const hold = instrument.sustain ? 4 : 2.6;
    const tail = instrument.sustain ? 0.8 : 1.6;
    const rendered = notes.map((note) => render(0, note, hold, tail));
    // One gain per instrument keeps the natural balance between its notes.
    const gain = PEAK / Math.max(peak(rendered), 1e-6);
    await mkdir(`${OUT}${instrument.id}`, { recursive: true });
    for (const [i, note] of notes.entries()) {
      const file = mp3(rendered[i]!, gain);
      bytes += file.length;
      await writeFile(`${OUT}${instrument.id}/${note}.mp3`, file);
    }
    manifest.instruments[instrument.id] = {
      name: instrument.name,
      release: instrument.release,
      notes,
    };
    const middle = Math.floor(notes.length / 2);
    console.log(
      `${instrument.id.padEnd(16)} ${String(notes.length).padStart(2)} samples · ${((Date.now() - started) / 1000).toFixed(1)}s · check ${describe(rendered[middle]!, notes[middle]!)}`,
    );
  }

  if (only.length === 0 || only.includes("drums")) {
    // Channel 10 (index 9) is the General MIDI drum channel; program 0 is the standard kit.
    synth.programChange(9, 0);
    const names = Object.keys(DRUM_KIT) as (keyof typeof DRUM_KIT)[];
    const rendered = names.map((name) =>
      render(
        9,
        DRUM_KIT[name],
        name === "crash" || name === "ride" ? 3 : 1.2,
        0.4,
      ),
    );
    const gain = PEAK / Math.max(peak(rendered), 1e-6);
    await mkdir(`${OUT}drums`, { recursive: true });
    for (const [i, name] of names.entries()) {
      const file = mp3(rendered[i]!, gain);
      bytes += file.length;
      await writeFile(`${OUT}drums/${name}.mp3`, file);
      manifest.drums[name] = `drums/${name}.mp3`;
    }
    const silent = names.filter((_, i) => peak([rendered[i]!]) < 0.002);
    console.log(
      `drums            ${names.length} samples${silent.length ? ` · SILENT: ${silent.join(", ")}` : " · all audible"}`,
    );
  }

  if (only.length === 0) {
    await writeFile(
      `${OUT}manifest.json`,
      `${JSON.stringify(manifest, null, 2)}\n`,
    );
    await writeFile(
      `${OUT}LICENSE.md`,
      `Samples rendered from MuseScore's "MS Basic" SoundFont.\n\n${await readFile(LICENSE, "utf8")}`,
    );
  }
  console.log(`total ${(bytes / 1024 / 1024).toFixed(1)} MB`);
}

await main();
