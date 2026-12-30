/**
 * Render the sound review's clips: every band style, instrument, drone sound, click and the drum kit,
 * with the SDK, in headless Chromium with its output muted (nothing is ever heard). Each clip is
 * measured (loudness, clipping, thin tone) and written as a small MP3 next to the staff page that
 * plays it: apps/web/src/admin/sound-review/. Run after a change to how anything sounds.
 *
 *   npm run sounds:review                    every clip (takes a few minutes)
 *   npm run sounds:review -- --only style-   only clips whose id starts so; the rest are kept
 *   npm run sounds:review -- --out DIR       write somewhere else (to compare)
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Mp3Encoder } from "@breezystack/lamejs";
import { chromium, type Page } from "playwright";
import { createServer } from "vite";
import { measureClip, toneShape } from "../../apps/web/src/admin/sound-review/sound-checks";
import {
  flagsFor,
  median,
  type Clip,
  type Manifest,
} from "../../apps/web/src/admin/sound-review/sound-review";
import { clipSpecs, probeStart, type ClipSpec, type Job } from "./clips";
import type { Rendered } from "./page";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const args = process.argv.slice(2);
const flag = (name: string) =>
  args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
const OUT = flag("--out") ?? join(ROOT, "apps/web/src/admin/sound-review");
const ONLY = flag("--only");

/** A 16-bit PCM WAV (what the SDK writes) as channels of samples. */
function readWav(data: Buffer) {
  let at = 12;
  let channels = 2;
  let rate = 44_100;
  while (at + 8 <= data.length) {
    const id = data.toString("latin1", at, at + 4);
    const size = data.readUInt32LE(at + 4);
    if (id === "fmt ") {
      channels = data.readUInt16LE(at + 10);
      rate = data.readUInt32LE(at + 12);
    } else if (id === "data") {
      const frames = Math.floor(size / 2 / channels);
      const out = Array.from(
        { length: channels },
        () => new Float32Array(frames),
      );
      for (let i = 0; i < frames; i++)
        for (let c = 0; c < channels; c++)
          out[c]![i] =
            data.readInt16LE(at + 8 + (i * channels + c) * 2) / 32768;
      return { channels: out, rate };
    }
    at += 8 + size + (size % 2);
  }
  throw new Error("no audio in the render");
}

const mono = (channels: Float32Array[]) =>
  channels[0]!.map((v, i) =>
    channels.length > 1 ? (v + channels[1]![i]!) / 2 : v,
  );

function fade(channels: Float32Array[], rate: number, seconds: number) {
  const length = Math.min(channels[0]!.length, Math.round(seconds * rate));
  for (const channel of channels)
    for (let i = 0; i < length; i++)
      channel[channel.length - 1 - i]! *= i / length;
}

/** MP3: mono when both sides are the same (dry instruments), else stereo (the band's room). */
function mp3(channels: Float32Array[], rate: number) {
  const [left, right = channels[0]!] = channels;
  let stereo = false;
  for (let i = 0; i < left!.length && !stereo; i++)
    stereo = Math.abs(left![i]! - right[i]!) > 2 / 32768;
  const toInt = (samples: Float32Array) =>
    Int16Array.from(samples, (v) =>
      Math.max(-32768, Math.min(32767, Math.round(v * 32767))),
    );
  const pcm = [toInt(left!), ...(stereo ? [toInt(right)] : [])];
  const encoder = new Mp3Encoder(stereo ? 2 : 1, rate, stereo ? 128 : 96);
  const bytes = (chunk: ArrayBufferView) =>
    new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
  const parts: Uint8Array[] = [];
  for (let i = 0; i < pcm[0]!.length; i += 1152)
    parts.push(
      bytes(
        encoder.encodeBuffer(
          pcm[0]!.subarray(i, i + 1152),
          pcm[1]?.subarray(i, i + 1152),
        ),
      ),
    );
  parts.push(bytes(encoder.flush()));
  return Buffer.concat(parts);
}

async function render(page: Page, job: Job, seed: string) {
  const result = await page.evaluate(
    ([j, s]) =>
      (
        window as unknown as {
          renderJob(job: Job, seed: string): Promise<Rendered>;
        }
      ).renderJob(j, s),
    [job, seed] as const,
  );
  return {
    ...readWav(Buffer.from(result.wav, "base64")),
    used: result.used,
  };
}

const round = (value: number, places: number) => Number(value.toFixed(places));

/** A drone is measured on itself, in three stretches after it has faded in; a probe note by note. */
async function toneOf(
  page: Page,
  spec: ClipSpec,
  clip: { channels: Float32Array[]; rate: number },
): Promise<Clip["tone"]> {
  let shapes: ReturnType<typeof toneShape>[];
  let midi: number[];
  if (spec.job.kind === "drone") {
    const samples = mono(clip.channels);
    midi = [spec.job.midi];
    shapes = [1.5, 4, 6.5].map((from) =>
      toneShape(samples, clip.rate, midi[0]!, from, from + 2.2),
    );
  } else if (spec.probe) {
    const probe = await render(page, spec.probe.job, `${spec.id}-probe`);
    const samples = mono(probe.channels);
    midi = spec.probe.midi;
    shapes = midi.map((m, i) =>
      toneShape(
        samples,
        probe.rate,
        m,
        probeStart(i) + 0.4,
        probeStart(i) + 2.6,
      ),
    );
  } else return null;
  const found = shapes.filter((s) => s !== null);
  if (!found.length) return null;
  return {
    share: round(median(found.map((s) => s.share)), 3),
    movement: round(median(found.map((s) => s.movement)), 2),
    midi,
  };
}

