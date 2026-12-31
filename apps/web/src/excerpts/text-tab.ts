import type { ExcerptFret, ExcerptMeter } from "@practice-lab/protocol";
import type { ParsedMeasure, ParsedScore } from "./musicxml";
import {
  asWritten,
  EPSILON,
  groupChords,
  round,
  type TimedPitch,
} from "./score-events";

/**
 * Plain text (ASCII) tab → timed notes: the tab people paste from Ultimate Guitar and forums.
 *
 *   e|-----0---|---------|
 *   B|---1---1-|-3h5p3---|
 *   G|-2-------|-------2-|
 *
 * Finding it: a system is 4 to 8 lines in a row that each start with a string name (`e|`, `E|`,
 * `D#|`, `e-`, `e:`) or with `|` / `-` (unlabeled), and hold mostly dashes and frets. Lyrics,
 * chord names, headers and comments between systems are skipped. Tuning comes from the labels
 * (each the nearest pitch of that name to the standard tuning for that many strings: 6 guitar,
 * 7 and 8 extended guitar, 4 and 5 bass, `A E C G` ukulele); without labels it's standard.
 * "Capo 2", "Tempo: 120" / "120 bpm" and a time signature such as "3/4" or "Time: 6/8" in the
 * text are read too.
 *
 * Timing: text tab has no rhythm, so notes are placed by column. Bars split on `|` (a system
 * with none is one bar); each is 4/4 unless the text names another meter. A note's start is its
 * column's place in the bar (the bar's leading dash or two of padding left out), rounded to the
 * nearest 16th, or to an eighth-note triplet when every note of the bar fits that grid clearly
 * better. A note lasts until the next note on any string, or the end of its bar. Notes in one
 * column form a chord (a single-digit fret one column right of another string's two-digit fret
 * counts as the same column).
 *
 * Techniques, written straight after the fret they start from: `h` hammer-on, `p` pull-off,
 * `/` `\` `s` slide, `b` bend (`7b9` up to fret 9's pitch, `7b` a whole step; `r` release is
 * ignored), `~` vibrato. `x` is a dead note, `<12>` or `[12]` a natural harmonic (its sounding
 * pitch), `(5)` a ghost note (kept as a normal note), and a `PM` / `P.M.` line above a system palm
 * mutes the notes under its dashes.
 */

export const TEXT_TAB_EXTENSION = /\.(txt|tab|text)$/i;

const PITCH_CLASS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
/** Standard open strings, lowest first, by number of strings. */
const STANDARD: Record<number, number[]> = {
  4: [28, 33, 38, 43],
  5: [23, 28, 33, 38, 43],
  6: [40, 45, 50, 55, 59, 64],
  7: [35, 40, 45, 50, 55, 59, 64],
  8: [30, 35, 40, 45, 50, 55, 59, 64],
};
/** Tunings known by their labels, top line first, that the number of strings alone would read as a bass or a guitar. */
const NAMED: Record<string, number[]> = {
  AECG: [67, 60, 64, 69], // ukulele: G4 C4 E4 A4, the G string on the bottom line
  EADG: [55, 62, 69, 76], // mandolin (and violin)
  DBGDG: [67, 50, 55, 59, 62], // banjo, its short G string on the bottom line
  CGDAEB: [23, 28, 33, 38, 43, 48], // six-string bass
};
/** Natural harmonic at a fret → semitones above the open string it sounds. */
const HARMONIC_PITCH: Record<number, number> = {
  12: 12,
  7: 19,
  19: 19,
  5: 24,
  24: 24,
  4: 28,
  9: 28,
  16: 28,
  3: 31,
};
const MAX_FRET = 24;

interface TabLine {
  label: string | null;
  /** The tab part of the line, from `offset` in the original line. */
  body: string;
  offset: number;
  /** Index of the line in the text. */
  line: number;
}

