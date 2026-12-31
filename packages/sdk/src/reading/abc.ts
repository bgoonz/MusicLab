import { LIMITS_EXCERPT } from "@practice-lab/protocol";
import {
  keyFromFifths,
  type Clef,
  type MelodyInput,
  type MelodyNote,
  type Meter,
} from "./passage";

/**
 * Read the melody of an ABC tune (https://abcnotation.com/wiki/abc:standard:v2.1): the first tune
 * in the text, its first voice, the top note of chords. Enough of the standard for folk-tune
 * collections and what notation programs export. Pure, so it's unit-tested.
 *
 * What's left out is listed in `dropped`, for the tool to tell the musician: repeats are played
 * once (a second ending replaces the first), chords keep their top note, grace notes, chord
 * symbols, decorations, lyrics and other voices (a bar's own second voice after "&" too) are skipped.
 */

const LETTER_SEMITONE: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const SHARP_ORDER = "FCGDAEB";
const MAJOR_FIFTHS: Record<string, number> = {
  C: 0,
  G: 1,
  D: 2,
  A: 3,
  E: 4,
  B: 5,
  "F#": 6,
  "C#": 7,
  // Tonics only minor keys and modes use: G#m is 8 - 3 = 5 sharps. (A major key on one wraps to its flat twin.)
  "G#": 8,
  "D#": 9,
  "A#": 10,
  F: -1,
  Bb: -2,
  Eb: -3,
  Ab: -4,
  Db: -5,
  Gb: -6,
  Cb: -7,
};
const MODE_SHIFT: Record<string, number> = {
  "": 0,
  maj: 0,
  ion: 0,
  m: -3,
  min: -3,
  aeo: -3,
  dor: -2,
  phr: -4,
  lyd: 1,
  mix: -1,
  loc: -5,
};

export interface AbcMelody extends MelodyInput {
  composer?: string;
  dropped: string[];
}

function parseFraction(text: string): number | null {
  const match = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(text);
  if (!match) return null;
  const value = Number(match[1]) / Number(match[2]);
  return value > 0 ? value : null;
}

function parseMeter(text: string): Meter | null {
  const t = text.trim();
  if (t === "C") return { beats: 4, unit: 4 };
  if (t === "C|") return { beats: 2, unit: 2 };
  const match = /^(\d+)(?:\+\d+)*\s*\/\s*(\d+)/.exec(t);
  if (!match) return null;
  const beats = t
    .split("/")[0]!
    .split("+")
    .reduce((sum, n) => sum + Number(n), 0);
  const unit = Number(match[2]);
  if (![1, 2, 4, 8, 16, 32].includes(unit) || beats < 1 || beats > 32)
    return null;
  return { beats, unit: unit as Meter["unit"] };
}