function commitId() {
  const git = (...a: string[]) =>
    execFileSync("git", a, { cwd: ROOT, encoding: "utf8" }).trim();
  const dirty = git(
    "status",
    "--porcelain",
    "--",
    "packages/sdk/src",
    "apps/sandbox/public/sounds",
    "scripts/sound-review",
  );
  return `${git("rev-parse", "--short", "HEAD")}${dirty ? "+changes" : ""}`;
}

async function main() {
  const manifestPath = join(OUT, "manifest.json");
  const all = clipSpecs();
  // --only takes one id prefix or several, comma-separated.
  const prefixes = ONLY?.split(",").filter(Boolean) ?? [];
  const wanted = all.filter(
    (s) => !ONLY || prefixes.some((prefix) => s.id.startsWith(prefix)),
  );
  if (!wanted.length) throw new Error(`No clip id starts with "${ONLY}".`);
  const kept: Clip[] =
    ONLY && existsSync(manifestPath)
      ? (JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest).clips
      : [];
  if (!ONLY) rmSync(join(OUT, "clips"), { recursive: true, force: true });
  mkdirSync(join(OUT, "clips"), { recursive: true });

  const server = await createServer({
    configFile: join(HERE, "vite.config.ts"),
  });
  await server.listen();
  const browser = await chromium.launch({
    headless: true,
    args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"],
  });
  const done = new Map(kept.map((c) => [c.id, c]));
  let bytes = 0;
  try {
    const page = await browser.newPage();
    page.on("pageerror", (e) => console.error("page error:", e.message));
    page.on("console", (m) => {
      if (m.type() === "warning" || m.type() === "error")
        console.error(`[page ${m.type()}]`, m.text());
    });
    for (const spec of wanted) {
      // A fresh load per clip: the SDK and Tone cache things (the reverb's noise among them), so a
      // clip rendered after others would not come out as it does alone, and its rating would go stale.
      await page.goto(server.resolvedUrls!.local[0]!);
      await page.waitForFunction(() => document.title === "ready", null, {
        timeout: 60_000,
      });
      const clip = await render(page, spec.job, spec.id);
      fade(clip.channels, clip.rate, spec.fadeOut);
      const measures = measureClip(clip.channels, clip.rate);
      const file = `${spec.id}.mp3`;
      const encoded = mp3(clip.channels, clip.rate);
      writeFileSync(join(OUT, "clips", file), encoded);
      bytes += encoded.length;
      const tone = await toneOf(page, spec, clip);
      done.set(spec.id, {
        id: spec.id,
        group: spec.group,
        name: spec.name,
        detail: `${spec.detail}${clip.used.drummer ? " · recorded drummer" : ""}${clip.used.comping ? " · recorded rhythm" : ""}`,
        file,
        hash: createHash("sha1").update(encoded).digest("hex").slice(0, 12),
        measures: {
          seconds: round(measures.seconds, 2),
          lufs: measures.lufs === null ? null : round(measures.lufs, 1),
          peak: round(measures.peak, 3),
          hot: round(measures.hot, 5),
          flat: measures.flat,
          gap: round(measures.gap, 2),
        },
        tone,
        checkThin: spec.checkThin,
      });
      console.log(
        `${spec.id.padEnd(30)} ${measures.seconds.toFixed(1).padStart(5)} s  ${measures.lufs?.toFixed(1).padStart(6) ?? "silent"} LUFS  peak ${measures.peak.toFixed(2)}  hot ${(measures.hot * 100).toFixed(2)}%  gap ${measures.gap.toFixed(1)} s${tone ? `  fundamental ${Math.round(tone.share * 100)}% movement ${tone.movement.toFixed(1)} dB` : ""}`,
      );
    }
  } finally {
    await browser.close();
    await server.close();
  }

  // The page lists them in the order they're defined.
  const clips = all.flatMap((s) => done.get(s.id) ?? []);
  const manifest: Manifest = {
    renderedAt: new Date().toISOString(),
    commit: commitId(),
    clips,
  };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  execFileSync("pnpm", ["exec", "prettier", "--write", manifestPath], { cwd: ROOT });

  const flags = flagsFor(clips);
  const flagged = clips.filter((c) => flags.get(c.id)!.length);
  console.log(
    `\n${wanted.length} clips rendered (${(bytes / 1e6).toFixed(1)} MB). ${flagged.length} flagged:`,
  );
  for (const clip of flagged)
    console.log(
      `  ${clip.id.padEnd(30)} ${flags
        .get(clip.id)!
        .map((f) => f.kind)
        .join(", ")}`,
    );
}

await main();
