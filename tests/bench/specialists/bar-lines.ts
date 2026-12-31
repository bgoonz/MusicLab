/**
 * Do the bar lines on the written page follow the band? On the 11 real songs, written by Song Studio's own score writer
 * from saved notes: `npx tsx tests/bench/specialists/bar-lines.ts` after `score.py dump real`. No model, no sound; the
 * app's own beats are heard once a song and kept in <WORK>/bar-lines.
 *
 * "Steady": how closely the drum hits really played (the truth's, not a model's) sit to the page's sixteenths, 15 seconds
 * at a time: 1 when all are equally far from one, 0 when they fall anywhere. A page whose beats drift from the band
 * scores low. It can't tell which beat starts a bar. "Bars": bar lines within 70 ms (F1), for the two songs whose kick is
 * on nearly every bar line of the MIDI; in the other nine its bars don't follow the music. `true-bars.json` has them
 * (pretty_midi's get_downbeats, less 60 s); RWC_P045's are moved two beats, to where its crash cymbals are (21 of 35).
 *
 * With <WORK>/bar-lines/beats/<song>.json ({beats, downbeats}, as notes.py answers) the same page is also written on the
 * beat tracker's beats. Those need a model run, not done yet.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { ChordAnalysis } from "@practice-lab/protocol";
import { analyseChords } from "../../../apps/web/src/sandbox/chord-chart/chord-features";
import { SAMPLE_RATE } from "../../../apps/web/src/sandbox/transcription/transcribe";
import { songMap } from "../../../packages/sdk/src/song/form";
import {
  songScore,
  type ScoreOptions,
} from "../../../packages/sdk/src/song/score";
import type { SongScore } from "../../../packages/sdk/src/song/types";
import { resample } from "../chords/recording-path";
import { barLines } from "../roundtrip/metrics";

const WORK =
  process.env.SPECIALISTS ??
  join(homedir(), "Developer/Music Tool/scratch/split-specialists");
const KEPT = join(WORK, "bar-lines");
const WINDOW = 15;
const read = <T>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;

interface Song {
  id: string;
  drums: { time: number }[];
}
const songs = read<Song[]>(join(WORK, "real/pieces.json"));
const setups = read<string[]>(join(WORK, "joined/setups.json"));
const USED = [
  "(b) Live: bass, rest, drums, MuScriptor",
  "Tsumugi, and MuScriptor's voice from the whole song",
];
const trueBars = existsSync(join(KEPT, "true-bars.json"))
  ? read<Record<string, number[]>>(join(KEPT, "true-bars.json"))
  : {};

/** A 16-bit stereo or mono WAV as mono samples (real.py writes them). */
function mono(file: string) {
  const b = readFileSync(file);
  let at = 12;
  let channels = 1;
  let rate = 44_100;
  for (;;) {
    const id = b.toString("ascii", at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === "fmt ") {
      channels = b.readUInt16LE(at + 10);
      rate = b.readUInt32LE(at + 12);
    }
    if (id === "data") {
      const n = Math.floor(size / 2 / channels);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++)
        for (let c = 0; c < channels; c++)
          out[i]! +=
            b.readInt16LE(at + 8 + (i * channels + c) * 2) / 32768 / channels;
      return resample(out, rate, SAMPLE_RATE);
    }
    at += 8 + size + (size % 2);
  }
}

async function analysisOf(id: string) {
  const file = join(KEPT, `${id}.analysis.json`);
  if (!existsSync(file)) {
    mkdirSync(KEPT, { recursive: true });
    const heard = await analyseChords(
      mono(join(WORK, "real", id, "mix.wav")),
      SAMPLE_RATE,
    );
    writeFileSync(file, JSON.stringify(heard));
  }
  return read<ChordAnalysis>(file);
}

/** How steadily the hits sit on the page's sixteenths (or eighths, whichever is nearer an eighth of a second). */
function steady(score: SongScore, hits: readonly number[]) {
  const quarter = 60 / score.tempo;
  const step =
    Math.abs(Math.log2(quarter / 4 / 0.125)) <=
    Math.abs(Math.log2(quarter / 2 / 0.125))
      ? 3
      : 6;
  const out: number[] = [];
  for (let from = 0; from < 75; from += WINDOW) {
    const here = hits.filter((t) => t >= from && t < from + WINDOW);
    if (here.length < 12) continue;
    let x = 0;
    let y = 0;
    for (const t of here) {
      const turn = (score.tickAt!(t) / step) * 2 * Math.PI;
      x += Math.cos(turn);
      y += Math.sin(turn);
    }
    out.push(Math.hypot(x, y) / here.length);
  }
  return out;
}

const all = new Map<string, number[]>();
console.log(
  "| Song | Notes from | Beats | Tempo | Meter | Steady, 15 s at a time | Bars |",
);
console.log("| --- | --- | --- | --- | --- | --- | --- |");
for (const { id, drums: played } of songs) {
  const analysis = await analysisOf(id);
  const map = songMap(analysis);
  const tracked = join(KEPT, "beats", `${id}.json`);
  const hits = [...new Set(played.map((h) => h.time))];
  for (const name of USED) {
    const { instruments, drums } = read<{
      instruments: NonNullable<ScoreOptions["instruments"]>;
      drums: NonNullable<ScoreOptions["drums"]>;
    }>(join(WORK, "joined", String(setups.indexOf(name)), `${id}.json`));
    const notes = instruments
      .flatMap((x) => [...x.notes])
      .sort((a, b) => a.time - b.time || a.midi - b.midi);
    const ways: [string, Partial<ScoreOptions>][] = [["the page's", {}]];
    if (existsSync(tracked)) {
      const grid = read<{ beats: number[]; downbeats: number[] }>(tracked);
      ways.push(["the tracker's", { grid: { ...grid, loose: 0 } }]);
    }
    for (const [way, more] of ways) {
      const score = songScore(notes, analysis, map, {
        layout: "auto",
        instruments: instruments.filter((x) => x.notes.length >= 8),
        drums,
        ...more,
      });
      const got = steady(score, hits);
      const key = `${way} beats, ${name}`;
      all.set(key, [...(all.get(key) ?? []), ...got]);
      const bars = trueBars[id]
        ? barLines(score, score.timeOf!, [...trueBars[id], 1e9]).f.toFixed(2)
        : "";
      console.log(
        `| ${id} | ${name.slice(0, 8)} | ${way} | ${score.tempo} | ${score.meter.beats}/${score.meter.beatType} | ${got.map((v) => v.toFixed(2)).join(" ")} | ${bars} |`,
      );
    }
  }
}
for (const [key, got] of all)
  console.log(
    `${key}: steady ${(got.reduce((a, b) => a + b, 0) / got.length).toFixed(2)}, under 0.5 in ${got.filter((v) => v < 0.5).length} of ${got.length} stretches`,
  );
