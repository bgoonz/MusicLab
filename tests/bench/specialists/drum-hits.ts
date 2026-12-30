/**
 * The app's own drum detector (drum-hits.ts) on each piece's separated drums, in run_models.py's format:
 * `npx tsx tests/bench/specialists/drum-hits.ts`. No model, no sound.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { drumHits } from "../../../apps/web/src/sandbox/chord-chart/drum-hits";
import { SAMPLE_RATE } from "../../../apps/web/src/sandbox/transcription/transcribe";
import { resample } from "../chords/recording-path";
import { RATE, readWav } from "../tuner/samples";

const WORK =
  process.env.SPECIALISTS ??
  join(homedir(), "Developer/Music Tool/scratch/split-specialists");
const KEY = { kick: 36, snare: 38, hat: 42 };
const out = join(WORK, "out/app-drums");
mkdirSync(out, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "drums-"));
for (const p of JSON.parse(readFileSync(join(WORK, "pieces.json"), "utf8"))) {
  const file = join(out, `${p.id}__drums.json`);
  if (!p.drums.length || existsSync(file) || !existsSync(p.stems.other))
    continue;
  const wav = join(tmp, "x.wav");
  execFileSync("afconvert", [
    "-f",
    "WAVE",
    "-d",
    `LEI16@${RATE}`,
    "-c",
    "1",
    p.stems.drums,
    wav,
  ]);
  const audio = readWav(wav);
  const started = Date.now();
  const hits = drumHits(resample(audio, RATE, SAMPLE_RATE), SAMPLE_RATE);
  const drums = hits.map((h) => ({ midi: KEY[h.drum], time: h.time }));
  writeFileSync(
    file,
    JSON.stringify({
      notes: [],
      drums,
      secs: (Date.now() - started) / 1000,
      audio_secs: audio.length / RATE,
    }),
  );
  console.log(p.id, drums.length);
}
rmSync(tmp, { recursive: true });
