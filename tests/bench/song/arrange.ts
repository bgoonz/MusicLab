/**
 * From a song spec to note events and ground truth. Everything is derived from the chords and the key
 * and from a seeded PRNG, so the same spec always gives the same song. Times are seconds from the start
 * of the file (beat 1 is at `lead`); pitches are the sounding pitch before the tuning offset.
 */
import type {
  BassStyle,
  DrumPattern,
  KeysStyle,
  Mode,
  SongSpec,
} from "./songs";

export interface Note {
  midi: number;
  time: number;
  duration: number;
  velocity: number;
}
export interface Hit {
  drum: "kick" | "snare" | "hat" | "crash";
  time: number;
  velocity: number;
}
export type ChordQuality =
  | "major"
  | "minor"
  | "dominant7"
  | "major7"
  | "minor7"
  | "diminished";
export interface ChordTruth {
  time: number;
  end: number;
  /** "C", "Am", "G7", "Fmaj7", "C/E", "Bdim", "Em7". */
  symbol: string;
  /** Pitch class, 0 = C. */
  root: number;
  quality: ChordQuality;
  /** Pitch class of the lowest note (the root unless a slash chord). */
  bass: number;
}
export interface Truth {
  id: string;
  tempo: number;
  key: { tonic: number; mode: Mode; name: string };
  tuningCents: number;
  lead: number;
  /** Every beat, from `lead` to the end of the last bar. */
  beats: number[];
  downbeats: number[];
  chords: ChordTruth[];
  sections: { start: number; end: number; label: string }[];
  tracks: { melody: Note[]; bass: Note[]; keys: Note[]; drums: Hit[] };
}

export const RANGES = {
  bass: [28, 55], // E1 to G3
  keys: [48, 84], // C3 to C6
  melody: [60, 84], // C4 to C6
} as const;

// ---------------------------------------------------------------------------------------------------

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seeded(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return mulberry32(h);
}

const PCS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
function pcOf(name: string) {
  let pc = PCS[name[0]!]!;
  for (const c of name.slice(1)) pc += c === "#" ? 1 : -1;
  return (pc + 12) % 12;
}

