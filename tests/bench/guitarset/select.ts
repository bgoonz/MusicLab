/**
 * Writes manifest.json (the 24 clips run and the 24 held out, by the rule in clips.ts) and extracts only the
 * run clips' audio from audio_mono-mic.zip. `npx tsx tests/bench/guitarset/select.ts`
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AUDIO, GUITARSET, chooseClips, haveAudio } from "./clips";

const { rule, run, holdout } = chooseClips();
const strip = (c: (typeof run)[number]) => ({
  id: c.id,
  mode: c.mode,
  player: c.player,
  style: c.style,
  progression: c.progression,
  tempo: c.tempo,
  pace: c.pace,
});
writeFileSync(
  join(import.meta.dirname, "manifest.json"),
  `${JSON.stringify(
    {
      source:
        "GuitarSet audio_mono-mic + annotation (https://zenodo.org/records/3371780, CC BY 4.0)",
      rule,
      run: run.map(strip),
      holdout: {
        note: "Reserved: not run, not listened to, not looked at.",
        clips: holdout.map((c) => c.id),
      },
    },
    null,
    1,
  )}\n`,
);
mkdirSync(AUDIO, { recursive: true });
const missing = run
  .filter((c) => !haveAudio(c.id))
  .map((c) => `${c.id}_mic.wav`);
if (missing.length)
  execFileSync(
    "unzip",
    [
      "-o",
      "-j",
      "-q",
      join(GUITARSET, "audio_mono-mic.zip"),
      ...missing,
      "-d",
      AUDIO,
    ],
    {
      stdio: "inherit",
    },
  );
console.log(
  `${run.length} run clips (${missing.length} extracted), ${holdout.length} held out`,
);
