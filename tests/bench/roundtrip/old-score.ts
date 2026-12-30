// Frozen copy of packages/sdk/src/song/score.ts at commit bb8100c6 (the first release of Song Studio): the
// round-trip bench's baseline writer (--writer=old). Do not edit; only the import paths changed.
import type { ChordAnalysis, TranscribedNote } from "@practice-lab/protocol";
import type { ChordKey } from "../../../packages/sdk/src/recordings/chord-beats";
import type { SongMap } from "../../../packages/sdk/src/song/form";

/**
 * A score from a song (Song Studio): the notes lab.media.transcribe heard, split into a melody (the top
 * line) and a bass line (the bottom one), each made one note at a time, placed on the song's own beats
 * (so a song that drifts in tempo still lines up), rounded to sixteenths, and written as MusicXML with
 * the chord symbols over the melody. Pure: no audio.
 */

export interface ScoreNote {
  /** Sixteenths from the first bar line. */
  start: number;
  /** Sixteenths. */
  length: number;
  midi: number;
}

export type DrumName = "kick" | "snare" | "hat";

export interface ScorePart {
  name: string;
  clef: "treble" | "bass" | "percussion";
  notes: ScoreNote[];
  /** A drum part: which drums are hit on each sixteenth from the first bar line (`notes` is empty). */
  hits?: { start: number; drums: DrumName[] }[];
}

export interface SongScore {
  title: string;
  key: ChordKey | null;
  tempo: number;
  /** Bars in the score (4/4). */
  bars: number;
  parts: ScorePart[];
  /** Chord symbols: sixteenths from the first bar line. */
  chords: { start: number; text: string }[];
}

export interface ScoreOptions {
  title?: string;
  /** Which lines to write; default both. */
  melody?: boolean;
  bass?: boolean;
  /** The MIDI note that parts melody from bass, default 55 (G3): the bass line stays under it. */
  split?: number;
  /**
   * From a separated song (lab.media.stems): the notes heard in the melody's stem and in the bass
   * stem, each used whole for its line instead of splitting `notes`, and the drum stem's hits
   * (lab.media.analyze({ stem: "drums" }).drums) for a drum part.
   */
  melodyNotes?: readonly TranscribedNote[];
  bassNotes?: readonly TranscribedNote[];
  drums?: readonly { drum: DrumName; time: number; strength?: number }[];
}

/** A transcribed note shorter than this (seconds) is a click or an overtone, not a note. */
const SHORTEST = 0.06;
/** Notes starting within this (seconds) of each other start together. */
const TOGETHER = 0.05;

/** Seconds → beats on the song's own beat grid (beats past either end go on at the nearest tempo). */
export function beatClock(beats: readonly number[]) {
  const n = beats.length;
  const step = (i: number) => beats[i + 1]! - beats[i]!;
  return (t: number): number => {
    if (n < 2) return 0;
    if (t <= beats[0]!) return (t - beats[0]!) / step(0);
    if (t >= beats[n - 1]!) return n - 1 + (t - beats[n - 1]!) / step(n - 2);
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (beats[mid]! <= t) lo = mid;
      else hi = mid;
    }
    return lo + (t - beats[lo]!) / step(lo);
  };
}

/** No bass line goes above this note (C4). */
const BASS_TOP = 60;
/** Pieces of one held note closer than this (seconds) are joined. */
const JOIN = 0.07;
/** A piece this much quieter than its neighbours starts the note again. */
const DIP = 0.75;
/** A low note's first piece this much quieter than the next is dropped: the attack is the next one. */
const DEEP = 0.6;
/** The same pitch is not started again sooner than this (seconds). */
const AGAIN = 0.15;

/**
 * The note model chops a held note into pieces that follow each other with no gap, and hears quiet
 * blips a semitone away or an octave up between them (vibrato, overtones). This joins the pieces of each
 * pitch back into one note and drops the blips, so a line can be picked from real notes.
 */
