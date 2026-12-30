/**
 * Real guitar in a band with known answers: `npx tsx tests/bench/specialists/real-guitar.ts` (seconds, no sound).
 *
 * GuitarSet's 24 `run` clips (../guitarset/clips.ts: six players, a microphone in front of the guitar, every note
 * annotated) with a bass, a trumpet or flute tune and a drum kit around them, played by the app's recorded
 * instruments on the clip's own beats and chords. Only the guitar is a real performance: what this set tests is
 * whether a guitar model still hears a real guitar once it has been mixed and separated again.
 *
 * Writes <work>/guitar/<clip>/mix.wav (and guitar.wav, the clip alone) and <work>/guitar/pieces.json.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  audioPath,
  chooseClips,
  haveAudio,
  readTruth,
} from "../guitarset/clips";
import { activeRms, renderKit, renderPitched } from "../roundtrip/band";
import { parseChord } from "../song/arrange";
import { writeWav } from "../song/render";
import { RATE, readWav } from "../tuner/samples";

type Note = {
  midi: number;
  time: number;
  duration: number;
  velocity: number;
  sound?: string;
};
const WORK =
  process.env.SPECIALISTS ??
  join(homedir(), "Developer/Music Tool/scratch/split-specialists");
const LEVEL = { guitar: 0.1, bass: 0.09, lead: 0.07, drums: 0.07 };
const pieces: unknown[] = [];

/** GuitarSet's 44.1 kHz file at the bench's rate, through macOS's own converter. */
function readAt48k(path: string) {
  const out = join(mkdtempSync(join(tmpdir(), "guitar-")), "x.wav");
  execFileSync("afconvert", [
    "-f",
    "WAVE",
    "-d",
    `LEI16@${RATE}`,
    "-c",
    "1",
    path,
    out,
  ]);
  const data = readWav(out);
  rmSync(dirname(out), { recursive: true });
  return data;
}

chooseClips().run.forEach((clip, index) => {
  if (!haveAudio(clip.id)) return console.log("no audio", clip.id);
  const truth = readTruth(clip.id);
  const guitar = readAt48k(audioPath(clip.id));
  const { beats } = truth;
  const step = (beats.at(-1)! - beats[0]!) / (beats.length - 1);
  const pitches = (label: string) => {
    // "D#:maj", "A:min", "E:7", "B:hdim7": the root and the triad, near enough for a bass line and a tune.
    const [root, quality = "maj"] = label.split(":");
    const pc = parseChord(root!.replace("Cb", "B")).root;
    return {
      pc,
      third: /^(min|dim|hdim)/.test(quality) ? 3 : 4,
      fifth: /dim/.test(quality) ? 6 : 7,
    };
  };
  const bass: Note[] = [];
  const lead: Note[] = [];
  const kit: Note[] = [];
  const drums: { drum: string; time: number }[] = [];
  const hit = (drum: string, time: number, velocity: number) => {
    kit.push({ midi: 0, time, duration: 0, velocity, sound: drum });
    drums.push({ drum, time });
  };
  beats.forEach((time, i) => {
    const chord = truth.chords.find(
      (c) => time >= c.time - 0.02 && time < c.time + c.duration - 0.02,
    );
    if (!chord || chord.label === "N") return;
    const { pc, third, fifth } = pitches(chord.label);
    const place = (truth.firstPosition - 1 + i) % truth.meter.beats;
    const low = 28 + ((((pc - 28) % 12) + 12) % 12);
    if (place !== 1)
      bass.push({
        midi: place === 2 ? low + fifth : low,
        time,
        duration: step * 0.9,
        velocity: 0.7,
      });
    if (place === 3)
      bass.push({
        midi: low,
        time: time + step / 2,
        duration: step * 0.45,
        velocity: 0.6,
      });
    const high = 72 + ((pc + 60) % 12);
    if (place === 0)
      lead.push({
        midi: high + third,
        time,
        duration: step * 1.4,
        velocity: 0.7,
      });
    if (place === 2)
      lead.push({
        midi: high + (i % 8 < 4 ? fifth : 0),
        time,
        duration: step * 0.9,
        velocity: 0.65,
      });
    if (place === 3)
      lead.push({
        midi: high + 2,
        time: time + step / 2,
        duration: step * 0.4,
        velocity: 0.6,
      });
    hit("hat", time, 0.6);
    hit("hat", time + step / 2, 0.45);
    if (place % 2 === 0) hit("kick", time, 0.8);
    else hit("snare", time, 0.75);
  });
  const wind = index % 2 ? "trumpet" : "flute";
  const layers = {
    guitar,
    bass: new Float32Array(guitar.length),
    lead: new Float32Array(guitar.length),
    drums: new Float32Array(guitar.length),
  };
  renderPitched(layers.bass, bass, "electric-bass");
  renderPitched(layers.lead, lead, wind);
  renderKit(layers.drums, kit);
  const mix = new Float32Array(guitar.length);
  for (const [name, data] of Object.entries(layers)) {
    const scale = LEVEL[name as keyof typeof LEVEL] / (activeRms(data) || 1);
    for (let i = 0; i < mix.length; i++) mix[i]! += data[i]! * scale;
  }
  let peak = 0;
  for (const v of mix) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < mix.length; i++) mix[i]! *= 0.9 / peak;
  const id = clip.id.replace("#", "s");
  const dir = join(WORK, "guitar", id);
  mkdirSync(dir, { recursive: true });
  writeWav(join(dir, "mix.wav"), mix);
  writeWav(join(dir, "guitar.wav"), guitar);
  pieces.push({
    id,
    tracks: [
      { instrument: "nylon-guitar", notes: truth.notes },
      { instrument: "electric-bass", notes: bass },
      { instrument: wind, notes: lead },
    ],
    drums,
  });
  console.log(
    id,
    `${Math.round(truth.seconds)} s`,
    truth.notes.length,
    bass.length,
    lead.length,
    drums.length,
  );
});
writeFileSync(join(WORK, "guitar/pieces.json"), JSON.stringify(pieces));
