/**
 * GuitarSet (Xi et al., ISMIR 2018; CC BY 4.0, https://zenodo.org/records/3371780): 360 real recordings of
 * six guitarists, each excerpt played twice, once comped (`_comp`, mostly strummed chords) and once as a
 * solo line (`_solo`). The JAMS annotations hold every note per string, the click-track beats with their
 * bar position, the tempo, the chords and the key.
 *
 * This file is the clip choice (a fixed rule, not chosen by listening) and the truth read from the JAMS.
 * Audio and annotations live in ~/.cache/practice-lab-band-sound/guitarset (never committed).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const GUITARSET = join(
  homedir(),
  ".cache/practice-lab-band-sound/guitarset",
);
export const JAMS = join(GUITARSET, "jams");
export const AUDIO = join(GUITARSET, "audio_mono-mic");
/** Model outputs, the app's Basic Pitch posteriors and the scores written, per clip (never committed). */
export const CACHE = join(homedir(), ".cache/practice-lab-guitarset-bench");

export const STYLES = ["BN", "Funk", "Jazz", "Rock", "SS"] as const;
export const STYLE_NAME: Record<string, string> = {
  BN: "Bossa Nova",
  Funk: "Funk",
  Jazz: "Jazz",
  Rock: "Rock",
  SS: "Singer-Songwriter",
};

export interface ClipRef {
  id: string;
  mode: "comp" | "solo";
  player: string;
  style: string;
  progression: number;
  tempo: number;
  pace: "slow" | "fast";
}

