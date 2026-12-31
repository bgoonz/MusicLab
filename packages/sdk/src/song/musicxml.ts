import type { ChordKey } from "../recordings/chord-beats";
import { dynamicsOf } from "../score/sheet-loudness";
import { scoreInstrument } from "./instruments";
import { pieces, type Piece } from "./notation-pieces";
import {
  TICKS,
  barTicks,
  type DrumName,
  type Meter,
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
  /** How loud each of `midis` plays, as the MusicXML attribute; "" where the score doesn't say. */
  loud?: string[];
  drums?: DrumName[];
}

/** A note's own loudness, as MusicXML writes it: what <lab-sheet> and a notation program play it at. */
const dynamics = (loudness: number | undefined) =>
  loudness === undefined ? "" : ` dynamics="${dynamicsOf(loudness)}"`;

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
    const loud = new Map<number, number>();
    for (let k = from; k < sorted.length && sorted[k]!.start <= a; k++) {
      const n = sorted[k]!;
      if (n.start + n.length < b) continue;
      const had = sounding.get(n.midi);
      sounding.set(n.midi, [
        Math.min(had?.[0] ?? Infinity, n.start),
        Math.max(had?.[1] ?? 0, n.start + n.length),
      ]);
      if (n.loudness !== undefined)
        loud.set(n.midi, Math.max(loud.get(n.midi) ?? 0, n.loudness));
    }
    if (!sounding.size) continue;
    const midis = [...sounding.keys()].sort((x, y) => x - y);
    out.push({
      start: a,
      length: b - a,
      midis,
      spans: midis.map((midi) => sounding.get(midi)!),
      loud: midis.map((midi) => dynamics(loud.get(midi))),
    });
  }
  return out;
}

/** A voice of a part, as MusicXML writes it: its own notes and rests through every bar. */
interface Voice {
  voice: number;
  /** The staff it is on, for a part of two. */
  staff?: 1 | 2;
  stem?: "up" | "down";
  events: Sounding[];
  /** Its silences are not printed (the notes under a tune): no rests, and nothing in a bar it is silent in. */
  quiet?: boolean;
}

/** One printed note, chord or rest, before its beams are known. */
interface Slot {
  /** Ticks from the bar line it is printed after (a pickup counts from where its bar would start). */
  at: number;
  piece: Piece;
  rest: boolean;
  /** The notes' XML, given the first note's beams. */
  xml(beams: string): string;
}

const BEAMS: Partial<Record<Piece["type"], number>> = {
  eighth: 1,
  "16th": 2,
  "32nd": 3,
};

/**
 * Beams for one voice's notes in one bar: eighths and shorter joined within each beat (a dotted quarter in
 * 6/8), and the four eighths of each half of a 4/4 bar joined when that is all the half holds. A rest
 * breaks them. A lone sixteenth beside an eighth gets a hook (a dotted eighth and a sixteenth).
 */
function beam(slots: readonly Slot[], meter: Meter, beat: number): string[] {
  const out = slots.map(() => "");
  const group = slots.map((s) => Math.floor(s.at / beat));
  if (meter.beats === 4 && meter.beatType === 4)
    for (const half of [0, 1]) {
      const own = slots.filter((s) => Math.floor(s.at / (2 * beat)) === half);
      const plain =
        own.length === 4 &&
        own.every(
          (s) =>
            !s.rest &&
            s.piece.type === "eighth" &&
            !s.piece.dots &&
            !s.piece.triplet,
        );
      if (plain)
        slots.forEach((s, i) => {
          if (Math.floor(s.at / (2 * beat)) === half) group[i] = 100 + half;
        });
    }
  const level = (i: number) =>
    slots[i]!.rest ? 0 : (BEAMS[slots[i]!.piece.type] ?? 0);
  let i = 0;
  while (i < slots.length) {
    let j = i;
    while (
      j + 1 < slots.length &&
      level(i) &&
      level(j + 1) &&
      group[j + 1] === group[i]
    )
      j++;
    if (j > i) {
      const run = Array.from({ length: j - i + 1 }, (_, k) => i + k);
      run.forEach((s, k) => {
        let xml = `<beam number="1">${k === 0 ? "begin" : k === run.length - 1 ? "end" : "continue"}</beam>`;
        for (let n = 2; n <= level(s); n++) {
          const before = k > 0 && level(run[k - 1]!) >= n;
          const after = k < run.length - 1 && level(run[k + 1]!) >= n;
          const kind =
            before && after
              ? "continue"
              : before
                ? "end"
                : after
                  ? "begin"
                  : k === run.length - 1 ||
                      (k > 0 && slots[s]!.at % (beat / 2) !== 0)
                    ? "backward hook"
                    : "forward hook";
          xml += `<beam number="${n}">${kind}</beam>`;
        }
        out[s] = xml;
      });
    }
    i = j + 1;
  }
  return out;
}

