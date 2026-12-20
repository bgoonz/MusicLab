import type { ChordKey } from "../chord-beats";
import { pieces } from "./notation-pieces";
import {
  TICKS,
  barTicks,
  type DrumName,
  type ScoreNote,
  type SongScore,
} from "./types";

/** MusicXML and MIDI from a written song (types.ts). */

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

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** A chord's quality as MusicXML's kind and the text to show, and a degree added to it (the 9 of add9). */
const KINDS: [RegExp, string, string, number?][] = [
  [/^add9$/, "major", "add9", 9],
  [/^m\(add9\)$/, "minor", "m(add9)", 9],
  [/^maj9$/, "major-ninth", "maj9"],
  [/^m9$/, "minor-ninth", "m9"],
  [/^9$/, "dominant-ninth", "9"],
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

function harmony(text: string, offset = 0): string {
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
  const degree = kind[3]
    ? `<degree><degree-value>${kind[3]}</degree-value><degree-alter>0</degree-alter><degree-type>add</degree-type></degree>`
    : "";
  return `<harmony><root><root-step>${m[1]}</root-step>${alter(m[2])}</root><kind text="${esc(kind[2])}">${kind[1]}</kind>${bass}${degree}${offset ? `<offset>${offset}</offset>` : ""}</harmony>`;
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

interface Sounding {
  start: number;
  length: number;
  midis: number[];
  /** Where each of `midis` starts and ends as a note: one held past this stretch is tied. */
  spans?: [start: number, end: number][];
  drums?: DrumName[];
}

/**
 * What sounds, stretch by stretch: notes that share a start are one stem, and a note held while others
 * start is cut there and tied across (a staff is one voice on the page).
 */
function chordsOf(notes: readonly ScoreNote[]): Sounding[] {
  const edges = [
    ...new Set(notes.flatMap((n) => [n.start, n.start + n.length])),
  ].sort((a, b) => a - b);
  const sorted = [...notes].sort(
    (a, b) => a.start - b.start || a.midi - b.midi,
  );
  const out: Sounding[] = [];
  let from = 0;
  for (let i = 0; i + 1 < edges.length; i++) {
    const a = edges[i]!;
    const b = edges[i + 1]!;
    while (
      from < sorted.length &&
      sorted[from]!.start + sorted[from]!.length <= a
    )
      from++;
    const sounding = new Map<number, [number, number]>();
    for (let k = from; k < sorted.length && sorted[k]!.start <= a; k++) {
      const n = sorted[k]!;
      if (n.start + n.length < b) continue;
      const had = sounding.get(n.midi);
      sounding.set(n.midi, [
        Math.min(had?.[0] ?? Infinity, n.start),
        Math.max(had?.[1] ?? 0, n.start + n.length),
      ]);
    }
    if (!sounding.size) continue;
    const midis = [...sounding.keys()].sort((x, y) => x - y);
    out.push({
      start: a,
      length: b - a,
      midis,
      spans: midis.map((midi) => sounding.get(midi)!),
    });
  }
  return out;
}

/** The score as a MusicXML 4.0 partwise document, ready for <lab-sheet>.load() or lab.export. */
export function toMusicXML(score: SongScore): string {
  const fifths = keyFifths(score.key);
  const flats = fifths < 0;
  const mode = score.key?.mode ?? "major";
  const perBar = barTicks(score.meter);
  const compound = score.meter.beatType === 8 && score.meter.beats % 3 === 0;
  const beat = compound ? 18 : TICKS;
  const bars = Math.max(1, score.bars);
  const tempo = Math.round(score.tempo) || 100;
  const partList = score.parts
    .map(
      (p, i) =>
        `<score-part id="P${i + 1}"><part-name>${esc(p.name)}</part-name>${p.clef === "percussion" ? `<midi-instrument id="P${i + 1}-I1"><midi-channel>10</midi-channel></midi-instrument>` : ""}</score-part>`,
    )
    .join("");
  const parts = score.parts.map((part, index) => {
    const measures: string[] = [];
    const hits = part.hits ?? [];
    // A drum hit lasts to the next hit or the end of its beat, so the rhythm reads in beats.
    const events: Sounding[] =
      part.clef === "percussion"
        ? hits.map((h, i) => ({
            start: h.start,
            length:
              Math.min(
                hits[i + 1]?.start ?? Infinity,
                (Math.floor(h.start / beat) + 1) * beat,
              ) - h.start,
            midis: [],
            drums: h.drums,
          }))
        : chordsOf(part.notes);
    let next = 0;
    for (let bar = score.pickup ? -1 : 0; bar < bars; bar++) {
      const from = bar < 0 ? -score.pickup : bar * perBar;
      const to = bar < 0 ? 0 : from + perBar;
      while (
        next < events.length &&
        events[next]!.start + events[next]!.length <= from
      )
        next++;
      const here: Sounding[] = [];
      for (let k = next; k < events.length && events[k]!.start < to; k++)
        here.push(events[k]!);
      const symbols =
        index === 0
          ? score.chords.filter((c) => c.start >= from && c.start < to)
          : [];
      let body = "";
      if (measures.length === 0) {
        body += `<attributes><divisions>${TICKS}</divisions><key><fifths>${fifths}</fifths><mode>${mode}</mode></key><time><beats>${score.meter.beats}</beats><beat-type>${score.meter.beatType}</beat-type></time>${part.clef === "percussion" ? "<clef><sign>percussion</sign></clef>" : `<clef><sign>${part.clef === "bass" ? "F" : "G"}</sign><line>${part.clef === "bass" ? 4 : 2}</line></clef>`}</attributes>`;
        if (index === 0) {
          const unit = compound
            ? `<beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>${Math.round(tempo / 1.5)}</per-minute>`
            : `<beat-unit>quarter</beat-unit><per-minute>${tempo}</per-minute>`;
          body += `<direction placement="above"><direction-type><metronome>${unit}</metronome></direction-type><sound tempo="${tempo}"/></direction>`;
          if (score.swing)
            body += `<direction placement="above"><direction-type><words>Swing</words></direction-type><sound><swing><first>2</first><second>1</second><swing-type>eighth</swing-type></swing></sound></direction>`;
        }
      }
      const section =
        index === 0 && bar >= 0
          ? score.sections.find((s) => s.bar === bar)
          : undefined;
      if (section)
        body += `<direction placement="above"><direction-type><rehearsal>${esc(section.label)}</rehearsal></direction-type></direction>`;
      // Chord symbols sit at an offset from the start of the bar, so they never cut a note in two.
      for (const c of symbols) body += harmony(c.text, c.start - from);
      const at = (tick: number) =>
        (bar < 0 ? perBar - score.pickup : 0) + tick - from;
      const rest = (a: number, b: number) => {
        if (a === from && b === to && bar >= 0) {
          body += `<note><rest measure="yes"/><duration>${perBar}</duration><voice>1</voice></note>`;
          return;
        }
        emit(a, b, null);
      };
      const emit = (a: number, b: number, note: Sounding | null) => {
        const list = pieces(at(a), b - a, score.meter);
        let pos = a;
        for (const p of list) {
          // Triplets bracket by the beat.
          const inBeat = at(pos) % beat;
          const starts = p.triplet && inBeat === 0;
          const stops = p.triplet && inBeat + p.length === beat;
          const ratio = p.triplet
            ? "<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>"
            : "";
          const bracket =
            (starts ? '<tuplet type="start" bracket="yes"/>' : "") +
            (stops ? '<tuplet type="stop"/>' : "");
          const dot = "<dot/>".repeat(p.dots);
          if (!note) {
            body += `<note><rest/><duration>${p.length}</duration><voice>1</voice><type>${p.type}</type>${dot}${ratio}${bracket ? `<notations>${bracket}</notations>` : ""}</note>`;
          } else if (note.drums) {
            note.drums.forEach((drum, d) => {
              const [step, octave, head] = DRUM_PLACES[drum];
              body += `<note>${d ? "<chord/>" : ""}<unpitched><display-step>${step}</display-step><display-octave>${octave}</display-octave></unpitched><duration>${p.length}</duration><voice>1</voice><type>${p.type}</type>${dot}${ratio}<stem>up</stem>${head ? `<notehead>${head}</notehead>` : ""}${bracket && !d ? `<notations>${bracket}</notations>` : ""}</note>`;
            });
          } else {
            note.midis.forEach((midi, d) => {
              const [began, ends] = note.spans?.[d] ?? [
                note.start,
                note.start + note.length,
              ];
              const tieStop = pos > began;
              const tieStart = pos + p.length < ends;
              const ties =
                (tieStop ? '<tie type="stop"/>' : "") +
                (tieStart ? '<tie type="start"/>' : "");
              const tied =
                (tieStop ? '<tied type="stop"/>' : "") +
                (tieStart ? '<tied type="start"/>' : "");
              const { step, alter, octave } = spell(midi, flats);
              const marks = tied + (d ? "" : bracket);
              body += `<note>${d ? "<chord/>" : ""}<pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ""}<octave>${octave}</octave></pitch><duration>${p.length}</duration>${ties}<voice>1</voice><type>${p.type}</type>${dot}${ratio}${marks ? `<notations>${marks}</notations>` : ""}</note>`;
            });
          }
          pos += p.length;
        }
      };
      let pos = from;
      for (const n of here) {
        const a = Math.max(from, n.start);
        const b = Math.min(to, n.start + n.length);
        if (a > pos) rest(pos, a);
        if (b > Math.max(a, pos)) emit(Math.max(a, pos), b, n);
        pos = Math.max(pos, b);
      }
      if (pos < to) rest(pos, to);
      measures.push(
        bar < 0
          ? `<measure number="0" implicit="yes">${body}</measure>`
          : `<measure number="${bar + 1}">${body}</measure>`,
      );
    }
    return `<part id="P${index + 1}">${measures.join("")}</part>`;
  });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n' +
    `<score-partwise version="4.0"><work><work-title>${esc(score.title)}</work-title></work><part-list>${partList}</part-list>${parts.join("")}</score-partwise>\n`
  );
}

/** The score's lines as tracks for lab.notation.toMidi({ bpm, tracks }), beats from the first note's bar. */
export function toMidiTracks(score: SongScore) {
  const lead = score.pickup;
  return score.parts.map((part) => ({
    name: part.name,
    instrument: part.name === "Bass" ? "electric-bass" : "piano",
    notes: part.hits
      ? part.hits.flatMap((h) =>
          h.drums.map((drum) => ({ beat: (h.start + lead) / TICKS, drum })),
        )
      : part.notes.map((n) => ({
          beat: (n.start + lead) / TICKS,
          duration: n.length / TICKS,
          pitch: n.midi,
        })),
  }));
}

/**
 * The whole score as lab.notation.toMidi takes it: tracks, tempo, meter and title. A pickup has a bar of
 * its own, so the file's bar lines are the score's.
 *
 * Written (the default): every note where the page has it, at one tempo. `performance`: every note when
 * it was played in the recording (a swung eighth late, a strum ahead of the beat), as long and as loud
 * as it was, over a tempo that follows the player beat by beat; the bar lines still fall where the
 * page's do. Notes that were not heard one by one (a held chord) keep their written place.
 */
export function toMidiSong(
  score: SongScore,
  options: { performance?: boolean } = {},
) {
  const perBar = barTicks(score.meter);
  const { timeOf, tickAt } = score;
  const played = Boolean(options.performance && timeOf && tickAt);
  // A note played just ahead of the first bar line (a first strum a little early) needs room before it.
  const earliest = played
    ? Math.min(
        0,
        ...score.parts.flatMap((part) => [
          ...part.notes.map((n) =>
            n.time !== undefined ? tickAt!(n.time) : n.start,
          ),
          ...(part.hits ?? []).map((h) =>
            h.time !== undefined ? tickAt!(h.time) : h.start,
          ),
        ]),
      )
    : 0;
  const lead = Math.max(
    score.pickup > 0 ? perBar : 0,
    Math.ceil((-earliest - 0.05) / perBar) * perBar,
  );
  const quarter = (tick: number) => Math.max(0, (tick + lead) / TICKS);
  const tracks = score.parts.map((part) => ({
    name: part.name,
    instrument: part.name === "Bass" ? "electric-bass" : "piano",
    notes: part.hits
      ? part.hits.flatMap((h) =>
          h.drums.map((drum) => ({
            beat: quarter(
              played && h.time !== undefined ? tickAt!(h.time) : h.start,
            ),
            drum,
          })),
        )
      : part.notes.map((n) => {
          const heard = played && n.time !== undefined;
          const from = heard ? tickAt!(n.time!) : n.start;
          const to =
            heard && n.duration
              ? tickAt!(n.time! + n.duration)
              : from + n.length;
          return {
            beat: quarter(from),
            duration: Math.max(1 / TICKS, quarter(to) - quarter(from)),
            pitch: n.midi,
            ...(heard && n.velocity !== undefined
              ? { velocity: Math.max(0.05, Math.min(1, n.velocity)) }
              : {}),
          };
        }),
  }));
  const song = {
    bpm: Math.max(10, Math.min(400, score.tempo || 120)),
    meter: `${score.meter.beats}/${score.meter.beatType}`,
    title: score.title,
    tracks,
  };
  if (!played) return song;
  // The tempo of each beat, from when its two ends sound: the time map's own corners, so a note keeps
  // its second in the file.
  const step = score.meter.beatType === 8 ? TICKS * 1.5 : TICKS;
  const tempos: { beat: number; bpm: number }[] = [];
  const end = score.bars * perBar;
  for (let tick = -lead; tick < end; tick += step) {
    const seconds = timeOf!(tick + step) - timeOf!(tick);
    const bpm = seconds > 0 ? (60 * step) / TICKS / seconds : song.bpm;
    const value = Math.max(10, Math.min(400, bpm));
    if (Math.abs((tempos.at(-1)?.bpm ?? 0) - value) > 1e-6)
      tempos.push({ beat: (tick + lead) / TICKS, bpm: value });
  }
  return { ...song, tempos };
}
