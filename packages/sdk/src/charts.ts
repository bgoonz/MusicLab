import { Chord } from "tonal";

/**
 * Chord charts as musicians write them: "| Dm7 | G7 | Cmaj7 | % |". Pure, so it's unit-tested;
 * lab.band({ chart }) plays one.
 *
 * - `|` separates bars (`||` too); `[A]` names a section at the start of a bar.
 * - Chords in a bar share it evenly ("| C G |" is two beats each in 4/4); `/` holds the previous
 *   chord for one more share ("| C / / G |" is C for three beats, G for one).
 * - `%` repeats the previous bar; `N.C.` (or `NC`) is a bar or share with no chord.
 * - `|:` … `:|` plays the bars between twice. `1.` and `2.` at the start of a bar mark first and
 *   second endings inside a repeat.
 */

export interface ChartChord {
  /** The chord symbol, or "" for no chord (N.C.). */
  symbol: string;
  /** Beat in the bar it starts on, and how many beats it lasts. */
  beat: number;
  beats: number;
}

export interface ChartBar {
  chords: ChartChord[];
  /** The section this bar starts, if it starts one ("A", "Bridge"). */
  section?: string;
}

export interface Chart {
  /** Bars in the order they're played: repeats and endings written out. */
  readonly bars: readonly ChartBar[];
  readonly beatsPerBar: number;
  /** The chord sounding at a bar (looping past the end) and beat, or "" for no chord. */
  chordAt(bar: number, beat?: number): string;
  /** Sections and the (played) bar each starts at. */
  readonly sections: readonly { name: string; bar: number }[];
}

const NO_CHORD = /^N\.?C\.?$/i;

function readBar(text: string, beatsPerBar: number, barNumber: number, previous: ChartBar | undefined): ChartBar {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 1 && tokens[0] === "%") {
    if (!previous) throw new RangeError(`chart: bar ${barNumber} repeats a bar (%) but there's none before it`);
    return { chords: previous.chords.map((c) => ({ ...c })) };
  }
  if (!tokens.length) throw new RangeError(`chart: bar ${barNumber} is empty (write N.C. for no chord, or % to repeat)`);
  const share = beatsPerBar / tokens.length;
  const chords: ChartChord[] = [];
  tokens.forEach((token, i) => {
    if (token === "/") {
      const last = chords.at(-1);
      if (!last) throw new RangeError(`chart: bar ${barNumber} starts with "/" (it holds the chord before it)`);
      last.beats += share;
      return;
    }
    const symbol = NO_CHORD.test(token) ? "" : token;
    if (symbol && Chord.get(symbol.split("/")[0]!).empty) throw new RangeError(`chart: bar ${barNumber}: "${token}" isn't a chord symbol`);
    chords.push({ symbol, beat: i * share, beats: share });
  });
  return { chords };
}

/** Read a chord chart. Throws a RangeError naming the bar for anything it can't read. */
export function parseChart(text: string, options: { beatsPerBar?: number } = {}): Chart {
  const beatsPerBar = options.beatsPerBar ?? 4;
  if (!Number.isInteger(beatsPerBar) || beatsPerBar < 1 || beatsPerBar > 16) throw new RangeError("chart: beatsPerBar must be 1 to 16");
  if (text.length > 10_000) throw new RangeError("chart: at most 10,000 characters");

  // Split into bars, keeping repeat marks as their own tokens.
  const pieces = text.replace(/\|\|/g, "|").replace(/\|:/g, "|\u0001|").replace(/:\|/g, "|\u0002|").split("|");
  type Written = { bar: ChartBar; ending?: 1 | 2; startRepeat?: boolean; endRepeat?: boolean };
  const written: Written[] = [];
  let pendingStart = false;
  let pendingSection: string | undefined;
  for (const raw of pieces) {
    let piece = raw.trim();
    if (piece === "\u0001") { pendingStart = true; continue; }
    if (piece === "\u0002") {
      const last = written.at(-1);
      if (!last) throw new RangeError("chart: a repeat end (:|) with no bars before it");
      last.endRepeat = true;
      continue;
    }
    const section = piece.match(/^\[([^\]]{1,30})\]\s*/);
    if (section) {
      pendingSection = section[1]!.trim();
      piece = piece.slice(section[0].length);
    }
    const ending = piece.match(/^([12])\.\s*/);
    if (ending) piece = piece.slice(ending[0].length);
    if (!piece) continue;
    const bar = readBar(piece, beatsPerBar, written.length + 1, written.at(-1)?.bar);
    if (pendingSection) bar.section = pendingSection;
    written.push({ bar, ...(ending ? { ending: Number(ending[1]) as 1 | 2 } : {}), ...(pendingStart ? { startRepeat: true } : {}) });
    pendingStart = false;
    pendingSection = undefined;
  }
  if (!written.length) throw new RangeError("chart: no bars (separate bars with |)");
  if (written.length > 512) throw new RangeError("chart: at most 512 bars");

  // Write out repeats: from the last |: (or the start) to :|, the second time with 2. instead of 1.
  const played: ChartBar[] = [];
  let from = 0;
  written.forEach((entry, i) => {
    if (entry.startRepeat) from = i;
    if (entry.ending !== 2) played.push(entry.bar);
    if (entry.endRepeat) {
      const again = written.slice(from, i + 1).filter((w) => w.ending !== 1);
      // Second endings follow the :| in the written chart.
      let j = i + 1;
      const second: ChartBar[] = [];
      while (written[j]?.ending === 2) second.push(written[j++]!.bar);
      played.push(...again.filter((w) => w.ending !== 2).map((w) => w.bar), ...second);
      from = j;
    }
  });
  // The second-ending bars were skipped above and played after the repeat.

  const bars = Object.freeze(played.map((bar) => Object.freeze({ ...bar, chords: bar.chords.map((c) => Object.freeze({ ...c })) })));
  const sections = Object.freeze(bars.flatMap((bar, i) => (bar.section ? [{ name: bar.section, bar: i }] : [])));
  return {
    bars,
    beatsPerBar,
    sections,
    chordAt(bar, beat = 0) {
      const chords = bars[((Math.floor(bar) % bars.length) + bars.length) % bars.length]!.chords;
      let current = chords[0]!;
      for (const chord of chords) if (chord.beat <= beat + 1e-9) current = chord;
      return current.symbol;
    },
  };
}