export function joinNotes(
  notes: readonly TranscribedNote[],
): TranscribedNote[] {
  const sorted = [...notes].sort((a, b) => a.time - b.time);
  // Chains of pieces of one pitch that follow each other without a gap.
  const open = new Map<number, TranscribedNote[]>();
  const chains: TranscribedNote[][] = [];
  for (const note of sorted) {
    const chain = open.get(note.midi);
    const last = chain?.at(-1);
    if (chain && last && note.time - (last.time + last.duration) < JOIN) {
      chain.push(note);
      continue;
    }
    const fresh = [note];
    open.set(note.midi, fresh);
    chains.push(fresh);
  }
  const out: TranscribedNote[] = [];
  const emit = (pieces: TranscribedNote[]) => {
    if (!pieces.length) return;
    // A much quieter first piece of a low note is the model hearing the attack early.
    const lead =
      pieces.length > 1 &&
      pieces[0]!.midi < BASS_TOP &&
      pieces[0]!.velocity < pieces[1]!.velocity * DEEP
        ? 1
        : 0;
    const first = pieces[lead]!;
    const end = pieces.at(-1)!;
    out.push({
      midi: first.midi,
      time: first.time,
      duration: end.time + end.duration - first.time,
      velocity: Math.max(...pieces.map((n) => n.velocity)),
    });
  };
  for (const chain of chains) {
    // The same note played again shows as a quieter piece between two louder ones.
    let from = 0;
    for (let i = 1; i + 1 < chain.length; i++) {
      const piece = chain[i]!;
      const dip =
        piece.velocity < chain[i - 1]!.velocity * DIP &&
        piece.velocity < chain[i + 1]!.velocity * DIP;
      if (!dip || piece.time - chain[from]!.time < AGAIN) continue;
      emit(chain.slice(from, i));
      from = i;
    }
    emit(chain.slice(from));
  }
  out.sort((a, b) => a.time - b.time);
  // A short, quiet note inside a longer, louder one a semitone, an octave or a twelfth away is its shadow.
  const SHADOWS = new Set([1, 12, 19, 24]);
  return out.filter((n) => {
    if (n.duration >= 0.2 && n.velocity >= 0.35) return true;
    return !out.some(
      (o) =>
        o !== n &&
        SHADOWS.has(Math.abs(o.midi - n.midi)) &&
        o.time <= n.time + 0.03 &&
        o.time + o.duration >= n.time + n.duration - 0.03 &&
        o.duration > n.duration * 1.5 &&
        o.velocity > n.velocity,
    );
  });
}

/**
 * One line from many notes: at each moment that notes start together, the highest (`top`) or lowest of
 * them on its side of the split, if it is loud enough next to its neighbours; each note lasts until the
 * next one in the line starts.
 */
export function pickLine(
  notes: readonly TranscribedNote[],
  side: "top" | "bottom",
  split: number,
): TranscribedNote[] {
  const pool = joinNotes(notes)
    .filter((n) => n.duration >= SHORTEST)
    .filter((n) =>
      side === "top" ? n.midi >= split : n.midi < Math.min(split, BASS_TOP),
    )
    .sort((a, b) => a.time - b.time || a.midi - b.midi);
  const line: TranscribedNote[] = [];
  let i = 0;
  while (i < pool.length) {
    let j = i;
    while (j < pool.length && pool[j]!.time - pool[i]!.time < TOGETHER) j++;
    const group = pool.slice(i, j);
    const loudest = Math.max(...group.map((n) => n.velocity));
    // The edge note, unless it is much quieter than the rest (a ringing overtone).
    const ordered = side === "top" ? [...group].reverse() : group;
    const pick =
      ordered.find((n) => n.velocity >= loudest * 0.5) ?? ordered[0]!;
    // A note inside a longer one already sounding, and below it (for the top line), is accompaniment.
    const prev = line.at(-1);
    const covered =
      prev &&
      prev.time + prev.duration > pick.time + pick.duration * 0.5 &&
      (side === "top" ? pick.midi < prev.midi : pick.midi > prev.midi);
    if (!covered) line.push({ ...pick });
    i = j;
  }
  for (let k = 0; k + 1 < line.length; k++) {
    const next = line[k + 1]!;
    line[k]!.duration = Math.min(line[k]!.duration, next.time - line[k]!.time);
  }
  return line;
}

/** A line on the beat grid in sixteenths from the first bar line, one note at a time. */
function quantise(
  line: TranscribedNote[],
  clock: (t: number) => number,
  firstBeat: number,
): ScoreNote[] {
  const out: ScoreNote[] = [];
  for (const note of line) {
    const start = Math.round((clock(note.time) - firstBeat) * 4);
    let end = Math.round((clock(note.time + note.duration) - firstBeat) * 4);
    if (start < 0) continue;
    if (end <= start) end = start + 1;
    const prev = out.at(-1);
    if (prev && prev.start === start) {
      // Two notes rounded onto the same sixteenth: keep the longer.
      if (end - start > prev.length)
        Object.assign(prev, { length: end - start, midi: note.midi });
      continue;
    }
    if (prev && prev.start + prev.length > start)
      prev.length = start - prev.start;
    out.push({ start, length: end - start, midi: note.midi });
  }
  return out;
}

