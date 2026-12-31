/**
 * Cuts a reading into the single things that are counted: a chord name, a bar line, a line of text, a grid. The only
 * file of the scoring that knows the format, so a new format needs a new version of this one and nothing in score.ts.
 */
import type {
  LessonBlock,
  LessonReading,
} from "../../../packages/protocol/src/ai/lesson-picture";

export type Group =
  | "words"
  | "chords"
  | "grid"
  | "tab"
  | "scale"
  | "crop"
  | "date";

export interface Unit {
  group: Group;
  /** Counted under this name: "heading", "chord name", "bar line", "grid"… */
  kind: string;
  /** Two units with the same key say the same. */
  key: string;
  /** The single parts of a diagram, to see how alike two are. */
  parts: string[];
  /** For people. */
  show: string;
  at: readonly number[] | null;
  /** The reader says it isn't sure, or a check of ours does. */
  marked: boolean;
  /** The right answer's own doubt: "must" be marked, "may" be, or "no" need. */
  doubt: "no" | "may" | "must";
}

/** One way of writing a chord: as written still counts, so H7 isn't B7, but the kind of flat sign doesn't. */
export const chordKey = (name: string) =>
  name
    .replace(/♭/g, "b")
    .replace(/♯/g, "#")
    .replace(/[∆△Δ]7?|M7|[Mm]a7|[Mm]aj7/g, "maj7")
    .replace(/ø7?/g, "m7b5")
    .replace(/[-−](?=\d|$)/g, "m")
    .replace(/min?(?=\d|$)/g, "m")
    .replace(/[()\s]/g, "");

/** Letters and numbers only, any [placeholder] the same: a comma or a capital more isn't a mistake. */
export const wordsKey = (text: string) =>
  text
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, " hiddenname ")
    .replace(/♭/g, "b")
    .replace(/♯/g, "#")
    .replace(/[^\p{L}\p{N}#%]+/gu, " ")
    .trim();

const tabParts = (notes: string) =>
  notes
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      word
        .split("+")
        .sort()
        .join("+")
        .replace(/b2(?!\d)/g, "b"),
    );
const chordParts = (bars: string[]) =>
  bars.flatMap((bar) => [...bar.split(/\s+/).filter(Boolean), "|"]);

type Plain = Pick<Unit, "group" | "kind" | "key" | "parts" | "show">;

function plain(block: LessonBlock): Plain[] {
  const line = (kind: string, text: string): Plain => ({
    group: "words",
    kind,
    key: wordsKey(text),
    parts: [],
    show: text,
  });
  switch (block.kind) {
    case "heading":
      return [line("heading", block.text)];
    case "text":
      return block.text.split("\n").map((text) => line("text", text));
    case "list":
      return block.items.map((text) => line("list", text));
    case "chords":
      return chordParts(block.bars).map((name) => ({
        group: "chords",
        kind: name === "|" ? "bar line" : "chord name",
        key: chordKey(name),
        parts: [],
        show: name,
      }));
    case "grid": {
      const parts = block.frets.map((fret) => String(fret ?? "x"));
      const name = chordKey(block.name ?? "");
      const show = `${block.name ?? "(no name)"}: ${parts.join(" ")}`;
      const key = [name, ...parts].join(" ");
      return [
        { group: "grid", kind: "grid", key, parts: [name, ...parts], show },
      ];
    }
    case "tab": {
      const parts = tabParts(block.notes);
      const tab: Plain = {
        group: "tab",
        kind: "tab",
        key: parts.join(" "),
        parts,
        show: block.notes,
      };
      // Some readers give a label as a line of its own. Either is fine.
      return block.label ? [line("label", block.label), tab] : [tab];
    }
    case "scale": {
      const parts = [...new Set(tabParts(block.notes))].sort();
      const name = wordsKey(block.name ?? "");
      return [
        {
          group: "scale",
          kind: "scale",
          key: [name, ...parts].join(" "),
          parts: [name, ...parts],
          show: `${block.name ?? "(no name)"}: ${block.notes}`,
        },
      ];
    }
    case "crop":
      return [
        {
          group: "crop",
          kind: "crop",
          key: "crop",
          parts: [],
          show: block.label ?? "cut-out",
        },
      ];
  }
}

function doubtOf(
  block: LessonBlock,
  index: number,
  unit: Plain,
): Unit["doubt"] {
  if (block.sure) return "no";
  const others = block.doubt?.others ?? [];
  if (!others.length) return "may";
  if (block.kind !== "chords") return unit.group === "words" ? "may" : "must";
  // Of a line of chords, only the ones the other readings disagree on.
  return others.some((other) => {
    const names = chordParts(other.split("|"));
    return chordKey(names[index] ?? "") !== unit.key;
  })
    ? "must"
    : "may";
}

/**
 * Everything a reading says. `marked` tells whether a block is shown with a mark; left out, only the reader's own
 * word counts.
 */
export function unitsOf(
  reading: LessonReading,
  marked: (block: LessonBlock, index: number) => boolean = (block) =>
    !block.sure || block.doubt !== null,
): Unit[] {
  const units = reading.blocks.flatMap((block, index) =>
    plain(block).map(
      (unit, i): Unit => ({
        ...unit,
        at: block.at,
        marked: marked(block, index),
        doubt: doubtOf(block, i, unit),
      }),
    ),
  );
  const loose = (group: Group, kind: string, text: string): Unit => ({
    group,
    kind,
    key: wordsKey(text),
    parts: [],
    show: text,
    at: null,
    marked: false,
    doubt: "no",
  });
  // A title that isn't also in the blocks was still read, or invented.
  const { title, lessonDate } = reading;
  const known = units.some(
    (u) => u.group === "words" && u.key === wordsKey(title ?? ""),
  );
  if (title && !known) units.unshift(loose("words", "heading", title));
  if (lessonDate) units.push(loose("date", "date", lessonDate));
  return units;
}

/** Every text in a reading, for finding what must not be in it. */
export function textsOf(reading: LessonReading) {
  const titles = [
    reading.title ?? "",
    ...reading.blocks.flatMap((b) => (b.kind === "heading" ? [b.text] : [])),
  ];
  const anywhere = [
    ...titles,
    ...reading.blocks.flatMap((block) => [
      ...plain(block).map((unit) => unit.show),
      block.doubt?.what ?? "",
      ...(block.doubt?.others ?? []),
    ]),
  ];
  return { title: titles, anywhere };
}