/** A line of tab, or null. */
export function tabLineOf(text: string, line = 0): TabLine | null {
  const normal = text.replace(/[–—]/g, "-");
  const match = /^(\s*)([A-Ga-g](?:#|b|♯|♭)?\d?)?(\s?[|:])?(.*)$/.exec(normal);
  if (!match) return null;
  const [, lead = "", label, separator, rest = ""] = match;
  if (label && !separator && !rest.startsWith("-")) return null; // "Em7", "Amaj"…: a chord or a word
  if (!label && !/^[|-]/.test(rest)) return null;
  // Keep a "|" separator in the body (the bars split on it); drop ":" and the space.
  const keepsBar = separator?.trim() === "|";
  let body = (keepsBar ? "|" : "") + rest;
  const offset =
    lead.length +
    (label?.length ?? 0) +
    (separator?.length ?? 0) -
    (keepsBar ? 1 : 0);
  // Stop at text after the tab ("  x2", "  (repeat)").
  // (Found with a one-space search and trimEnd: /\s+…$/ backtracks quadratically on a long run of spaces.)
  const after = body.search(/\s(?![-|\s])/);
  body = (after === -1 ? body : body.slice(0, after)).trimEnd();
  if (!/^[-|0-9hpbrsxX/\\~()<>[\]^.*:=vt+ ]*$/.test(body)) return null;
  const dashes = body.match(/-/g)?.length ?? 0;
  // Unlabeled lines must look more like tab: mostly dashes.
  if (
    label
      ? dashes < 2
      : dashes < 4 || dashes < body.replace(/\s/g, "").length * 0.3
  )
    return null;
  return { label: label ?? null, body, offset, line };
}

/** Open strings (MIDI, lowest first) for a system's labels, top line first. */
export function tuningOf(labels: (string | null)[]): number[] {
  const count = labels.length;
  const named = labels.every((l) => l?.length === 1)
    ? NAMED[labels.join("").toUpperCase()]
    : undefined;
  if (named) return [...named];
  const standard = STANDARD[count] ?? STANDARD[6]!.slice(-count);
  /** The string above the one being read. */
  let above = Infinity;
  const read = (label: string | null, i: number) => {
    const fallback = standard[count - 1 - i] ?? 40;
    if (!label) return fallback;
    const letter = PITCH_CLASS[label[0]!.toUpperCase()]!;
    const accidental = /[#♯]/.test(label)
      ? 1
      : /[b♭]/.test(label.slice(1))
        ? -1
        : 0;
    const octave = /\d/.exec(label)?.[0];
    const pc = (letter + accidental + 12) % 12;
    if (octave !== undefined)
      return (Number(octave) + 1) * 12 + letter + accidental;
    // The pitch of that name nearest the standard string (ties go down), and never above the string over it
    // (drop A's low A is under the E). A guitar's top string isn't tuned far up: A there is a baritone's.
    const below = fallback - ((fallback - pc + 120) % 12);
    const up = below + 12 - fallback;
    const most = count >= 6 && i === 0 ? 3 : 5;
    return up <= most && below + 12 <= above ? below + 12 : below;
  };
  return labels.map((label, i) => (above = read(label, i))).reverse();
}

interface RawNote {
  /** Column in the original line. */
  col: number;
  string: number;
  fret: number;
  twoDigit: boolean;
  flags: Omit<ExcerptFret, "string" | "fret">;
}

/** The notes on one line of tab, with their columns. */
function notesOnLine(
  line: TabLine,
  string: number,
  left?: Map<string, number>,
): RawNote[] {
  const leaveOut = (what: string) => left?.set(what, (left.get(what) ?? 0) + 1);
  const notes: RawNote[] = [];
  const { body } = line;
  let last: RawNote | null = null;
  /** Index just after the last note's own characters (so a technique must touch it). */
  let lastEnd = -1;
  for (let i = 0; i < body.length; ) {
    const ch = body[i]!;
    const touching = last !== null && i === lastEnd;
    if (
      /\d/.test(ch) ||
      ((ch === "<" || ch === "[" || ch === "(") && /\d/.test(body[i + 1] ?? ""))
    ) {
      const open = /\d/.test(ch) ? "" : ch;
      const start = open ? i + 1 : i;
      let end = start + 1;
      if (
        /\d/.test(body[end] ?? "") &&
        Number(body.slice(start, end + 1)) <= MAX_FRET
      )
        end++;
      const fret = Number(body.slice(start, end));
      const close = { "<": ">", "[": "]", "(": ")" }[open];
      const closed = close !== undefined && body[end] === close;
      const note: RawNote = {
        col: line.offset + i,
        string,
        fret,
        twoDigit: !open && end - start === 2,
        flags: {},
      };
      if (closed && open !== "(") note.flags.harmonic = true;
      notes.push(note);
      last = note;
      i = end + (closed ? 1 : 0);
      lastEnd = i;
      continue;
    }
    if (ch === "x" || ch === "X") {
      const note: RawNote = {
        col: line.offset + i,
        string,
        fret: 0,
        twoDigit: false,
        flags: { mute: true },
      };
      notes.push(note);
      last = note;
      lastEnd = ++i;
      continue;
    }
    // Tapping is written before the fret (t12) or after it (5t12); either way it plays as a plain note.
    if (ch === "t") {
      leaveOut("tapped note");
      i++;
      if (touching) lastEnd = i;
      continue;
    }
    if (touching && last) {
      if (ch === "h") {
        last.flags.hammer = true;
        lastEnd = ++i;
        continue;
      }
      if (ch === "p") {
        last.flags.pull = true;
        lastEnd = ++i;
        continue;
      }
      if (ch === "/" || ch === "\\" || ch === "s") {
        last.flags.slide = true;
        lastEnd = ++i;
        continue;
      }
      if (ch === "~" || ch === "v") {
        last.flags.vibrato = true;
        i++;
        while (body[i] === "~") i++;
        lastEnd = i;
        continue;
      }
      if (ch === "b") {
        // 7b9, 7b(9) or 7b: the bend's target fret is not a note of its own.
        const target = /^b\(?(\d{1,2})\)?/.exec(body.slice(i));
        const amount = target ? Number(target[1]) - last.fret : 2;
        if (amount > 0) last.flags.bend = Math.min(5, Math.max(0.25, amount));
        i += target ? target[0].length : 1;
        // A release (r7) back down isn't a new note either.
        const release = /^r\(?\d{0,2}\)?/.exec(body.slice(i));
        if (release) {
          i += release[0].length;
          leaveOut("bend release");
        }
        lastEnd = i;
        continue;
      }
    }
    i++;
  }
  return notes;
}

/** Palm-muted column ranges from a "PM----|" line above a system. */
function palmMuteRanges(text: string | undefined): [number, number][] {
  if (
    !text ||
    !/P\.?M\.?/.test(text) ||
    /[a-oq-zA-LN-OQ-Z]/.test(text.replace(/P\.?M\.?/g, ""))
  )
    return [];
  const ranges: [number, number][] = [];
  const pattern = /P\.?M\.?[-_.|=~ ]*?(?=\s{2,}|P\.?M|$)/g;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    ranges.push([
      match.index,
      match.index + Math.max(match[0].trimEnd().length, 2) - 1,
    ]);
    if (match[0].length === 0) pattern.lastIndex++;
  }
  return ranges;
}

const METER_LINE =
  /^(\d{1,2})\/(1|2|4|8|16)$|time(?:\s*signature)?\s*[:=]?\s*(\d{1,2})\/(1|2|4|8|16)\b|\b(\d{1,2})\/(1|2|4|8|16)\s+time\b/i;

function meterIn(line: string): ExcerptMeter | null {
  const match = METER_LINE.exec(line.trim());
  if (!match) return null;
  const beats = Number(match[1] ?? match[3] ?? match[5]);
  const unit = Number(match[2] ?? match[4] ?? match[6]) as ExcerptMeter["unit"];
  return beats >= 1 && beats <= 32 ? { beats, unit } : null;
}

const CHORD_TOKEN =
  /^\(?[A-G](?:#|b)?(?:m|maj|min|dim|aug|sus|add|M)?\d*(?:sus\d*|add\d+|b\d+|#\d+)*(?:\/[A-G](?:#|b)?)?\)?$/;
const HEADER_LINE =
  /^(tuning|capo|tempo|bpm|key|time|chords?|tabbed|tab by|artist|album|difficulty|strumming|intro|verse|chorus|bridge|outro|solo|riff)\b/i;

/** A title-like line: words, not a chord line, a header, a section label or a comment. */
function titleOf(lines: string[]): string | null {
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.length > 80 || !/[A-Za-z]{2}/.test(line)) continue;
    if (/^[[{(#/*=-]/.test(line) || HEADER_LINE.test(line)) continue;
    if (line.split(/\s+/).every((token) => CHORD_TOKEN.test(token))) continue;
    return line.replace(/\s+/g, " ").slice(0, 120);
  }
  return null;
}

/** Quantize a bar's note positions (fractions of the bar) to 16ths, or to triplet eighths when that fits clearly better. */
function quantize(fractions: number[], quarters: number): number[] {
  const snap = (grid: number) =>
    fractions.map((f) =>
      Math.min(
        quarters - grid,
        Math.max(0, Math.round((f * quarters) / grid) * grid),
      ),
    );
  const error = (grid: number) =>
    fractions.reduce(
      (sum, f) =>
        sum + Math.abs(f * quarters - Math.round((f * quarters) / grid) * grid),
      0,
    );
  const grid =
    fractions.length > 1 && error(1 / 3) < error(0.25) / 2 ? 1 / 3 : 0.25;
  const times = snap(grid);
  // Keep distinct columns distinct and in order where the grid allows.
  for (let i = 1; i < times.length; i++) {
    if (times[i]! <= times[i - 1]! + EPSILON)
      times[i] = Math.min(quarters - grid, times[i - 1]! + grid);
  }
  return times.map(round);
}

/**
 * Parse pasted or imported text tab. Throws a plain-language Error when there's no tab in it.
 * `fallbackTitle` names it when the text has no title line ("Pasted tab" by default).
 */
export function parseTextTab(
  source: string,
  fallbackTitle = "Pasted tab",
): ParsedScore {
  const lines = source
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, "    ")
    .split("\n");
  const found = lines.map((text, i) => tabLineOf(text, i));
  /** What the passage leaves out (see ParsedPart.skipped). */
  const left = new Map<string, number>();
  let repeats = false;

  // Runs of tab lines → systems of 4–8 strings.
  const systems: TabLine[][] = [];
  for (let i = 0; i < found.length; ) {
    if (!found[i]) {
      i++;
      continue;
    }
    const run: TabLine[] = [];
    while (i < found.length && found[i]) run.push(found[i++]!);
    // A dashed rule above or below labeled strings isn't a string.
    if (run.some((line) => line.label)) {
      while (run.length && !run[0]!.label) run.shift();
      while (run.length && !run.at(-1)!.label) run.pop();
    }
    if (run.length >= 4 && run.length <= 8) {
      systems.push(run);
      continue;
    }
    if (run.length > 8) {
      // Systems written with no blank line between. When every line is labelled and the labels repeat
      // whole, split by that repeat: "E B G D A E" twice mustn't be cut at the low E.
      const size = [4, 5, 6, 7, 8].find(
        (n) =>
          run.length % n === 0 &&
          run.every(
            (line, j) => line.label && line.label === run[j % n]!.label,
          ),
      );
      if (size) {
        for (let j = 0; j < run.length; j += size)
          systems.push(run.slice(j, j + size));
        continue;
      }
      // Otherwise split where the top label comes round again.
      const top = run[0]!.label;
      let chunk: TabLine[] = [];
      for (const line of run) {
        if (
          chunk.length >= 4 &&
          ((top && line.label === top) || chunk.length === 8)
        ) {
          if (chunk.length <= 8) systems.push(chunk);
          chunk = [];
        }
        chunk.push(line);
      }
      if (chunk.length >= 4 && chunk.length <= 8) systems.push(chunk);
    }
  }
  if (!systems.length) {
    throw new Error(
      "No tab found. Paste lines like e|---0---| (one per string, 4 to 8 strings, each starting with the string's name or |).",
    );
  }

  const strings = systems[0]!.length;
  const tuning = tuningOf(systems[0]!.map((line) => line.label));
  const firstLine = systems[0]![0]!.line;
  const before = lines.slice(0, firstLine);
  // On one line: "No capo" above "120 bpm" isn't capo 12.
  const capoMatch =
    /\bcapo[ \t]*(?:(?:on|at|the|fret|is|:|=|-)[ \t]*)*(\d{1,2})/i.exec(source);
  const capo = capoMatch ? Math.min(24, Number(capoMatch[1])) : 0;
  const tempoMatch =
    /(?:\b(?:tempo|bpm|q)|♩)\s*[:=]?\s*(\d{2,3})\b|\b(\d{2,3})\s*bpm\b/i.exec(
      before.join("\n"),
    );
  const bpm = tempoMatch ? Number(tempoMatch[1] ?? tempoMatch[2]) : null;

  const measures: ParsedMeasure[] = [];
  const pitches: TimedPitch[] = [];
  let meter: ExcerptMeter = { beats: 4, unit: 4 };
  let position = 0;
  let previousEnd = 0;
  const clef = strings <= 5 && tuning[0]! < 48 ? "bass" : "treble";

  for (const system of systems) {
    // A time signature written since the last system applies from here on.
    for (let i = previousEnd; i < system[0]!.line; i++)
      meter = meterIn(lines[i]!) ?? meter;
    previousEnd = system.at(-1)!.line + 1;
    if (system.length !== strings) continue; // a passage for another instrument
    const quarters = (meter.beats * 4) / meter.unit;
    const pmAbove = palmMuteRanges(lines[system[0]!.line - 1]);

    // Each line's bars: [from, to) columns in the original line.
    const barsPerLine = system.map((line) => {
      const bars: [number, number][] = [];
      let from = line.offset;
      for (let i = 0; i <= line.body.length; i++) {
        if (i === line.body.length || line.body[i] === "|") {
          let to = line.offset + i;
          const text = line.body.slice(from - line.offset, i);
          // Repeat signs (|: and :|) aren't part of the bar's time.
          if (text.includes("-"))
            bars.push([
              from + (text.startsWith(":") ? 1 : 0),
              to - (text.endsWith(":") ? 1 : 0),
            ]);
          from = ++to;
        }
      }
      return bars;
    });
    const barCount = Math.max(...barsPerLine.map((bars) => bars.length));
    const notesPerLine = system.map((line, i) =>
      notesOnLine(line, i + 1, left),
    );
    // Repeat signs (|: :|) or "x2" / "repeat" after a line: the passage plays each bar once.
    if (
      system.some(
        (line) =>
          /\|:|:\|/.test(line.body) ||
          /\s(?:x|×)\s?\d+\b|\brepeat/i.test(
            lines[line.line]?.slice(line.offset + line.body.length) ?? "",
          ),
      )
    )
      repeats = true;

    for (let bar = 0; bar < barCount; bar++) {
      const inBar = notesPerLine.flatMap((notes, line) => {
        const span = barsPerLine[line]![bar];
        return span
          ? notes
              .filter((n) => n.col >= span[0] && n.col < span[1])
              .map((n) => ({ ...n, col: n.col - span[0] }))
          : [];
      });
      const width = Math.max(
        1,
        ...barsPerLine.map((bars) =>
          bars[bar] ? bars[bar]![1] - bars[bar]![0] : 0,
        ),
      );
      // One column for a single-digit fret written one right of another string's two-digit fret.
      for (const note of inBar) {
        if (
          inBar.some(
            (other) =>
              other.twoDigit &&
              other.string !== note.string &&
              other.col === note.col - 1,
          ) &&
          !inBar.some((other) => other.col === note.col && other.twoDigit)
        )
          note.col -= 1;
      }
      const columns = [...new Set(inBar.map((n) => n.col))].sort(
        (a, b) => a - b,
      );
      const pad = Math.min(2, columns[0] ?? 0);
      const times = quantize(
        columns.map((col) => (col - pad) / Math.max(1, width - pad)),
        quarters,
      );
      const timeOf = new Map(columns.map((col, i) => [col, times[i]!]));
      const index = measures.length;
      measures.push({
        number: String(index + 1),
        start: round(position),
        length: quarters,
        meter: { ...meter },
        key: null,
        clef,
      });
      const distinct = [...new Set(times)];
      for (const note of inBar) {
        const time = timeOf.get(note.col)!;
        const next = distinct.find((t) => t > time + EPSILON) ?? quarters;
        const fret: ExcerptFret = {
          string: note.string,
          fret: note.fret,
          ...note.flags,
        };
        const rawCol =
          note.col + (barsPerLine[note.string - 1]![bar]?.[0] ?? 0);
        if (pmAbove.some(([from, to]) => rawCol >= from && rawCol <= to))
          fret.palmMute = true;
        const open = tuning[strings - note.string]! + capo;
        const sounding = note.flags.harmonic
          ? (HARMONIC_PITCH[note.fret] ?? note.fret)
          : note.fret;
        pitches.push({
          start: round(position + time),
          length: round(next - time),
          measure: index,
          midi: Math.min(127, open + sounding),
          fret,
          finger: null,
        });
      }
      position += quarters;
    }
  }
  if (!pitches.length) throw new Error("This tab has no notes in it.");
  const { notes, transpose } = asWritten(groupChords(pitches), tuning);
  const skipped = [
    ...(repeats ? ["repeats (bars play once, in order)"] : []),
    ...[...left].map(([what, count]) =>
      count === 1 ? `1 ${what}` : `${count} ${what}s`,
    ),
  ];

  return {
    title: titleOf(before) ?? fallbackTitle,
    parts: [
      {
        id: "tab",
        name: "Text tab",
        measures,
        notes,
        ...(transpose ? { transpose } : {}),
        tempoMarks:
          bpm !== null && bpm >= 10 && bpm <= 500 ? [{ start: 0, bpm }] : [],
        tuning,
        ...(capo > 0 ? { capo } : {}),
        ...(skipped.length ? { skipped } : {}),
      },
    ],
  };
}
