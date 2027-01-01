/**
 * Renders the acoustic drum kit from FreePats' MuldjordKit (CC-BY 4.0, Lars Muldjord) into per-hit
 * MP3s at three velocities, and points the sandbox's sound manifest at them. Soft hits on a real kit
 * sound different, not only quieter (ghost notes, ride taps), so the SDK picks the layer nearest each
 * hit's velocity. Pieces the kit doesn't have (rim, pedal hat, clap, tambourine, cowbell, shaker,
 * claves, woodblocks) stay as rendered from MS Basic by render-sounds.ts.
 *
 *   npx tsx scripts/sounds/samples/render-drums.ts     (expects .cache/soundfonts/MuldjordKit.sf2 and MuldjordKit_LICENSE.txt,
 *                                        from https://freepats.zenvoid.org/Percussion/acoustic-drum-kit.html, SF2 build)
 *
 * Run it after render-sounds.ts: that script rewrites the manifest and the drums folder.
 */
import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Mp3Encoder } from "@breezystack/lamejs";
import { SoundBankLoader, SpessaSynthProcessor } from "spessasynth_core";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SOUNDFONT = `${ROOT}.cache/soundfonts/MuldjordKit.sf2`;
const LICENSE = `${ROOT}.cache/soundfonts/MuldjordKit_LICENSE.txt`;
const OUT = `${ROOT}apps/sandbox/public/sounds/ms-basic/`;
const RATE = 44_100;
const KBPS = 96;
const CHUNK = 4_096;
const PEAK = 0.95; // never louder than this
const SILENCE = 0.0003;
/** MIDI velocities rendered for each piece; the SDK picks the nearest (as 0–1). */
const LAYERS = [40, 80, 120];
/**
 * Loudness of each piece in the MS Basic kit this replaces (RMS of the first 300 ms, played at full
 * gain), measured 9 Dec 2026. Each layer is scaled to (its velocity × this), and the SDK plays a layer
 * at (hit velocity ÷ layer velocity): loudness follows velocity exactly as before and the band's mix
 * keeps its balance; only the timbre changes with how hard the drum is hit.
 */
const REFERENCE_RMS: Record<string, number> = {
  kick: 0.2064,
  snare: 0.067,
  hat: 0.0368,
  openhat: 0.0952,
  ride: 0.0654,
  "ride-bell": 0.0707,
  crash: 0.19,
  "tom-high": 0.1632,
  "tom-mid": 0.1987,
  "tom-low": 0.1913,
};

/** The kit's own key map (not General MIDI). */
const KIT: Record<string, { key: number; seconds: number }> = {
  kick: { key: 48, seconds: 0.9 },
  snare: { key: 50, seconds: 0.9 },
  hat: { key: 52, seconds: 0.5 },
  openhat: { key: 53, seconds: 1.6 },
  ride: { key: 54, seconds: 3 },
  "ride-bell": { key: 55, seconds: 2.5 },
  crash: { key: 58, seconds: 3.5 },
  "tom-high": { key: 61, seconds: 1.2 },
  "tom-mid": { key: 62, seconds: 1.3 },
  "tom-low": { key: 64, seconds: 1.6 },
};