const parse = (id: string): ClipRef => {
  const m = /^(\d\d)_([A-Za-z]+)(\d)-(\d+)-([A-G][b#]?)_(comp|solo)$/.exec(id);
  if (!m) throw new Error(`Unexpected GuitarSet name ${id}`);
  return {
    id,
    player: m[1]!,
    style: m[2]!,
    progression: Number(m[3]),
    tempo: Number(m[4]),
    mode: m[6] as "comp" | "solo",
    pace: "slow",
  };
};

/**
 * The rule. The 30 cells (style × progression 1-3 × slow/fast, in that order) are numbered i = 0..29.
 * Each player recorded every cell once in each mode; "slow" is the lower of a player's two tempos for that
 * style and progression. Run set: comp takes the cells with i mod 5 ∈ {0, 2}, solo those with i mod 5 ∈
 * {1, 3} (12 cells each, 6 slow and 6 fast); the k-th chosen cell (k = 0..11) goes to player k mod 6 for comp
 * and (k + 3) mod 6 for solo, so every player gives two clips of each mode. HOLDOUT (never run here): comp
 * on the solo set's cells with player (k + 1) mod 6, solo on the comp set's cells with player (k + 4) mod 6.
 * Every holdout clip differs from every run clip (a different cell, or the same cell in the other mode).
 */
export function chooseClips() {
  const all = readdirSync(JAMS)
    .filter((f) => f.endsWith(".jams"))
    .map((f) => parse(f.replace(/\.jams$/, "")));
  const cell = (
    style: string,
    progression: number,
    pace: "slow" | "fast",
    player: string,
    mode: string,
  ) => {
    const pair = all
      .filter(
        (c) =>
          c.style === style &&
          c.progression === progression &&
          c.player === player &&
          c.mode === mode,
      )
      .sort((a, b) => a.tempo - b.tempo);
    if (pair.length !== 2)
      throw new Error(
        `Expected two tempos for ${player} ${style}${progression} ${mode}`,
      );
    return { ...pair[pace === "slow" ? 0 : 1]!, pace };
  };
  const cells: { style: string; progression: number; pace: "slow" | "fast" }[] =
    [];
  for (const style of STYLES)
    for (const progression of [1, 2, 3])
      for (const pace of ["slow", "fast"] as const)
        cells.push({ style, progression, pace });
  const pick = (
    residues: number[],
    mode: "comp" | "solo",
    playerOffset: number,
  ) =>
    cells
      .filter((_, i) => residues.includes(i % 5))
      .map((c, k) =>
        cell(
          c.style,
          c.progression,
          c.pace,
          String((k + playerOffset) % 6).padStart(2, "0"),
          mode,
        ),
      );
  return {
    rule: "cells i = style(BN,Funk,Jazz,Rock,SS) × progression(1-3) × pace(slow,fast), 0..29; run: comp i%5∈{0,2} player k%6, solo i%5∈{1,3} player (k+3)%6; holdout: comp i%5∈{1,3} player (k+1)%6, solo i%5∈{0,2} player (k+4)%6",
    run: [...pick([0, 2], "comp", 0), ...pick([1, 3], "solo", 3)],
    holdout: [...pick([1, 3], "comp", 1), ...pick([0, 2], "solo", 4)],
  };
}

export interface TruthNote {
  midi: number;
  time: number;
  duration: number;
  string: number;
}

export interface Truth {
  notes: TruthNote[];
  /** Every click beat, and the beats that start a bar (position 1). */
  beats: number[];
  downbeats: number[];
  /** Index into `beats` of each downbeat. */
  barBeats: number[];
  /** Bar position (1-based) of the first beat. */
  firstPosition: number;
  tempo: number;
  meter: { beats: number; beatType: 4 | 8 };
  chords: { time: number; duration: number; label: string }[];
  key: string;
  seconds: number;
  /** For comp clips: groups of ≥2 note onsets within 50 ms (strums), and single attacks. */
  strums: number[];
  singles: number[];
}

interface JamsAnn {
  namespace: string;
  annotation_metadata: { data_source?: string };
  data:
    | { time: number; duration: number; value: unknown }[]
    | Record<string, unknown>;
}

/** Truth from the JAMS file of a clip. */
export function readTruth(id: string): Truth {
  const jams = JSON.parse(readFileSync(join(JAMS, `${id}.jams`), "utf8")) as {
    file_metadata: { duration: number };
    annotations: JamsAnn[];
  };
  const list = (a: JamsAnn) =>
    a.data as { time: number; duration: number; value: unknown }[];
  const notes: TruthNote[] = [];
  for (const a of jams.annotations.filter((a) => a.namespace === "note_midi"))
    for (const d of list(a))
      notes.push({
        midi: Math.round(d.value as number),
        time: d.time,
        duration: d.duration,
        string: Number(a.annotation_metadata.data_source),
      });
  notes.sort((a, b) => a.time - b.time || a.midi - b.midi);
  const bp = list(
    jams.annotations.find((a) => a.namespace === "beat_position")!,
  );
  const beats = bp.map((d) => d.time);
  const pos = bp.map(
    (d) =>
      d.value as { position: number; num_beats: number; beat_units: number },
  );
  const barBeats = pos.flatMap((p, i) => (p.position === 1 ? [i] : []));
  const tempo = list(jams.annotations.find((a) => a.namespace === "tempo")!)[0]!
    .value as number;
  // The first chord annotation is the instructed chart (maj/min/7); the second the performed voicing.
  const chordAnn = jams.annotations.find((a) => a.namespace === "chord")!;
  const key = list(
    jams.annotations.find((a) => a.namespace === "key_mode")!,
  )[0]!.value as string;
  const onsets = notes.map((n) => n.time);
  const strums: number[] = [];
  const singles: number[] = [];
  for (let i = 0; i < onsets.length; ) {
    let j = i + 1;
    // A strum: onsets each within 50 ms of the group's first.
    while (j < onsets.length && onsets[j]! - onsets[i]! <= 0.05) j++;
    (j - i >= 2 ? strums : singles).push(onsets[i]!);
    i = j;
  }
  return {
    notes,
    beats,
    downbeats: barBeats.map((i) => beats[i]!),
    barBeats,
    firstPosition: pos[0]!.position,
    tempo,
    meter: { beats: pos[0]!.num_beats, beatType: pos[0]!.beat_units as 4 | 8 },
    chords: list(chordAnn).map((d) => ({
      time: d.time,
      duration: d.duration,
      label: String(d.value),
    })),
    key,
    seconds: jams.file_metadata.duration,
    strums,
    singles,
  };
}

export const audioPath = (id: string) => join(AUDIO, `${id}_mic.wav`);
export const haveAudio = (id: string) => existsSync(audioPath(id));