interface Chord {
  symbol: string;
  root: number;
  bass: number;
  quality: ChordQuality;
  tones: number[];
}
const QUALITIES: Record<string, [ChordQuality, number[]]> = {
  "": ["major", [0, 4, 7]],
  m: ["minor", [0, 3, 7]],
  "7": ["dominant7", [0, 4, 7, 10]],
  maj7: ["major7", [0, 4, 7, 11]],
  m7: ["minor7", [0, 3, 7, 10]],
  dim: ["diminished", [0, 3, 6]],
};
export function parseChord(symbol: string): Chord {
  const m = /^([A-G][b#]?)(maj7|m7|7|dim|m)?(?:\/([A-G][b#]?))?$/.exec(symbol);
  if (!m) throw new Error(`Unknown chord symbol "${symbol}"`);
  const [quality, tones] = QUALITIES[m[2] ?? ""]!;
  const root = pcOf(m[1]!);
  return {
    symbol,
    root,
    bass: m[3] ? pcOf(m[3]) : root,
    quality,
    tones,
  };
}

const SCALES: Record<Mode, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};

// ---------------------------------------------------------------------------------------------------

export function arrange(spec: SongSpec): Truth {
  const { tempo, lead } = spec;
  const spb = 60 / tempo;
  const half = spb / 2;
  const beatTime = (i: number) => lead + i * spb;

  // Bars: label, position in the section, and the chord on each beat.
  interface Bar {
    label: string;
    section: number;
    inSection: number;
    sectionBars: number;
    block: number;
    chords: [Chord, Chord, Chord, Chord];
  }
  const bars: Bar[] = [];
  spec.sections.forEach((s, section) => {
    for (let j = 0; j < s.bars; j++) {
      const entry = spec.progressions[s.label][j % 4]!;
      const [a, b] = entry.split("|").map(parseChord) as [Chord, Chord?];
      const c2 = b ?? a;
      bars.push({
        label: s.label,
        section,
        inSection: j,
        sectionBars: s.bars,
        block: Math.floor(j / 4),
        chords: [a, a, c2, c2],
      });
    }
  });
  const totalBeats = bars.length * 4;
  const chordAt = (beat: number) =>
    bars[Math.floor(beat / 4)]!.chords[beat % 4]!;
  /** True where a chord symbol starts (the first beat, or a different symbol from the beat before). */
  const segStart = (beat: number) =>
    beat === 0 || chordAt(beat - 1).symbol !== chordAt(beat).symbol;
  const pcAt = (beat: number) =>
    segStart(beat) ? chordAt(beat).bass : chordAt(beat).root;
  const slotTime = (bar: number, slot: number) =>
    beatTime(bar * 4) + slot * half;
  const isChorus = (bar: Bar) => bar.label === "chorus";

  // ---- chords and sections -----------------------------------------------------------------------
  const chords: ChordTruth[] = [];
  for (let beat = 0; beat < totalBeats; beat++) {
    const c = chordAt(beat);
    if (!segStart(beat)) continue;
    chords.push({
      time: beatTime(beat),
      end: 0,
      symbol: c.symbol,
      root: c.root,
      quality: c.quality,
      bass: c.bass,
    });
  }
  chords.forEach((c, i) => {
    c.end = chords[i + 1]?.time ?? beatTime(totalBeats);
  });
  const sections: Truth["sections"] = [];
  let at = 0;
  for (const s of spec.sections) {
    sections.push({
      start: beatTime(at * 4),
      end: beatTime((at + s.bars) * 4),
      label: s.label,
    });
    at += s.bars;
  }

  // ---- bass --------------------------------------------------------------------------------------
  const bass: Note[] = [];
  {
    const rng = seeded(`${spec.id}|bass`);
    const [lo, hi] = RANGES.bass;
    let prev = 40;
    const place = (pc: number) => {
      let best = lo;
      let score = Infinity;
      for (let m = lo; m <= hi; m++) {
        if (m % 12 !== pc) continue;
        const s = Math.abs(m - prev) + (m < 33 || m > 50 ? 6 : 0);
        if (s < score) {
          score = s;
          best = m;
        }
      }
      return (prev = best);
    };
    const add = (
      bar: number,
      slot: number,
      pc: number,
      slots: number,
      v: number,
    ) =>
      bass.push({
        midi: place(pc),
        time: slotTime(bar, slot),
        duration: slots * half * 0.9,
        velocity: Math.min(1, v + (rng() - 0.5) * 0.1),
      });
    bars.forEach((bar, b) => {
      const style: BassStyle =
        (isChorus(bar) && spec.bass.chorusStyle) || spec.bass.style;
      const beat = b * 4;
      if (style === "half") {
        add(b, 0, pcAt(beat), 4, 0.85);
        add(b, 4, pcAt(beat + 2), 4, 0.75);
      } else if (style === "rootfifth") {
        const pattern = [0, 0, 7, 0, 0, 0, 7, 0];
        pattern.forEach((interval, slot) =>
          add(
            b,
            slot,
            (pcAt(beat + (slot >> 1)) + interval) % 12,
            1,
            slot % 4 === 0 ? 0.88 : 0.72,
          ),
        );
      } else {
        // walking quarters, the last one approaching the next bar's root
        const c = chordAt(beat + 1);
        const third = (c.root + c.tones[1]!) % 12;
        const fifth = (c.root + c.tones[2]!) % 12;
        add(b, 0, pcAt(beat), 2, 0.88);
        add(b, 2, rng() < 0.5 ? third : fifth, 2, 0.72);
        add(b, 4, pcAt(beat + 2), 2, 0.8);
        const next = b + 1 < bars.length ? chordAt(beat + 4) : null;
        const current = chordAt(beat + 3);
        const approach =
          next && next.root !== current.root
            ? (next.root + (rng() < 0.5 ? 11 : 1)) % 12
            : fifth;
        add(b, 6, approach, 2, 0.72);
      }
    });
  }

  // ---- keys --------------------------------------------------------------------------------------
  const keys: Note[] = [];
  {
    const rng = seeded(`${spec.id}|keys`);
    const guitar = spec.keys.instrument.endsWith("guitar");
    const voicing = (c: Chord): number[] => {
      const low = 48 + c.bass;
      if (guitar) {
        const root = 48 + c.root;
        const [, third, fifth] = c.tones as [number, number, number];
        return [
          low,
          root + fifth,
          root + (c.tones[3] ?? 12),
          root + 12 + third,
          root + 12 + fifth,
        ].sort((a, b) => a - b);
      }
      return [low, ...c.tones.map((t) => 60 + ((c.root + t) % 12))].sort(
        (a, b) => a - b,
      );
    };
    const add = (midi: number, time: number, duration: number, v: number) =>
      keys.push({
        midi,
        time,
        duration,
        velocity: Math.min(1, Math.max(0.2, v + (rng() - 0.5) * 0.08)),
      });
    bars.forEach((bar, b) => {
      const style: KeysStyle =
        (isChorus(bar) && spec.keys.chorusStyle) || spec.keys.style;
      const beat = b * 4;
      const voiceAt = (slot: number) => voicing(chordAt(beat + (slot >> 1)));
      if (style === "whole") {
        const split = bar.chords[0].symbol !== bar.chords[2].symbol;
        for (const [slot, slots] of split
          ? [
              [0, 4],
              [4, 4],
            ]
          : [[0, 8]])
          for (const m of voiceAt(slot!))
            add(m, slotTime(b, slot!), slots! * half * 0.96, 0.7);
      } else if (style === "quarters") {
        for (let slot = 0; slot < 8; slot += 2)
          for (const m of voiceAt(slot))
            add(m, slotTime(b, slot), 2 * half * 0.8, slot === 0 ? 0.8 : 0.68);
      } else if (style === "offbeat") {
        for (const slot of [1, 3, 5, 7])
          for (const m of voiceAt(slot))
            add(m, slotTime(b, slot), half * 0.6, 0.72);
      } else if (style === "strum") {
        const hits = [0, 2, 3, 5, 6, 7];
        hits.forEach((slot, i) => {
          const next = hits[i + 1] ?? 8;
          const down = slot % 2 === 0;
          const v = voiceAt(slot);
          const strings = down ? v : v.slice(-4).reverse();
          strings.forEach((m, k) => {
            const offset = k * 0.012;
            add(
              m,
              slotTime(b, slot) + offset,
              (next - slot) * half * 0.95 - offset,
              down ? 0.78 : 0.6,
            );
          });
        });
      } else {
        const order = [0, 2, 3, 2, 1, 2, 3, 2];
        order.forEach((index, slot) => {
          const v = voiceAt(slot);
          add(
            v[index % v.length]!,
            slotTime(b, slot),
            Math.min(3, 8 - slot) * half * 0.95,
            slot % 4 === 0 ? 0.75 : 0.6,
          );
        });
      }
    });
  }

  // ---- melody ------------------------------------------------------------------------------------
  const melody: Note[] = [];
  {
    const scale = SCALES[spec.key.mode];
    const inScale = (m: number) =>
      scale.includes((((m - spec.key.tonic) % 12) + 12) % 12);
    const pitches: number[] = [];
    for (let m = 62; m <= 82; m++) if (inScale(m)) pitches.push(m);
    const NORMAL = [
      [2, 2, 2, 2],
      [2, 1, 1, 2, 2],
      [1, 1, 2, 2, 2],
      [3, 1, 2, 2],
      [2, 2, -2, 2],
      [-2, 2, 2, 2],
      [2, 1, 1, 1, 1, 2],
      [4, 2, 2],
      [2, 2, 4],
      [1, 1, 1, 1, 2, 2],
    ];
    const CADENCE = [
      [2, 2, 4],
      [4, 4],
      [2, 1, 1, 4],
      [3, 1, 4],
      [2, 2, 2, -2],
    ];
    const centreOf = (label: string) =>
      label === "chorus" ? 74 : label === "outro" ? 70 : 67;

    // One 4-bar phrase of the section starting at global bar `first`.
    const phrase = (
      first: number,
      seed: string,
      lastSeed: string,
      centre: number,
      final: boolean,
    ) => {
      let rng = seeded(seed);
      let cur = pitches.reduce((a, b) =>
        Math.abs(b - centre) < Math.abs(a - centre) ? b : a,
      );
      for (let j = 0; j < 4; j++) {
        if (j === 3) rng = seeded(lastSeed);
        const bar = first + j;
        const templates = j === 3 ? CADENCE : NORMAL;
        const pattern =
          final && j === 3
            ? [8]
            : templates[Math.floor(rng() * templates.length)]!;
        let slot = 0;
        for (const d of pattern) {
          const len = Math.abs(d);
          if (d > 0) {
            const c = chordAt(bar * 4 + (slot >> 1));
            const strong = slot === 0 || slot === 4 || (final && j === 3);
            if (strong) {
              const pcs = c.tones.map((t) => (c.root + t) % 12);
              const target = cur + (rng() - 0.5) * 5 + (centre - cur) * 0.15;
              let best = cur;
              let score = Infinity;
              for (let m = 62; m <= 82; m++) {
                if (!pcs.includes(m % 12)) continue;
                const s = Math.abs(m - target);
                if (s < score) {
                  score = s;
                  best = m;
                }
              }
              cur = best;
            } else {
              let idx = 0;
              pitches.forEach((p, i) => {
                if (Math.abs(p - cur) < Math.abs(pitches[idx]! - cur)) idx = i;
              });
              const up =
                cur > centre + 5
                  ? rng() < 0.3
                  : cur < centre - 5
                    ? rng() < 0.7
                    : rng() < 0.5;
              const step = rng() < 0.8 ? 1 : 2;
              idx = Math.min(
                pitches.length - 1,
                Math.max(0, idx + (up ? step : -step)),
              );
              cur = pitches[idx]!;
            }
            melody.push({
              midi: cur,
              time: slotTime(bar, slot),
              duration: len * half * (len >= 3 ? 0.96 : 0.88),
              velocity: Math.min(
                1,
                (strong ? 0.85 : 0.7) + (rng() - 0.5) * 0.1,
              ),
            });
          }
          slot += len;
        }
      }
    };
    let first = 0;
    for (const s of spec.sections) {
      if (s.label !== "intro")
        for (let k = 0; k < s.bars / 4; k++) {
          const seed = `${spec.id}|${s.label}|A`;
          phrase(
            first + k * 4,
            seed,
            k % 2 === 1 ? `${spec.id}|${s.label}|B` : seed,
            centreOf(s.label),
            s.label === "outro" && k === s.bars / 4 - 1,
          );
        }
      first += s.bars;
    }
  }

  // ---- drums -------------------------------------------------------------------------------------
  const drums: Hit[] = [];
  if (spec.drums) {
    const rng = seeded(`${spec.id}|drums`);
    const all = [0, 1, 2, 3, 4, 5, 6, 7];
    const PATTERNS: Record<
      DrumPattern,
      { kick: number[]; snare: number[]; hat: number[]; level: number }
    > = {
      rock: { kick: [0, 4], snare: [2, 6], hat: all, level: 1 },
      pop: { kick: [0, 3, 4], snare: [2, 6], hat: all, level: 0.95 },
      half: { kick: [0], snare: [4], hat: [0, 2, 4, 6], level: 0.9 },
      funk: { kick: [0, 3, 5], snare: [2, 6], hat: all, level: 0.95 },
      light: { kick: [0, 4], snare: [2, 6], hat: [0, 2, 4, 6], level: 0.55 },
    };
    const add = (drum: Hit["drum"], b: number, slot: number, v: number) =>
      drums.push({
        drum,
        time: slotTime(b, slot),
        velocity: Math.min(1, Math.max(0.1, v + (rng() - 0.5) * 0.08)),
      });
    bars.forEach((bar, b) => {
      const name =
        (isChorus(bar) && spec.drums!.chorusPattern) || spec.drums!.pattern;
      const p = PATTERNS[name];
      const last = b === bars.length - 1;
      const sectionEnd = bar.inSection === bar.sectionBars - 1 && !last;
      if (bar.inSection === 0 && b > 0) add("crash", b, 0, 0.85 * p.level);
      if (last) {
        add("kick", b, 0, 0.95);
        add("crash", b, 0, 0.9);
        return;
      }
      const hatOnly = bar.label === "intro" && bar.inSection < 2;
      const until = sectionEnd ? 4 : 8;
      for (const s of p.hat)
        if (s < until) add("hat", b, s, (s % 2 === 0 ? 0.7 : 0.5) * p.level);
      if (hatOnly) return;
      for (const s of p.kick) if (s < until) add("kick", b, s, 0.9 * p.level);
      for (const s of p.snare)
        if (s < until) add("snare", b, s, 0.85 * p.level);
      if (sectionEnd)
        [0.6, 0.7, 0.85, 1].forEach((v, i) =>
          add("snare", b, 4 + i, v * p.level),
        );
    });
  }

  const sort = <T extends { time: number }>(list: T[]) =>
    list.sort((a, b) => a.time - b.time);
  const beats = Array.from({ length: totalBeats }, (_, i) => beatTime(i));
  return {
    id: spec.id,
    tempo,
    key: {
      tonic: spec.key.tonic,
      mode: spec.key.mode,
      name: `${spec.key.name} ${spec.key.mode}`,
    },
    tuningCents: spec.tuningCents,
    lead,
    beats,
    downbeats: beats.filter((_, i) => i % 4 === 0),
    chords,
    sections,
    tracks: {
      melody: sort(melody),
      bass: sort(bass),
      keys: sort(keys),
      drums: sort(drums),
    },
  };
}