async function main() {
  const bank = SoundBankLoader.fromArrayBuffer(
    (await readFile(SOUNDFONT)).buffer as ArrayBuffer,
  );
  const synth = new SpessaSynthProcessor(RATE, {
    effectsEnabled: false,
    eventsEnabled: false,
    maxBufferSize: CHUNK,
  });
  synth.soundBankManager.addSoundBank(bank, "muldjord");
  await synth.ready;
  synth.programChange(0, 0);

  function render(
    key: number,
    velocity: number,
    seconds: number,
  ): Float32Array {
    const total = Math.ceil(seconds * RATE);
    const left = new Float32Array(total);
    const right = new Float32Array(total);
    synth.noteOn(0, key, velocity);
    for (let i = 0; i < total; i += CHUNK)
      synth.process(left, right, i, Math.min(CHUNK, total - i));
    synth.stopAll(true);
    const scratch = [new Float32Array(CHUNK), new Float32Array(CHUNK)] as const;
    synth.process(scratch[0], scratch[1], 0, CHUNK);
    const mono = new Float32Array(total);
    for (let i = 0; i < total; i++) mono[i] = (left[i]! + right[i]!) / 2;
    let end = total;
    while (end > 0 && Math.abs(mono[end - 1]!) < SILENCE) end--;
    const trimmed = mono.slice(0, Math.min(total, end + 256));
    // Fade the last 20% so a cymbal cut short never clicks.
    const fade = Math.max(256, Math.floor(trimmed.length * 0.2));
    for (let i = 0; i < fade && i < trimmed.length; i++)
      trimmed[trimmed.length - 1 - i]! *= i / fade;
    return trimmed;
  }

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

  const rendered = Object.entries(KIT).map(([name, { key, seconds }]) => ({
    name,
    layers: LAYERS.map((velocity) => ({
      velocity,
      samples: render(key, velocity, seconds),
    })),
  }));
  const rmsOf = (samples: Float32Array) => {
    const n = Math.min(samples.length, Math.floor(0.3 * RATE));
    let sum = 0;
    for (let i = 0; i < n; i++) sum += samples[i]! * samples[i]!;
    return Math.sqrt(sum / Math.max(1, n));
  };
  const gainFor = (
    name: string,
    layer: { velocity: number; samples: Float32Array },
  ) =>
    Math.min(
      (REFERENCE_RMS[name]! * (layer.velocity / 127)) /
        Math.max(rmsOf(layer.samples), 1e-6),
      PEAK / Math.max(peakOf(layer.samples), 1e-6),
    );

  const manifestPath = `${OUT}manifest.json`;
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    source: string;
    license: string;
    drums: Record<string, string>;
    drumLayers?: Record<string, { velocity: number; path: string }[]>;
  };
  // Clear earlier renders of these pieces (old single-layer files and older layers).
  for (const file of await readdir(`${OUT}drums`)) {
    const base = file.replace(/(-v\d+)?\.mp3$/, "");
    if (base in KIT) await rm(`${OUT}drums/${file}`);
  }
  manifest.drumLayers = {};
  let bytes = 0;
  for (const piece of rendered) {
    const layers: { velocity: number; path: string }[] = [];
    for (const layer of piece.layers) {
      const path = `drums/${piece.name}-v${layer.velocity}.mp3`;
      const file = mp3(layer.samples, gainFor(piece.name, layer));
      bytes += file.length;
      await writeFile(`${OUT}${path}`, file);
      layers.push({
        velocity: Math.round((layer.velocity / 127) * 100) / 100,
        path,
      });
    }
    manifest.drumLayers[piece.name] = layers;
    // Players that don't know about layers get the loudest one, as before.
    manifest.drums[piece.name] = layers[layers.length - 1]!.path;
    const levels = piece.layers
      .map(
        (layer) =>
          `${(rmsOf(layer.samples) * gainFor(piece.name, layer)).toFixed(3)}rms ${(peakOf(layer.samples) * gainFor(piece.name, layer)).toFixed(2)}pk`,
      )
      .join(" / ");
    console.log(`${piece.name.padEnd(10)} ${levels}`);
  }
  if (!manifest.source.includes("MuldjordKit")) {
    manifest.source +=
      "; acoustic kit from FreePats' MuldjordKit (Lars Muldjord), three velocity layers";
    manifest.license += "; MuldjordKit CC-BY 4.0";
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const licensePath = `${OUT}LICENSE.md`;
  const current = await readFile(licensePath, "utf8");
  const marker = "\n\n---\n\n# Acoustic drum kit: MuldjordKit (FreePats)\n";
  const section = `${marker}
kick, snare, hat, openhat, ride, ride-bell, crash and the three toms are rendered from the FreePats
version of **MuldjordKit** by **Lars Muldjord** (www.muldjord.com), assembled for FreePats by
roberto@zenvoid.org (https://freepats.zenvoid.org/Percussion/acoustic-drum-kit.html), licensed under
**Creative Commons Attribution 4.0 International** (https://creativecommons.org/licenses/by/4.0/).
Changes: rendered to mono MP3 at three velocities, trimmed and faded.

${await readFile(LICENSE, "utf8")}`;
  const start = current.indexOf(marker);
  const rest = start < 0 ? "" : current.slice(start + marker.length);
  const next = rest.indexOf("\n\n---\n\n# ");
  const updated =
    start < 0
      ? current + section
      : current.slice(0, start) + section + (next < 0 ? "" : rest.slice(next));
  await writeFile(licensePath, updated);
  console.log(`total ${(bytes / 1024).toFixed(0)} KB`);
}

await main();
