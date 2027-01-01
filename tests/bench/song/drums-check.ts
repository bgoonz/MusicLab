/**
 * Does a drum kit help the score writer find the tempo, the beats in a bar and the bar lines?
 * `npx tsx tests/bench/song/drums-check.ts` (about a minute; no model, no sound).
 *
 * The song bench's eight songs, each with its true tune and bass (so only the rhythm reading is tested),
 * its real chord analysis, and the drum hits heard in its drum stem (apps/web/src/sandbox/chord-chart/drum-hits.ts).
 * Each is written twice: with the kit's evidence (rhythm.ts: kick, snare, backbeat) and without it.
 * 18 December 2026: 7 of the 7 songs with drums right with it, 6 of 7 without (pop-c-92 at double tempo);
 * later that day 7 of 7 both ways, so on these songs the kit no longer decides it (the band scores still need it).
 * The weights were set on other songs (tests/bench/roundtrip/band.ts), so this is the held-out check.
 *
 * It also checks the drum detector itself on the same stems: kick, snare and hat F (a hit within 50 ms of a
 * true one; a crash counts as a hat). Its thresholds were set on the four band scores, so this is their
 * held-out check too. 18 December: kick 92, snare 96, hat 96 (90 before a hat counted by its climb).
 */
import { analyseChords } from "../../../apps/web/src/sandbox/chord-chart/chord-features";
import { drumHits } from "../../../apps/web/src/sandbox/chord-chart/drum-hits";
import { SAMPLE_RATE } from "../../../apps/web/src/sandbox/transcription/transcribe";
import { songMap } from "../../../packages/sdk/src/song/form";
import { WEIGHTS } from "../../../packages/sdk/src/song/rhythm/rhythm";
import { songScore } from "../../../packages/sdk/src/song/score";
import { fMeasure } from "./score";
import { barTicks } from "../../../packages/sdk/src/song/types";
import { resample } from "../chords/recording-path";
import { RATE } from "../tuner/samples";
import { renderSong } from "./render";
import { SONGS } from "./songs";

const KIT = ["kick", "kickMiddle", "snare", "snareMiddle", "backbeat"];
const learned = { ...WEIGHTS };
const right = { with: 0, without: 0, songs: 0 };
const detector: Record<"kick" | "snare" | "hat", number[]> = { kick: [], snare: [], hat: [] };

for (const spec of SONGS) {
  const song = renderSong(spec);
  const truth = song.truth;
  const analysis = await analyseChords(resample(song.mix, RATE, SAMPLE_RATE), SAMPLE_RATE);
  const map = songMap(analysis);
  const heard = (list: readonly { midi: number; time: number; duration: number; velocity?: number }[]) =>
    list.map((n) => ({ midi: n.midi, time: n.time, duration: n.duration, velocity: n.velocity ?? 0.7 }));
  const melody = heard(truth.tracks.melody);
  const bass = heard(truth.tracks.bass);
  const drums = spec.drums ? drumHits(resample(song.stems.drums, RATE, SAMPLE_RATE), SAMPLE_RATE) : [];
  const cells: string[] = [];
  if (spec.drums) {
    const parts: string[] = [];
    for (const drum of ["kick", "snare", "hat"] as const) {
      const ref = truth.tracks.drums.filter((h) => h.drum === drum || (drum === "hat" && h.drum === "crash")).map((h) => h.time);
      const f = fMeasure(drums.filter((h) => h.drum === drum).map((h) => h.time), ref, 0.05).f;
      detector[drum].push(f);
      parts.push(`${drum} ${(f * 100).toFixed(0)}`);
    }
    cells.push(`heard: ${parts.join(" ")}`);
  }
  for (const mode of ["without", "with"] as const) {
    Object.assign(WEIGHTS, learned);
    if (mode === "without") for (const key of KIT) WEIGHTS[key] = 0;
    const score = songScore([...melody, ...bass], analysis, map, {
      layout: "auto",
      melodyNotes: melody,
      bassNotes: bass,
      ...(drums.length ? { drums } : {}),
    });
    const bar = barTicks(score.meter);
    const lines = Array.from({ length: score.bars }, (_, b) => score.timeOf!(b * bar));
    const on = lines.filter((t) => truth.downbeats.some((d) => Math.abs(d - t) < 0.07)).length;
    const f = (2 * on) / (lines.length + truth.downbeats.length);
    const ratio = score.tempo / truth.tempo;
    const tempo =
      Math.abs(ratio - 1) < 0.04 ? "right" : Math.abs(ratio - 0.5) < 0.03 ? "half" : Math.abs(ratio - 2) < 0.08 ? "double" : `x${ratio.toFixed(2)}`;
    if (drums.length && tempo === "right" && score.meter.beats === 4 && score.meter.beatType === 4 && f > 0.8) right[mode]++;
    cells.push(`${mode} the kit: ${tempo} ${score.meter.beats}/${score.meter.beatType}, bar lines ${(f * 100).toFixed(0)} %, ${score.bars} bars`);
  }
  if (drums.length) right.songs++;
  const kit = spec.drums ? spec.drums.pattern + (spec.drums.chorusPattern ? ` + ${spec.drums.chorusPattern}` : "") : "no drums";
  console.log(`${spec.id.padEnd(15)} ${kit.padEnd(13)} ${truth.tempo} BPM, ${truth.downbeats.length} bars  |  ${cells.join("  |  ")}`);
}
Object.assign(WEIGHTS, learned);
console.log(`\nSongs with drums read right: ${right.with} of ${right.songs} with the kit's evidence, ${right.without} of ${right.songs} without it.`);
const mean = (list: number[]) => (list.length ? (100 * list.reduce((a, b) => a + b, 0)) / list.length : 0);
console.log(`Drum hits heard in the stems (F): kick ${mean(detector.kick).toFixed(1)}, snare ${mean(detector.snare).toFixed(1)}, hat ${mean(detector.hat).toFixed(1)}.`);
if (right.with < right.without) process.exitCode = 1;