/** The voices a part is written in: one, a keyboard's two staves, or a kit's hands over its feet. */
function voicesOf(part: SongScore["parts"][number], beat: number): Voice[] {
  if (part.clef === "percussion") {
    const hits = part.hits ?? [];
    // A drum hit lasts to the next one of its voice or the end of its beat, so the rhythm reads in beats.
    const voice = (drums: DrumName[]): Sounding[] => {
      const own = hits
        .map((h) => ({
          start: h.start,
          drums: h.drums.filter((d) => drums.includes(d)),
          loud: [dynamics(h.loudness)],
        }))
        .filter((h) => h.drums.length);
      return own.map((h, i) => ({
        start: h.start,
        length:
          Math.min(
            own[i + 1]?.start ?? Infinity,
            (Math.floor(h.start / beat) + 1) * beat,
          ) - h.start,
        midis: [],
        drums: h.drums,
        loud: h.loud,
      }));
    };
    const hands = voice(["snare", "hat"]);
    const feet = voice(["kick"]);
    // Both, when the kit has both: the hands stem up, the kick stem down.
    if (!hands.length || !feet.length)
      return [{ voice: 1, events: hands.length ? hands : feet }];
    return [
      { voice: 1, stem: "up", events: hands },
      { voice: 2, stem: "down", events: feet },
    ];
  }
  const up = 12 * (part.octave ?? 0);
  const written = (notes: readonly ScoreNote[]) =>
    chordsOf(up ? notes.map((n) => ({ ...n, midi: n.midi + up })) : notes);
  // A staff's tune over what rings under it: two voices, the tune's stems up (MusicXML numbers a second
  // staff's voices from 5).
  const staff = (
    notes: readonly ScoreNote[],
    first: number,
    on?: 1 | 2,
  ): Voice[] => {
    const where = on ? { staff: on } : {};
    const under = notes.filter((n) => n.voice === 2);
    if (!under.length)
      return [{ voice: first, events: written(notes), ...where }];
    return [
      {
        voice: first,
        stem: "up",
        events: written(notes.filter((n) => n.voice !== 2)),
        ...where,
      },
      {
        voice: first + 1,
        stem: "down",
        events: written(under),
        quiet: true,
        ...where,
      },
    ];
  };
  if (part.staves === 2)
    return [
      ...staff(
        part.notes.filter((n) => n.staff !== 2),
        1,
        1,
      ),
      ...staff(
        part.notes.filter((n) => n.staff === 2),
        5,
        2,
      ),
    ];
  return staff(part.notes, 1);
}

