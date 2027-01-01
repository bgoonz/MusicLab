/**
 * Our own checks on what an AI read from a picture of lesson notes (docs/investigations/lesson-notes-from-a-picture.md,
 * Diagrams). A block with a problem is shown with its cut-out and a mark, even when the reader was sure. Pure, and not
 * used by any page yet.
 *
 * They catch what can't be right, not everything that is wrong: a tab with one fret misread still looks like a tab.
 */
import type {
  LessonBlock,
  LessonReading,
} from "../../../protocol/src/ai/lesson-picture";
import { Note, Scale } from "tonal";
import { grip } from "../chords/fretting";
import { plainSymbol } from "../chords/chord-symbol";
import { chordParts } from "../chords/voicings";
import { parseTab, tabTuning, type TabPosition } from "../ui/elements/notation/tab-model";
import { chordMeaning, chordWriting, type ChordWriting } from "./chord-writing";

export type ProblemCode =
  /** Not a chord name we can read. */
  | "chord-unknown"
  /** A chord name that can mean two things: German B, a small letter, Do7. */
  | "chord-unclear"
  /** More chords in one bar than anybody writes. */
  | "bar-crowded"
  /** A repeat sign with nothing before it. */
  | "repeat-first"
  /** Not as many strings as the instrument has. */
  | "strings"
  /** Nothing is played. */
  | "empty"
  /** No hand can hold it. */
  | "grip"
  /** Has no name, so its notes can't be checked against anything. */
  | "no-name"
  /** A note that isn't in the chord or scale named above it. */
  | "outside"
  /** The chord's third or seventh isn't there. */
  | "lacks"
  /** The lowest note isn't the bass the name asks for (C/E). */
  | "bass"
  /** A word of the tab that can't be read. <lab-tab> would leave it out without saying so. */
  | "word"
  /** Two frets at once on one string. */
  | "string-twice"
  /** A hammer-on that doesn't go up. */
  | "hammer"
  /** A pull-off that doesn't go down. */
  | "pull"
  /** Bars of different lengths. */
  | "bars"
  /** Not a scale name we can read. */
  | "scale-unknown";

export interface Problem {
  code: ProblemCode;
  /** The chord, note or word it is about, as written. */
  what: string;
}

export interface CheckOptions {
  /** Open strings, lowest first, or "guitar" / "bass", as <lab-tab> takes them. Default: guitar. */
  tuning?: string | readonly string[];
}

const MOST_CHORDS_IN_A_BAR = 4;
/** What stands in a bar without being a chord: a repeat, a beat, no chord. */
const NOT_A_CHORD = /^(%|\/|-|N\.?C\.?)$/i;

const wordsIn = (text: string) => text.split(/\s+/).filter(Boolean);
const chordsIn = (block: LessonBlock & { kind: "chords" }) =>
  block.bars.flatMap(wordsIn).filter((name) => !NOT_A_CHORD.test(name));
const pc = (n: number) => ((n % 12) + 12) % 12;
const noteName = (n: number) => Note.pitchClass(Note.fromMidi(60 + pc(n)));

/** The chord names on a page, to tell how it writes them. */
export const chordNames = (reading: LessonReading): string[] =>
  reading.blocks.flatMap((block) =>
    block.kind === "chords"
      ? chordsIn(block)
      : block.kind === "grid" && block.name
        ? [block.name]
        : [],
  );

function checkName(name: string, writing: ChordWriting): Problem[] {
  const meaning = chordMeaning(name, writing);
  return "problem" in meaning
    ? [{ code: `chord-${meaning.problem}`, what: name }]
    : [];
}

function checkChords(
  block: LessonBlock & { kind: "chords" },
  writing: ChordWriting,
): Problem[] {
  const problems = [...new Set(chordsIn(block))].flatMap((name) =>
    checkName(name, writing),
  );
  for (const bar of block.bars)
    if (
      wordsIn(bar).filter((n) => !NOT_A_CHORD.test(n)).length >
      MOST_CHORDS_IN_A_BAR
    )
      problems.push({ code: "bar-crowded", what: bar });
  if (block.bars[0] === "%") problems.push({ code: "repeat-first", what: "%" });
  return problems;
}

/** The third and seventh a chord has to sound, as pitch classes. `chordOf` can't tell: it wants every note. */
function needed(symbol: string): number[] {
  const { root, tones } = chordParts(symbol);
  const has = (step: number) => tones.includes(pc(root + step));
  const third = has(4) ? 4 : has(3) ? 3 : null;
  const seventh = has(11)
    ? 11
    : has(10)
      ? 10
      : has(3) && has(6) && has(9) && !has(7)
        ? 9
        : null;
  return [third, seventh].flatMap((s) => (s === null ? [] : [pc(root + s)]));
}

function checkGrid(
  block: LessonBlock & { kind: "grid" },
  writing: ChordWriting,
  tuning: number[],
): Problem[] {
  const { frets, name } = block;
  const shape = frets.map((fret) => fret ?? "x").join(" ");
  if (frets.length !== tuning.length) return [{ code: "strings", what: shape }];
  const notes = frets.flatMap((f, i) => (f === null ? [] : [tuning[i]! + f]));
  if (!notes.length) return [{ code: "empty", what: shape }];
  const problems: Problem[] = [];
  if (!grip(frets)) problems.push({ code: "grip", what: shape });
  if (name === null) return [...problems, { code: "no-name", what: shape }];
  const meaning = chordMeaning(name, writing);
  if ("problem" in meaning) return [...problems, ...checkName(name, writing)];

  const { root, bass, tones } = chordParts(meaning.symbol);
  const sounding = new Set(notes.map(pc));
  for (const note of sounding)
    if (!tones.includes(note) && note !== bass)
      problems.push({ code: "outside", what: noteName(note) });
  for (const note of needed(meaning.symbol))
    if (!sounding.has(note))
      problems.push({ code: "lacks", what: noteName(note) });
  if (bass !== root && pc(Math.min(...notes)) !== bass)
    problems.push({ code: "bass", what: name });
  return problems;
}

