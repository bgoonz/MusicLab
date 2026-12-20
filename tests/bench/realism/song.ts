/**
 * The song bench's songs (tests/bench/song) as realistic takes, cached in `.cache/listening-bench/song/<id>-<grade>/`.
 * The tracks' notes go through the performance layer, the song's other times (beats, bar lines, chords,
 * sections) through the tempo wander alone; the audio is rendered by the bench's own renderAudio, then
 * degraded; every truth time is then scaled for the detune (and the tempo and tuning with it).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CACHE, RATE, readWav } from "../tuner/samples";
import { arrange, type Hit, type Note, type Truth } from "../song/arrange";
import { renderAudio, writeWav, type RenderedSong } from "../song/render";
import type { SongSpec } from "../song/songs";
import { degradeMix, degradeStem, detuneOf, levelStems, makeWarp, performLayer, planOf, suffixOf } from "./index";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const SONG = join(HERE, "../song");
const STEMS = ["melody", "bass", "keys", "drums"] as const;

/** The truth of a take: what `arrange` gives, played with the layer's mistakes. The seconds are for the audio before its detune. */
export function realizeTruth(truth: Truth, spec: string): Truth {
  const plan = planOf(spec);
  const seed = `${truth.id}:${spec}`;
  const bar = truth.downbeats[1]! - truth.downbeats[0]!;
  const warp = makeWarp(plan, seed, bar, (truth.sections.at(-1)?.end ?? 0) + 10);
  const { parts } = performLayer(
    [
      { key: "melody", role: "melody", notes: truth.tracks.melody },
      { key: "bass", role: "bass", notes: truth.tracks.bass },
      { key: "keys", role: "comp", notes: truth.tracks.keys },
      { key: "drums", role: "drums", notes: truth.tracks.drums.map((h) => ({ ...h, duration: 0 })) as unknown as Note[] },
    ],
    plan,
    seed,
    { warp },
  );
  return {
    ...truth,
    lead: warp(truth.lead),
    beats: truth.beats.map(warp),
    downbeats: truth.downbeats.map(warp),
    chords: truth.chords.map((c) => ({ ...c, time: warp(c.time), end: warp(c.end) })),
    sections: truth.sections.map((s) => ({ ...s, start: warp(s.start), end: warp(s.end) })),
    tracks: {
      melody: parts[0]!,
      bass: parts[1]!,
      keys: parts[2]!,
      drums: (parts[3] as unknown as Hit[]).map(({ drum, time, velocity }) => ({ drum, time, velocity })),
    },
  };
}

/** The truth for the audio after its detune: times / ratio, the tempo and the tuning with them. */
export function detuneTruth(truth: Truth, ratio: number, cents: number): Truth {
  const by = (t: number) => t / ratio;
  return {
    ...truth,
    tempo: Math.round(truth.tempo * ratio * 100) / 100,
    tuningCents: Math.round((truth.tuningCents + cents) * 10) / 10,
    lead: by(truth.lead),
    beats: truth.beats.map(by),
    downbeats: truth.downbeats.map(by),
    chords: truth.chords.map((c) => ({ ...c, time: by(c.time), end: by(c.end) })),
    sections: truth.sections.map((s) => ({ ...s, start: by(s.start), end: by(s.end) })),
    tracks: {
      melody: truth.tracks.melody.map((n) => ({ ...n, time: by(n.time), duration: by(n.duration) })),
      bass: truth.tracks.bass.map((n) => ({ ...n, time: by(n.time), duration: by(n.duration) })),
      keys: truth.tracks.keys.map((n) => ({ ...n, time: by(n.time), duration: by(n.duration) })),
      drums: truth.tracks.drums.map((h) => ({ ...h, time: by(h.time) })),
    },
  };
}

/** A song as a take of the grade: its audio, stems and truth, from the cache when nothing has changed. */
export function renderRealSong(song: SongSpec, spec: string): RenderedSong & { cached: boolean; codec: string } {
  const dir = join(CACHE, "song", song.id + suffixOf(spec));
  const hash = createHash("sha1").update(JSON.stringify([1, song, spec]));
  for (const file of ["arrange.ts", "render.ts", "songs.ts"]) hash.update(readFileSync(join(SONG, file)));
  for (const file of ["index.ts", "codec.ts", "song.ts"]) hash.update(readFileSync(join(HERE, file)));
  const text = hash.digest("hex");
  const files = ["mix", ...STEMS].map((n) => join(dir, `${n}.wav`));
  const hashFile = join(dir, "spec.hash");
  const truthFile = join(dir, "truth.json");
  const codecFile = join(dir, "codec.txt");
  if (existsSync(hashFile) && readFileSync(hashFile, "utf8") === text && existsSync(truthFile) && files.every(existsSync)) {
    const [mix, melody, bass, keys, drums] = files.map((f) => readWav(f)) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
    return {
      mix,
      stems: { melody, bass, keys, drums },
      truth: JSON.parse(readFileSync(truthFile, "utf8")) as Truth,
      dir,
      cached: true,
      codec: existsSync(codecFile) ? readFileSync(codecFile, "utf8") : "none",
    };
  }
  const plan = planOf(spec);
  const seed = `${song.id}:${spec}`;
  const played = realizeTruth(arrange(song), spec);
  const clean = renderAudio(song, played);
  const { cents } = detuneOf(plan, seed);
  const degraded = degradeMix(clean.mix, RATE, plan, seed);
  const stemList = levelStems(STEMS.map((n) => degradeStem(clean.stems[n], RATE, plan, seed)));
  const truth = detuneTruth(played, degraded.ratio, cents);
  mkdirSync(dir, { recursive: true });
  writeWav(files[0]!, degraded.audio);
  STEMS.forEach((n, i) => writeWav(files[i + 1]!, stemList[i]!));
  // Notes transcribed from the old audio (score.ts keeps them here) no longer match.
  for (const name of ["mix", "melody", "bass"]) rmSync(join(dir, `${name}.notes.json`), { force: true });
  writeFileSync(truthFile, JSON.stringify(truth));
  writeFileSync(codecFile, degraded.codec);
  writeFileSync(hashFile, text);
  return {
    mix: readWav(files[0]!),
    stems: Object.fromEntries(STEMS.map((n, i) => [n, readWav(files[i + 1]!)])) as unknown as RenderedSong["stems"],
    truth,
    dir,
    cached: false,
    codec: degraded.codec,
  };
}
