/**
 * A band piece's truth (tests/bench/roundtrip/band.ts) as a realistic take: the performance layer on every
 * part's notes, then the truth in seconds (the tune, the bass, the drums, beats, bar lines, the length)
 * moved the same way and scaled for the detune. `sounds` stay as played, unscaled: that is what gets
 * rendered, and the audio's own resampling then brings it to the truth's times.
 */
import type { BandTruth } from "../roundtrip/band";
import { makeWarp, performLayer, planOf } from "./index";

export interface Realized extends BandTruth {
  realism: { spec: string; ratio: number; cents: number };
}

export function realizeBand(truth: BandTruth, spec: string, ratio: number, cents: number): Realized {
  const plan = planOf(spec);
  const seed = `${truth.piece.id}:${spec}`;
  const bar = truth.performance.downbeats[1]! - truth.performance.downbeats[0]!;
  const warp = makeWarp(plan, seed, bar, truth.performance.seconds + 5);
  const { parts } = performLayer(
    truth.sounds.map((s) => ({ key: s.name, role: s.role === "lead" ? ("melody" as const) : s.role, notes: s.notes })),
    plan,
    seed,
    { warp },
  );
  const sounds = truth.sounds.map((s, i) => ({ ...s, notes: parts[i]! }));
  const by = (t: number) => t / ratio;
  // The tune and the bass are lines of some channel's notes: find each in what was played (same pitch, same written time).
  const find = (roles: string[]) => {
    const table = new Map<string, { time: number; duration: number }>();
    truth.sounds.forEach((s, i) => {
      if (!roles.includes(s.role)) return;
      s.notes.forEach((n, j) => {
        const key = `${n.midi}@${n.time.toFixed(6)}`;
        if (!table.has(key)) table.set(key, sounds[i]!.notes[j]!);
      });
    });
    return <N extends { midi: number; time: number; duration: number }>(n: N): N => {
      const played = table.get(`${n.midi}@${n.time.toFixed(6)}`);
      return played ? { ...n, time: by(played.time), duration: by(played.duration) } : { ...n, time: by(warp(n.time)), duration: by(n.duration) };
    };
  };
  const melody = truth.melody.map(find(["lead"]));
  const bass = truth.bass.map(find(["bass"]));
  // Every drum note at one written time moves together (a hit has no chord to spread).
  const kit = new Map<number, number>();
  truth.sounds.forEach((s, i) => {
    if (s.role === "drums") s.notes.forEach((n, j) => kit.set(Math.round(n.time * 1e6), sounds[i]!.notes[j]!.time));
  });
  const drums = truth.drums.map((d) => ({ ...d, time: by(kit.get(Math.round(d.time * 1e6)) ?? warp(d.time)) })).sort((a, b) => a.time - b.time);
  const performance = {
    ...truth.performance,
    notes: [...melody, ...bass].map((n) => ({ ...n, velocity: 0.75 })).sort((a, b) => a.time - b.time),
    beats: truth.performance.beats.map((t) => by(warp(t))),
    downbeats: truth.performance.downbeats.map((t) => by(warp(t))),
    seconds: by(warp(truth.performance.seconds)),
  };
  return { ...truth, sounds, melody, bass, drums, performance, realism: { spec, ratio, cents } };
}