/** The part's heading: its name, and what plays it, so a notation program opens it as that instrument. */
function scorePart(part: SongScore["parts"][number], index: number): string {
  const id = `P${index + 1}`;
  const drums = part.clef === "percussion";
  const instrument = part.instrument ? scoreInstrument(part.instrument) : null;
  // Channel 10 is the drums'.
  const channel = drums ? 10 : index + 1 >= 10 ? index + 2 : index + 1;
  const sound = drums ? "drum.group.set" : instrument?.sound;
  const head =
    instrument || drums
      ? `<score-instrument id="${id}-I1"><instrument-name>${esc(part.name)}</instrument-name>${sound ? `<instrument-sound>${sound}</instrument-sound>` : ""}</score-instrument>`
      : "";
  const midi =
    instrument || drums
      ? `<midi-instrument id="${id}-I1"><midi-channel>${Math.min(16, channel)}</midi-channel>${instrument ? `<midi-program>${instrument.program}</midi-program>` : ""}</midi-instrument>`
      : "";
  return `<score-part id="${id}"><part-name>${esc(part.name)}</part-name>${head}${midi}</score-part>`;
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
  const partList = score.parts.map(scorePart).join("");
  const parts = score.parts.map((part, index) => {
    const measures: string[] = [];
    const voices = voicesOf(part, beat);
    const next = voices.map(() => 0);
    for (let bar = score.pickup ? -1 : 0; bar < bars; bar++) {
      const from = bar < 0 ? -score.pickup : bar * perBar;
      const to = bar < 0 ? 0 : from + perBar;
      const symbols =
        index === 0
          ? score.chords.filter((c) => c.start >= from && c.start < to)
          : [];
      let body = "";
      if (measures.length === 0) {
        const clef =
          part.clef === "percussion"
            ? "<clef><sign>percussion</sign></clef>"
            : part.staves === 2
              ? '<clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef>'
              : `<clef><sign>${part.clef === "bass" ? "F" : "G"}</sign><line>${part.clef === "bass" ? 4 : 2}</line></clef>`;
        const transpose = part.octave
          ? `<transpose><diatonic>0</diatonic><chromatic>0</chromatic><octave-change>${-part.octave}</octave-change></transpose>`
          : "";
        body += `<attributes><divisions>${TICKS}</divisions>${part.clef === "percussion" ? "<key><fifths>0</fifths></key>" : `<key><fifths>${fifths}</fifths><mode>${mode}</mode></key>`}<time><beats>${score.meter.beats}</beats><beat-type>${score.meter.beatType}</beat-type></time>${part.staves === 2 ? "<staves>2</staves>" : ""}${clef}${transpose}</attributes>`;
        if (index === 0) {
          const unit = compound
            ? `<beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>${Math.round(tempo / 1.5)}</per-minute>`
            : `<beat-unit>quarter</beat-unit><per-minute>${tempo}</per-minute>`;
          body += `<direction placement="above"><direction-type><metronome>${unit}</metronome></direction-type><sound tempo="${tempo}"/></direction>`;
          if (score.swing)
            body += `<direction placement="above"><direction-type><words>Swing</words></direction-type><sound><swing><first>2</first><second>1</second><swing-type>eighth</swing-type></swing></sound></direction>`;
          else if (score.swing16)
            body += `<direction placement="above"><direction-type><words>Swung 16ths</words></direction-type><sound><swing><first>2</first><second>1</second><swing-type>16th</swing-type></swing></sound></direction>`;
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
      voices.forEach((v, k) => {
        const events = v.events;
        while (
          next[k]! < events.length &&
          events[next[k]!]!.start + events[next[k]!]!.length <= from
        )
          next[k]!++;
        const here: Sounding[] = [];
        for (let e = next[k]!; e < events.length && events[e]!.start < to; e++)
          here.push(events[e]!);
        // A quiet voice with nothing in this bar isn't written in it.
        if (v.quiet && !here.length) return;
        const where =
          (v.stem ? `<stem>${v.stem}</stem>` : "") +
          (v.staff ? `<staff>${v.staff}</staff>` : "");
        const slots: Slot[] = [];
        const emit = (a: number, b: number, note: Sounding | null) => {
          let pos = a;
          for (const p of pieces(at(a), b - a, score.meter)) {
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
            const head = `<voice>${v.voice}</voice><type>${p.type}</type>${dot}${ratio}`;
            const here = pos;
            const xml = (beams: string): string => {
              if (!note) {
                // A rest needs no stem.
                return `<note><rest/><duration>${p.length}</duration>${head}${v.staff ? `<staff>${v.staff}</staff>` : ""}${bracket ? `<notations>${bracket}</notations>` : ""}</note>`;
              }
              if (note.drums)
                return note.drums
                  .map((drum, d) => {
                    const [step, octave, shape] = DRUM_PLACES[drum];
                    return `<note${note.loud?.[0] ?? ""}>${d ? "<chord/>" : ""}<unpitched><display-step>${step}</display-step><display-octave>${octave}</display-octave></unpitched><duration>${p.length}</duration>${head}<stem>${v.stem ?? "up"}</stem>${shape ? `<notehead>${shape}</notehead>` : ""}${d ? "" : beams}${bracket && !d ? `<notations>${bracket}</notations>` : ""}</note>`;
                  })
                  .join("");
              return note.midis
                .map((midi, d) => {
                  const [began, ends] = note.spans?.[d] ?? [
                    note.start,
                    note.start + note.length,
                  ];
                  const tieStop = here > began;
                  const tieStart = here + p.length < ends;
                  const ties =
                    (tieStop ? '<tie type="stop"/>' : "") +
                    (tieStart ? '<tie type="start"/>' : "");
                  const tied =
                    (tieStop ? '<tied type="stop"/>' : "") +
                    (tieStart ? '<tied type="start"/>' : "");
                  const { step, alter, octave } = spell(midi, flats);
                  const marks = tied + (d ? "" : bracket);
                  return `<note${note.loud?.[d] ?? ""}>${d ? "<chord/>" : ""}<pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ""}<octave>${octave}</octave></pitch><duration>${p.length}</duration>${ties}${head}${where}${d ? "" : beams}${marks ? `<notations>${marks}</notations>` : ""}</note>`;
                })
                .join("");
            };
            slots.push({ at: at(pos), piece: p, rest: !note, xml });
            pos += p.length;
          }
        };
        const whole = (a: number, b: number) => {
          if (v.quiet) {
            // Time passes in the voice with no rest printed.
            slots.push({
              at: at(a),
              piece: { length: b - a, type: "whole", dots: 0, triplet: false },
              rest: true,
              xml: () =>
                `<forward><duration>${b - a}</duration><voice>${v.voice}</voice>${v.staff ? `<staff>${v.staff}</staff>` : ""}</forward>`,
            });
            return;
          }
          if (a === from && b === to && bar >= 0) {
            slots.push({
              at: 0,
              piece: { length: perBar, type: "whole", dots: 0, triplet: false },
              rest: true,
              xml: () =>
                `<note><rest measure="yes"/><duration>${perBar}</duration><voice>${v.voice}</voice>${v.staff ? `<staff>${v.staff}</staff>` : ""}</note>`,
            });
            return;
          }
          emit(a, b, null);
        };
        let pos = from;
        for (const n of here) {
          const a = Math.max(from, n.start);
          const b = Math.min(to, n.start + n.length);
          if (a > pos) whole(pos, a);
          if (b > Math.max(a, pos)) emit(Math.max(a, pos), b, n);
          pos = Math.max(pos, b);
        }
        if (pos < to) whole(pos, to);
        const beams = beam(slots, score.meter, beat);
        // Each voice after the first starts again from the bar line.
        if (k) body += `<backup><duration>${to - from}</duration></backup>`;
        body += slots.map((s, i) => s.xml(beams[i]!)).join("");
      });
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

/** What a part plays in a MIDI file: its instrument's program when it was named, else a bass or a piano. */
const midiInstrument = (part: SongScore["parts"][number]): string | number =>
  part.instrument
    ? scoreInstrument(part.instrument).program - 1
    : part.name === "Bass"
      ? "electric-bass"
      : "piano";

/** The score's lines as tracks for lab.notation.toMidi({ bpm, tracks }), beats from the first note's bar. */
export function toMidiTracks(score: SongScore) {
  const lead = score.pickup;
  return score.parts.map((part) => ({
    name: part.name,
    instrument: midiInstrument(part),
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
    instrument: midiInstrument(part),
    notes: part.hits
      ? part.hits.flatMap((h) =>
          h.drums.map((drum) => ({
            beat: quarter(
              played && h.time !== undefined ? tickAt!(h.time) : h.start,
            ),
            drum,
            ...(played && h.loudness !== undefined
              ? { velocity: h.loudness }
              : {}),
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
            ...(heard && (n.loudness ?? n.velocity) !== undefined
              ? {
                  velocity: Math.max(
                    0.05,
                    Math.min(1, (n.loudness ?? n.velocity)!),
                  ),
                }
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