/** The score of a song from its transcribed notes and its map (lab.theory.songMap). */
export function songScore(
  notes: readonly TranscribedNote[],
  analysis: ChordAnalysis,
  map: SongMap,
  options: ScoreOptions = {},
): SongScore {
  const split = options.split ?? 55;
  const clock = beatClock(analysis.beats);
  const firstBeat = map.bars[0]?.beat ?? 0;
  const bars = map.bars.length;
  const parts: ScorePart[] = [];
  const inScore = (n: ScoreNote) => n.start < bars * 16;
  const trim = (list: ScoreNote[]) =>
    list
      .filter(inScore)
      .map((n) => ({ ...n, length: Math.min(n.length, bars * 16 - n.start) }));
  if (options.melody !== false)
    parts.push({
      name: "Melody",
      clef: "treble",
      notes: trim(
        quantise(
          options.melodyNotes
            ? pickLine(options.melodyNotes, "top", 0)
            : pickLine(notes, "top", split),
          clock,
          firstBeat,
        ),
      ),
    });
  if (options.bass !== false)
    parts.push({
      name: "Bass",
      clef: "bass",
      notes: trim(
        quantise(
          options.bassNotes
            ? pickLine(options.bassNotes, "bottom", 128)
            : pickLine(notes, "bottom", split),
          clock,
          firstBeat,
        ),
      ),
    });
  if (options.drums?.length) {
    const at = new Map<number, Set<DrumName>>();
    for (const hit of options.drums) {
      const start = Math.round((clock(hit.time) - firstBeat) * 4);
      if (start < 0 || start >= bars * 16) continue;
      if (!at.has(start)) at.set(start, new Set());
      at.get(start)!.add(hit.drum);
    }
    const order: DrumName[] = ["kick", "snare", "hat"];
    parts.push({
      name: "Drums",
      clef: "percussion",
      notes: [],
      hits: [...at.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([start, drums]) => ({
          start,
          drums: order.filter((d) => drums.has(d)),
        })),
    });
  }
  const chords: SongScore["chords"] = [];
  map.bars.forEach((bar, b) => {
    bar.chords.forEach((c, half) => {
      if (c.text === "N.C." || c.text === "-") return;
      if (chords.at(-1)?.text === c.text) return;
      chords.push({ start: b * 16 + half * 8, text: c.text });
    });
  });
  return {
    title: options.title ?? "Song",
    key: map.key,
    tempo: map.tempo,
    bars,
    parts,
    chords,
  };
}

// ---------- MusicXML ----------

const SHARP_NAMES: [string, number][] = [
  ["C", 0],
  ["C", 1],
  ["D", 0],
  ["D", 1],
  ["E", 0],
  ["F", 0],
  ["F", 1],
  ["G", 0],
  ["G", 1],
  ["A", 0],
  ["A", 1],
  ["B", 0],
];
const FLAT_NAMES: [string, number][] = [
  ["C", 0],
  ["D", -1],
  ["D", 0],
  ["E", -1],
  ["E", 0],
  ["F", 0],
  ["G", -1],
  ["G", 0],
  ["A", -1],
  ["A", 0],
  ["B", -1],
  ["B", 0],
];

/** The key signature in fifths (−7…7): G major 1, F major −1, A minor 0. */
export function keyFifths(key: ChordKey | null): number {
  if (!key) return 0;
  const major = key.mode === "major" ? key.tonic : (key.tonic + 3) % 12;
  const fifths = (major * 7) % 12; // C0 G1 D2 A3 E4 B5 F#6 Db7(=−5)…
  return fifths > 6 ? fifths - 12 : fifths === 6 ? -6 : fifths;
}

function spell(midi: number, flats: boolean) {
  const [step, alter] = (flats ? FLAT_NAMES : SHARP_NAMES)[midi % 12]!;
  // Cb/B# never appear with these tables, so the octave is midi's.
  return { step, alter, octave: Math.floor(midi / 12) - 1 };
}