const PLACE = /^(\d+|x)@\d/;

interface Word {
  text: string;
  /** Empty for a rest or a bar line, null when it can't be read. */
  positions: TabPosition[] | null;
  beats: number;
}

/**
 * Tab read word by word, so that nothing `parseTab` skips goes unseen: a word has to give one thing, with as many
 * notes as are written in it. A bare pitch ("G3") is refused too, since the page shows a fret on a string.
 */
function readTab(
  notes: string,
  lengths: boolean,
  tuning: CheckOptions["tuning"],
) {
  return wordsIn(notes).map((text): Word => {
    const unread = { text, positions: null, beats: 0 };
    if (!lengths && text.includes(":")) return unread;
    const [token, ...more] = parseTab(text, { tuning });
    if (!token || more.length) return unread;
    if (token.kind === "bar") return { text, positions: [], beats: 0 };
    if (token.kind === "rest")
      return lengths ? { text, positions: [], beats: token.beats } : unread;
    const written = text.split(":")[0]!.split("+");
    return written.length === token.positions.length &&
      written.every((part) => PLACE.test(part))
      ? { text, positions: token.positions, beats: token.beats }
      : unread;
  });
}
/** "5@3+7@3": parseTab leaves the whole word out, so this is seen in the text. */
const twiceOnAString = (text: string) => {
  const strings = [...text.matchAll(/@(\d)/g)].map((m) => m[1]);
  return new Set(strings).size < strings.length;
};
const unreadWords = (words: Word[]): Problem[] =>
  words.flatMap(({ text, positions }) =>
    positions
      ? []
      : [{ code: twiceOnAString(text) ? "string-twice" : "word", what: text }],
  );

function checkTab(
  block: LessonBlock & { kind: "tab" },
  tuning: CheckOptions["tuning"],
  strings: number,
): Problem[] {
  const words = readTab(block.notes, block.rhythm, tuning);
  const problems = unreadWords(words);
  if (!words.some((w) => w.positions?.length !== 0))
    problems.push({ code: "empty", what: block.notes });

  words.forEach(({ text, positions }, i) => {
    if (!positions?.length) return;
    if (positions.length > 1 && !positions.some((p) => p.mute)) {
      const frets = Array.from({ length: strings }, (_, low) => {
        const at = positions.find((p) => p.string === strings - low);
        return at ? at.fret : null;
      });
      if (!grip(frets)) problems.push({ code: "grip", what: text });
    }
    for (const from of positions) {
      if (!from.hammer && !from.pull) continue;
      // The next note on the same string, across bar lines too.
      const to = words
        .slice(i + 1)
        .flatMap((w) => w.positions ?? [])
        .find((p) => p.string === from.string);
      if (from.hammer && !(to && to.fret > from.fret))
        problems.push({ code: "hammer", what: text });
      if (from.pull && !(to && to.fret < from.fret))
        problems.push({ code: "pull", what: text });
    }
  });

  if (block.rhythm) {
    // The first bar can be a pick-up and the last can be short; the ones between are as long as each other.
    const lengths = [0];
    for (const { text, beats } of words)
      if (text === "|") lengths.push(0);
      else lengths[lengths.length - 1]! += beats;
    const inner = lengths.slice(1, -1).filter((beats) => beats > 0);
    if (inner.some((beats) => Math.abs(beats - inner[0]!) > 0.01))
      problems.push({ code: "bars", what: inner.join(" ") });
  }
  return problems;
}

function checkScale(
  block: LessonBlock & { kind: "scale" },
  tuning: CheckOptions["tuning"],
): Problem[] {
  const words = readTab(block.notes, false, tuning);
  const problems = unreadWords(words);
  if (block.name === null)
    return [...problems, { code: "no-name", what: block.notes }];
  const [, tonic, type] =
    /^([A-G][#b]?)\s+(.+?)(?:\s+scale)?$/i.exec(plainSymbol(block.name)) ?? [];
  // A small letter isn't read as a capital: "a minor" is fine, but only because it says minor.
  const scale = Scale.get(
    `${(tonic ?? "").replace(/^./, (c) => c.toUpperCase())} ${(type ?? "").toLowerCase()}`,
  );
  if (scale.empty || !scale.tonic)
    return [...problems, { code: "scale-unknown", what: block.name }];
  const inside = new Set(scale.notes.map((note) => Note.chroma(note)));
  for (const { text, positions } of words)
    if (positions?.some((p) => !inside.has(pc(p.midi))))
      problems.push({ code: "outside", what: text });
  return problems;
}

/** What is wrong with each block of a page, in the page's order. An empty list: nothing found. */
export function checkReading(
  reading: LessonReading,
  options: CheckOptions = {},
): Problem[][] {
  const writing = chordWriting(chordNames(reading));
  const tuning = tabTuning(options.tuning);
  return reading.blocks.map((block) => {
    switch (block.kind) {
      case "chords":
        return checkChords(block, writing);
      case "grid":
        return checkGrid(block, writing, tuning);
      case "tab":
        return checkTab(block, options.tuning, tuning.length);
      case "scale":
        return checkScale(block, options.tuning);
      default:
        return [];
    }
  });
}

/** Has the musician to look at it: the reader has a doubt, or we found a problem. */
export const needsALook = (block: LessonBlock, problems: readonly Problem[]) =>
  !block.sure || block.doubt !== null || problems.length > 0;