/** Key signature (fifths), a key name for display and the clef, from a K: field. */
export function parseAbcKey(text: string): {
  fifths: number;
  key: string | null;
  minor: boolean;
  clef: Clef;
  extra: Record<string, string>;
} {
  const t = text.trim();
  const clefMatch = /(?:clef\s*=\s*)?\b(treble|bass|alto|tenor)\b/i.exec(t);
  const clef = (clefMatch?.[1]?.toLowerCase() as Clef | undefined) ?? "treble";
  const extra: Record<string, string> = {};
  const head = t
    // Accidentals after the key ("K:D ^c", "K:D =c") are kept as extra signature marks. They go first, or
    // "D =c" would read as a setting called D.
    .replace(/(^|\s)((?:[\^_=][A-Ga-g])+)(?=\s|$)/g, (_, space, marks) => {
      for (const [sign, letter] of marks.match(/../g))
        extra[letter.toUpperCase()] = sign;
      return space;
    })
    .replace(/\b\w+\s*=\s*\S+/g, "")
    .replace(/\b(treble|bass|alto|tenor)\b/gi, "")
    .trim();
  if (!head || /^none$/i.test(head))
    return { fifths: 0, key: null, minor: false, clef, extra };
  if (/^(HP|Hp)$/.test(head))
    return { fifths: 2, key: "D", minor: false, clef, extra };
  const match = /^([A-G])([#b]?)\s*([A-Za-z]*)/.exec(head);
  if (!match) return { fifths: 0, key: "C", minor: false, clef, extra };
  const tonic = match[1]! + match[2]!;
  const modeWord = match[3]!.toLowerCase();
  const mode =
    modeWord.startsWith("m") &&
    !modeWord.startsWith("mix") &&
    !modeWord.startsWith("maj")
      ? "m"
      : modeWord.slice(0, 3);
  let fifths = (MAJOR_FIFTHS[tonic] ?? 0) + (MODE_SHIFT[mode] ?? 0);
  const minor = mode === "m";
  if (fifths > 7) fifths -= 12;
  if (fifths < -7) fifths += 12;
  return { fifths, key: keyFromFifths(fifths, minor), minor, clef, extra };
}

function signatureFor(fifths: number, extra: Record<string, string>) {
  const sig: Record<string, number> = {
    C: 0,
    D: 0,
    E: 0,
    F: 0,
    G: 0,
    A: 0,
    B: 0,
  };
  if (fifths > 0) for (const l of SHARP_ORDER.slice(0, fifths)) sig[l] = 1;
  if (fifths < 0)
    for (const l of [...SHARP_ORDER].reverse().slice(0, -fifths)) sig[l] = -1;
  for (const [letter, acc] of Object.entries(extra))
    sig[letter] = acc === "^" ? 1 : acc === "_" ? -1 : 0;
  return sig;
}

/** The first tune in some ABC text. Throws a readable error when there's no tune in it. */
export function parseAbc(source: string): AbcMelody {
  const text = source.replace(/\r\n?/g, "\n");
  const lines = text.split("\n");
  // The first tune: from its X: line (or the top) to the next X: line.
  let first = lines.findIndex((l) => /^X:/.test(l));
  if (first < 0) first = 0;
  let end = lines.findIndex((l, i) => i > first && /^X:/.test(l));
  if (end < 0) end = lines.length;
  const tune = lines.slice(first, end);

  let title = "";
  let composer: string | undefined;
  let meter: Meter = { beats: 4, unit: 4 };
  let meterSet = false;
  let unit: number | null = null;
  let tempo: number | null = null;
  let keyInfo = parseAbcKey("C");
  let inBody = false;
  const body: string[] = [];
  const dropped = new Set<string>();
  let voice: string | null = null;
  let firstVoice: string | null = null;
  const setVoice = (value: string) => {
    voice = value.trim().split(/\s+/)[0] ?? "";
    firstVoice ??= voice;
    if (voice !== firstVoice)
      dropped.add("other voices (only the first is read)");
  };

  for (const raw of tune) {
    const line = raw.replace(/(^|[^\\])%.*$/, "$1");
    const field = /^([A-Za-z]):(.*)$/.exec(line);
    if (field && !/^[|[]/.test(line)) {
      const [, name, value] = field as unknown as [string, string, string];
      if (name === "T" && !title) title = value.trim();
      else if (name === "C" && !composer && !inBody) composer = value.trim();
      else if (name === "M") {
        const m = parseMeter(value);
        if (m && !inBody) {
          meter = m;
          meterSet = true;
        } else if (
          m &&
          (voice === null || voice === firstVoice) &&
          (m.beats !== meter.beats || m.unit !== meter.unit)
        )
          dropped.add("meter changes (the first meter is kept)");
      } else if (name === "L") {
        // A new note length partway through applies from there on, like an inline [L:…], not to the notes before it.
        if (!inBody) unit = parseFraction(value) ?? unit;
        else if (voice === null || voice === firstVoice)
          body.push(`[L:${value.trim()}]`);
      } else if (name === "Q" && !inBody) {
        const q = /(?:(\d+)\s*\/\s*(\d+)\s*=\s*)?(\d+)/.exec(value);
        if (q)
          tempo = Number(q[3]) * (q[1] ? (4 * Number(q[1])) / Number(q[2]) : 1);
      } else if (name === "K" && !inBody) {
        keyInfo = parseAbcKey(value);
        inBody = true;
        // The header's V: lines only list the voices: none of them is being written yet.
        voice = null;
      } else if (name === "K" && inBody) {
        // From here on, like an inline [K:…].
        if (voice === null || voice === firstVoice)
          body.push(`[K:${value.trim()}]`);
      } else if (name === "V") {
        setVoice(value);
      } else if (name === "w" || name === "W") dropped.add("lyrics");
      continue;
    }
    if (!inBody) continue;
    // Inline voice switches ([V:2]) inside a line: what follows each belongs to that voice.
    line.split(/\[V:([^\]]*)\]/).forEach((piece, i) => {
      if (i % 2) setVoice(piece);
      else if (piece && (voice === null || voice === firstVoice))
        body.push(piece);
    });
  }
  if (!inBody)
    throw new Error(
      "This isn't an ABC tune: it needs a K: (key) line before the notes.",
    );
  if (unit === null)
    unit = !meterSet || meter.beats / meter.unit >= 0.75 ? 1 / 8 : 1 / 16;

  const quartersPer = () => unit! * 4;
  let sig = signatureFor(keyInfo.fifths, keyInfo.extra);
  let barAcc: Record<string, number> = {};
  const notes: MelodyNote[] = [];
  const barStarts: number[] = [];
  let time = 0;
  let tieNext = false;
  let tuplet: { left: number; factor: number } | null = null;
  let broken: number | null = null; // multiplier for the next note
  let skipping = false; // inside an ending after the first
  let lastNote: MelodyNote | null = null;
  // The last pitch read, as written: a note tied over a bar line keeps its accidental (bug hunt U).
  let lastPitch: { where: string; alter: number } | null = null;
  const all = body.join("\n");
  let i = 0;

  /** Played once: every ending is skipped but the last. */
  const anotherEnding = (n: number) => {
    // Not in a later section, which starts with a repeat sign or an ending 1 of its own.
    const section = all.slice(i).split(/[[|]1|\|:|::/, 1)[0]!;
    return new RegExp(`[[|]${n + 1}`).test(section);
  };

  const readLength = () => {
    const m = /^(\d*)(\/+)?(\d*)/.exec(all.slice(i))!;
    i += m[0].length;
    let num = m[1] ? Number(m[1]) : 1;
    let den = 1;
    if (m[2]) den = m[3] ? Number(m[3]) : 2 ** m[2].length;
    if (m[2] && m[2].length > 1 && m[3]) den = Number(m[3]);
    if (!num) num = 1;
    return num / den;
  };
  const bar = () => {
    barAcc = {};
    if (time > 1e-6 && barStarts.at(-1) !== time) barStarts.push(time);
  };
  const addNote = (midi: number | null, length: number) => {
    let quarters = length * quartersPer();
    if (broken !== null) {
      quarters *= broken;
      broken = null;
    }
    if (tuplet) {
      quarters *= tuplet.factor;
      tuplet.left -= 1;
      if (tuplet.left <= 0) tuplet = null;
    }
    // Broken rhythm: "a>b" lengthens a and shortens b.
    const after = /^\s*(>{1,3}|<{1,3})/.exec(all.slice(i));
    let nextFactor: number | null = null;
    if (after) {
      const n = after[1]!.length;
      const short = 1 / 2 ** n;
      const long = 2 - short;
      quarters *= after[1]![0] === ">" ? long : short;
      nextFactor = after[1]![0] === ">" ? short : long;
      i += after[0].length;
    }
    if (!skipping) {
      if (midi !== null && tieNext && lastNote && lastNote.midi === midi) {
        lastNote.length += quarters;
      } else if (midi !== null) {
        lastNote = { start: time, length: quarters, midi };
        notes.push(lastNote);
      } else lastNote = null;
      time += quarters;
    }
    tieNext = false;
    broken = nextFactor;
  };
  const pitchAt = (): number | null => {
    const m = /^(\^\^|\^|__|_|=)?([A-Ga-g])([',]*)/.exec(all.slice(i));
    if (!m) return null;
    i += m[0].length;
    const letter = m[2]!.toUpperCase();
    let octave = m[2] === letter ? 4 : 5;
    for (const c of m[3]!) octave += c === "'" ? 1 : -1;
    const where = `${letter}${octave}`;
    let alter: number;
    if (m[1]) {
      alter = { "^^": 2, "^": 1, "=": 0, _: -1, __: -2 }[m[1]]!;
      barAcc[where] = alter;
    } else if (tieNext && lastPitch?.where === where) alter = lastPitch.alter;
    else alter = barAcc[where] ?? sig[letter]!;
    lastPitch = { where, alter };
    return (octave + 1) * 12 + LETTER_SEMITONE[letter]! + alter;
  };

  while (i < all.length) {
    const c = all[i]!;
    const rest = all.slice(i);
    // Bar lines and repeats.
    const barMatch = /^(:*\|[\]|:]*\d*|\[\|[:]*|::|:+\|?\d*|\|\d)/.exec(rest);
    if (barMatch && (c === "|" || c === ":" || rest.startsWith("[|"))) {
      const token = barMatch[0];
      i += token.length;
      if (token.includes(":")) dropped.add("repeats (played once)");
      const ending = /(\d)$/.exec(token);
      if (ending) {
        dropped.add("repeats (played once)");
        skipping = anotherEnding(Number(ending[1]));
      } else if (/\|\]|\|\||:\||\|:|\[\|/.test(token)) skipping = false;
      bar();
      continue;
    }
    const endingBracket = /^\[(\d)/.exec(rest);
    if (endingBracket) {
      i += endingBracket[0].length;
      dropped.add("repeats (played once)");
      skipping = anotherEnding(Number(endingBracket[1]));
      continue;
    }
    if (c === "&") {
      // A second voice for this bar, written after the first one's notes: skipped, up to the bar line.
      i += /^&(?:"[^"]*"|\[[A-Za-z]:[^\]]*\]|\[(?!\|)|[^|:[])*/.exec(rest)![0]
        .length;
      dropped.add("other voices (only the first is read)");
      continue;
    }
    if (c === "[" && /^\[[A-Za-z]:/.test(rest)) {
      const close = all.indexOf("]", i);
      const inline = all.slice(i + 1, close < 0 ? all.length : close);
      if (inline.startsWith("L:"))
        unit = parseFraction(inline.slice(2)) ?? unit;
      if (inline.startsWith("K:")) {
        dropped.add(
          "key changes after the start (the first key signature is kept)",
        );
        // The notes are the new key's all the same. A K: may name only a clef.
        const value = inline.slice(2);
        if (/^\s*([A-G]|HP|Hp|none)/.test(value)) {
          const key = parseAbcKey(value);
          sig = signatureFor(key.fifths, key.extra);
        }
      }
      if (inline.startsWith("M:"))
        dropped.add("meter changes (the first meter is kept)");
      i = close < 0 ? all.length : close + 1;
      continue;
    }
    if (c === '"') {
      const close = all.indexOf('"', i + 1);
      i = close < 0 ? all.length : close + 1;
      dropped.add("chord symbols");
      continue;
    }
    if (c === "!" || c === "+") {
      const close = all.indexOf(c, i + 1);
      const nl = all.indexOf("\n", i + 1);
      i = close < 0 || (nl >= 0 && nl < close) ? i + 1 : close + 1;
      continue;
    }
    if (c === "{") {
      const close = all.indexOf("}", i);
      i = close < 0 ? all.length : close + 1;
      dropped.add("grace notes");
      continue;
    }
    if (c === "(" && /^\(\d/.test(rest)) {
      const t = /^\((\d)(?::(\d)?)?(?::(\d+))?/.exec(rest)!;
      i += t[0].length;
      const p = Number(t[1]);
      const compound = meter.beats % 3 === 0 && meter.beats > 3;
      const q = t[2]
        ? Number(t[2])
        : (({ 2: 3, 3: 2, 4: 3, 6: 2, 8: 3 } as Record<number, number>)[p] ??
          (compound ? 3 : 2));
      tuplet = { left: t[3] ? Number(t[3]) : p, factor: q / p };
      continue;
    }
    if (c === "[") {
      // A chord: keep its top note; the length is the first note's (or the one after "]").
      const close = all.indexOf("]", i);
      const inner = all.slice(i + 1, close < 0 ? all.length : close);
      let top: number | null = null;
      let length: number | null = null;
      let tied = false; // a tie written on the top note, inside the chord
      i += 1;
      while (i < (close < 0 ? all.length : close)) {
        const p = pitchAt();
        if (p === null) {
          i++;
          continue;
        }
        const l = readLength();
        if (length === null) length = l;
        const tie = all[i] === "-";
        if (tie) i++;
        if (top === null || p > top) {
          top = p;
          tied = tie;
        }
      }
      if (inner.trim()) dropped.add("chords (the top note is kept)");
      i = close < 0 ? all.length : close + 1;
      const outer = /^\d|^\//.test(all.slice(i)) ? readLength() : 1;
      if (top !== null) addNote(top, (length ?? 1) * outer);
      if (tied) tieNext = true;
      if (all[i] === "-") {
        tieNext = true;
        i++;
      }
      continue;
    }
    if (c === "z" || c === "x") {
      i++;
      addNote(null, readLength());
      continue;
    }
    if (c === "Z" || c === "X") {
      i++;
      const bars = /^\d+/.exec(all.slice(i));
      i += bars?.[0].length ?? 0;
      const count = bars ? Number(bars[0]) : 1;
      // "Z999999999" would otherwise count out a billion bars.
      if (count > LIMITS_EXCERPT.measures)
        throw new Error(
          `This ABC tune has a rest of ${count} bars; at most ${LIMITS_EXCERPT.measures} can be read.`,
        );
      for (let b = 0; b < count; b++) {
        if (!skipping) time += (meter.beats * 4) / meter.unit;
        if (b < count - 1) bar();
      }
      lastNote = null;
      continue;
    }
    if (/[\^_=A-Ga-g]/.test(c)) {
      const before = i;
      const midi = pitchAt();
      if (midi === null) {
        i = before + 1;
        continue;
      }
      const length = readLength();
      addNote(midi, length);
      if (all[i] === "-") {
        tieNext = true;
        i++;
      }
      continue;
    }
    if (c === "y" || c === "." || c === "~" || /[HLMOPSTuv]/.test(c)) {
      i++;
      continue;
    }
    i++;
  }
  if (!notes.length) throw new Error("This ABC tune has no notes in it.");
  const lastBar = barStarts.at(-1);
  return {
    title: title || "Untitled",
    composer,
    clef: keyInfo.clef,
    meter,
    key: keyInfo.key,
    tempo,
    notes,
    barStarts:
      lastBar !== undefined && lastBar >= time - 1e-6
        ? barStarts.slice(0, -1)
        : barStarts,
    length: time,
    dropped: [...dropped],
  };
}
