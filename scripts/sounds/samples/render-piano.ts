/**
 * Replaces the sandbox's grand piano with the Salamander Grand Piano (Yamaha C5, Alexander Holm,
 * CC-BY 3.0), from the per-minor-third set Tone.js publishes. Same notes as before (A0 to C8, every
 * three semitones), so the manifest entry keeps its shape. The originals are 16–25 s stereo; that
 * would decode to ~160 MB in a phone's memory, so each note is mixed to mono, cut to at most
 * MAX_SECONDS with a fade, and normalized like render-sounds.ts (one gain for the whole instrument).
 *
 *   npx tsx scripts/sounds/samples/render-piano.ts     (expects .cache/soundfonts/salamander/{A0,C1,Ds1,…,C8}.ogg,
 *                                        from https://tonejs.github.io/audio/salamander/)
 *
 * Run it after render-sounds.ts: that script rewrites the piano folder, manifest and LICENSE.md.
 */
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Mp3Encoder } from "@breezystack/lamejs";
import { StbVorbis } from "stb-vorbis";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SOURCE = `${ROOT}.cache/soundfonts/salamander/`;
const OUT = `${ROOT}apps/sandbox/public/sounds/ms-basic/`;
const KBPS = 80;
const PEAK = 0.89; // -1 dBFS
const MAX_SECONDS = 6;
const FADE_SECONDS = 1.2;
const SILENCE = 0.0003;
const NAMES = ["C", "Cs", "D", "Ds", "E", "F", "Fs", "G", "Gs", "A", "As", "B"];

const fileFor = (midi: number) =>
  `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}.ogg`;

async function main() {
  await StbVorbis.ready;
  const notes: number[] = [];
  for (let midi = 21; midi < 108; midi += 3) notes.push(midi);
  notes.push(108);

  let rate = 0;
  const rendered = await Promise.all(
    notes.map(async (midi) => {
      const decoded = StbVorbis.decode(
        new Uint8Array(await readFile(`${SOURCE}${fileFor(midi)}`)),
      );
      rate ||= decoded.sampleRate;
      if (decoded.sampleRate !== rate)
        throw new Error(
          `${fileFor(midi)}: sample rate ${decoded.sampleRate}, expected ${rate}`,
        );
      const [left, right = left] = decoded.channels;
      const length = Math.min(left!.length, Math.floor(MAX_SECONDS * rate));
      const mono = new Float32Array(length);
      for (let i = 0; i < length; i++) mono[i] = (left![i]! + right![i]!) / 2;
      let end = length;
      while (end > 0 && Math.abs(mono[end - 1]!) < SILENCE) end--;
      const trimmed = mono.slice(0, end);
      const fade = Math.min(trimmed.length, Math.floor(FADE_SECONDS * rate));
      for (let i = 0; i < fade; i++)
        trimmed[trimmed.length - 1 - i]! *= (i / fade) ** 2;
      return trimmed;
    }),
  );

  const peak = Math.max(
    ...rendered.map((samples) =>
      samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0),
    ),
  );
  const gain = PEAK / Math.max(peak, 1e-6);

  function mp3(samples: Float32Array) {
    const encoder = new Mp3Encoder(1, rate, KBPS);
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

  const dir = `${OUT}piano/`;
  await mkdir(dir, { recursive: true });
  for (const file of await readdir(dir)) await rm(`${dir}${file}`);
  let bytes = 0;
  for (const [i, midi] of notes.entries()) {
    const file = mp3(rendered[i]!);
    bytes += file.length;
    await writeFile(`${dir}${midi}.mp3`, file);
  }

  const manifestPath = `${OUT}manifest.json`;
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    source: string;
    license: string;
    instruments: Record<
      string,
      { name: string; release: number; notes: number[] }
    >;
  };
  manifest.instruments.piano = { name: "Grand piano", release: 1, notes };
  if (!manifest.source.includes("Salamander")) {
    manifest.source +=
      "; grand piano from the Salamander Grand Piano (Alexander Holm)";
    manifest.license += "; Salamander Grand Piano CC-BY 3.0";
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const licensePath = `${OUT}LICENSE.md`;
  const current = await readFile(licensePath, "utf8");
  const marker = "\n\n---\n\n# Grand piano: Salamander Grand Piano\n";
  const section = `${marker}
The piano samples (piano/*.mp3) are from the **Salamander Grand Piano V3** by **Alexander Holm**
(Yamaha C5), licensed under **Creative Commons Attribution 3.0**
(https://creativecommons.org/licenses/by/3.0/). Source: the per-minor-third set published with Tone.js
(https://tonejs.github.io/audio/salamander/); original at https://archive.org/details/SalamanderGrandPianoV3.
Changes: mixed to mono, shortened to at most ${MAX_SECONDS} s with a fade, normalized, re-encoded as MP3.
`;
  const start = current.indexOf(marker);
  const rest = start < 0 ? "" : current.slice(start + marker.length);
  const next = rest.indexOf("\n\n---\n\n# ");
  const updated =
    start < 0
      ? current + section
      : current.slice(0, start) + section + (next < 0 ? "" : rest.slice(next));
  await writeFile(licensePath, updated);
  console.log(
    `piano ${notes.length} samples · gain ${(20 * Math.log10(gain)).toFixed(1)} dB · ${(bytes / 1024).toFixed(0)} KB`,
  );
}

await main();