const TYPES: Record<number, [string, number]> = {
  16: ["whole", 0],
  12: ["half", 1],
  8: ["half", 0],
  6: ["quarter", 1],
  4: ["quarter", 0],
  3: ["eighth", 1],
  2: ["eighth", 0],
  1: ["16th", 0],
};

/** Lengths (sixteenths) that each draw as one note, splitting at beats so the rhythm reads. */
function pieces(start: number, length: number): number[] {
  const out: number[] = [];
  let at = start;
  let left = length;
  while (left > 0) {
    const inBar = at % 16;
    let take = 0;
    for (const l of [16, 12, 8, 6, 4, 3, 2, 1]) {
      if (l > left) continue;
      // Whole and dotted halves only from the bar line, halves from beat 1 or 3, quarters on a beat.
      if (l >= 12 && inBar !== 0) continue;
      if ((l === 8 || l === 6) && inBar % 8 !== 0) continue;
      if ((l === 4 || l === 3) && inBar % 4 !== 0) continue;
      if (l === 2 && inBar % 2 !== 0) continue;
      take = l;
      break;
    }
    out.push(take);
    at += take;
    left -= take;
  }
  return out;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const KINDS: [RegExp, string, string][] = [
  [/^maj7$/, "major-seventh", "maj7"],
  [/^m7b5$/, "half-diminished", "m7b5"],
  [/^m7$/, "minor-seventh", "m7"],
  [/^dim7$/, "diminished-seventh", "dim7"],
  [/^dim$/, "diminished", "dim"],
  [/^aug$/, "augmented", "aug"],
  [/^7$/, "dominant", "7"],
  [/^m$/, "minor", "m"],
  [/^sus4$/, "suspended-fourth", "sus4"],
  [/^sus2$/, "suspended-second", "sus2"],
  [/^7sus4$/, "suspended-fourth", "7sus4"],
  [/^6$/, "major-sixth", "6"],
  [/^m6$/, "minor-sixth", "m6"],
  [/^$/, "major", ""],
];

function harmony(text: string): string {
  const m = /^([A-G])([b#]?)([^/]*)(?:\/([A-G])([b#]?))?$/.exec(text);
  if (!m) return "";
  const alter = (a: string | undefined) =>
    a === "#"
      ? "<root-alter>1</root-alter>"
      : a === "b"
        ? "<root-alter>-1</root-alter>"
        : "";
  const kind = KINDS.find(([re]) => re.test(m[3] ?? "")) ?? KINDS.at(-1)!;
  const bass = m[4]
    ? `<bass><bass-step>${m[4]}</bass-step>${m[5] === "#" ? "<bass-alter>1</bass-alter>" : m[5] === "b" ? "<bass-alter>-1</bass-alter>" : ""}</bass>`
    : "";
  return `<harmony><root><root-step>${m[1]}</root-step>${alter(m[2])}</root><kind text="${esc(kind[2])}">${kind[1]}</kind>${bass}</harmony>`;
}

/** Where each drum sits on the five lines (the usual drum key), and its notehead. */
const DRUM_PLACES: Record<
  DrumName,
  [step: string, octave: number, head: string]
> = {
  kick: ["F", 4, ""],
  snare: ["C", 5, ""],
  hat: ["G", 5, "x"],
};

/** The score as a MusicXML 4.0 partwise document, ready for <lab-sheet>.load() or lab.export. */
export function toMusicXML(score: SongScore): string {
  const fifths = keyFifths(score.key);
  const flats = fifths < 0;
  const mode = score.key?.mode ?? "major";
  const bars = Math.max(1, score.bars);
  const partList = score.parts
    .map(
      (p, i) =>
        `<score-part id="P${i + 1}"><part-name>${esc(p.name)}</part-name>${p.clef === "percussion" ? `<midi-instrument id="P${i + 1}-I1"><midi-channel>10</midi-channel></midi-instrument>` : ""}</score-part>`,
    )
    .join("");
  const parts = score.parts.map((part, index) => {
    const measures: string[] = [];
    for (let bar = 0; bar < bars; bar++) {
      const from = bar * 16;
      const to = from + 16;
      // Points where something starts or stops in this bar: notes, rests, and (on the melody) chords.
      const cuts = new Set<number>([from, to]);
      // A drum hit lasts to the next hit or the end of its beat, so the rhythm reads in beats.
      const hits = part.hits ?? [];
      const struck = hits.map((h, i) => ({
        start: h.start,
        length:
          Math.min(
            hits[i + 1]?.start ?? Infinity,
            (Math.floor(h.start / 4) + 1) * 4,
          ) - h.start,
        midi: 0,
        drums: h.drums,
      }));
      const sounding: (ScoreNote & { drums?: DrumName[] })[] = (
        part.clef === "percussion" ? struck : part.notes
      ).filter((n) => n.start < to && n.start + n.length > from);
      for (const n of sounding) {
        cuts.add(Math.max(from, n.start));
        cuts.add(Math.min(to, n.start + n.length));
      }
      const chordsHere =
        index === 0
          ? score.chords.filter((c) => c.start >= from && c.start < to)
          : [];
      for (const c of chordsHere) cuts.add(c.start);
      const points = [...cuts].sort((a, b) => a - b);
      let body = "";
      if (bar === 0) {
        body += `<attributes><divisions>4</divisions><key><fifths>${fifths}</fifths><mode>${mode}</mode></key><time><beats>4</beats><beat-type>4</beat-type></time>${part.clef === "percussion" ? "<clef><sign>percussion</sign></clef>" : `<clef><sign>${part.clef === "bass" ? "F" : "G"}</sign><line>${part.clef === "bass" ? 4 : 2}</line></clef>`}</attributes>`;
        if (index === 0)
          body += `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${Math.round(score.tempo) || 120}</per-minute></metronome></direction-type><sound tempo="${Math.round(score.tempo) || 120}"/></direction>`;
      }
      for (let k = 0; k + 1 < points.length; k++) {
        const a = points[k]!;
        const b = points[k + 1]!;
        const chord = chordsHere.find((c) => c.start === a);
        if (chord) body += harmony(chord.text);
        const note = sounding.find(
          (n) => n.start <= a && n.start + n.length >= b,
        );
        const lengths = pieces(a - from, b - a);
        let at = a;
        lengths.forEach((len) => {
          const [type, dots] = TYPES[len]!;
          const dot = "<dot/>".repeat(dots);
          if (!note) {
            const whole = len === 16 && b - a === 16;
            body += `<note><rest${whole ? ' measure="yes"' : ""}/><duration>${len}</duration><voice>1</voice>${whole ? "" : `<type>${type}</type>${dot}`}</note>`;
          } else if (note.drums) {
            note.drums.forEach((drum, d) => {
              const [step, octave, head] = DRUM_PLACES[drum];
              body += `<note>${d ? "<chord/>" : ""}<unpitched><display-step>${step}</display-step><display-octave>${octave}</display-octave></unpitched><duration>${len}</duration><voice>1</voice><type>${type}</type>${dot}<stem>up</stem>${head ? `<notehead>${head}</notehead>` : ""}</note>`;
            });
          } else {
            const { step, alter, octave } = spell(note.midi, flats);
            const tieStart = at + len < note.start + note.length;
            const tieStop = at > note.start;
            const ties =
              (tieStop ? '<tie type="stop"/>' : "") +
              (tieStart ? '<tie type="start"/>' : "");
            const tied =
              (tieStop ? '<tied type="stop"/>' : "") +
              (tieStart ? '<tied type="start"/>' : "");
            body += `<note><pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ""}<octave>${octave}</octave></pitch><duration>${len}</duration>${ties}<voice>1</voice><type>${type}</type>${dot}${tied ? `<notations>${tied}</notations>` : ""}</note>`;
          }
          at += len;
        });
      }
      measures.push(`<measure number="${bar + 1}">${body}</measure>`);
    }
    return `<part id="P${index + 1}">${measures.join("")}</part>`;
  });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n' +
    `<score-partwise version="4.0"><work><work-title>${esc(score.title)}</work-title></work><part-list>${partList}</part-list>${parts.join("")}</score-partwise>\n`
  );
}

/** The score's lines as tracks for lab.notation.toMidi({ bpm, tracks }), beats from the first bar line. */
export function toMidiTracks(score: SongScore) {
  return score.parts.map((part) => ({
    name: part.name,
    instrument: part.clef === "bass" ? "electric-bass" : "piano",
    notes: part.hits
      ? part.hits.flatMap((h) =>
          h.drums.map((drum) => ({
            beat: h.start / 4,
            drum,
          })),
        )
      : part.notes.map((n) => ({
          beat: n.start / 4,
          duration: n.length / 4,
          pitch: n.midi,
        })),
  }));
}
