import { Chord } from "tonal";
import { plainSymbol, splitSlash } from "./chord-symbol";
import { readStyle, type SectionStyle } from "../music/patterns";
import type { Meter, TempoMark } from "../timing/position";

/**
 * Chord charts as musicians write them: "| Dm7 | G7 | Cmaj7 | % |". Pure, so it's unit-tested;
 * lab.band({ chart }) plays one.
 *
 * - Chords may have ♯ ♭ − Δ7 ø7 signs ("B♭", "Aø7"); the chart keeps them in plain letters ("Bb", "Am7b5").
 * - `|` separates bars (`||` too); `[A]` names a section at the start of a bar.
 * - Chords in a bar share it evenly ("| C G |" is two beats each in 4/4); `/` holds the previous
 *   chord for one more share ("| C / / G |" is C for three beats, G for one).
 * - `%` repeats the previous bar; `N.C.` (or `NC`) is a bar or share with no chord.
 * - `|:` … `:|` plays the bars between twice. `1.` and `2.` at the start of a bar mark first and
 *   second endings inside a repeat.
 * - `[B: medium swing]` gives a section a style (lab.patterns.styles), or changes:
 *   `[A: bossa, comping=pulse]`, `[Solo: groove=funk, bass=walking]`. Every [B] in the chart plays it.
 * - A time signature at the start of a bar (`| 3/4 C | G |`) changes the meter from that bar on.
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
  /** The style the section starting here asks for ("[B: medium swing]"). */
  style?: SectionStyle;
  /** The time signature, on bars where it changes ("| 3/4 C |"). */
  meter?: Meter;
}

export interface Chart {
  /** Bars in the order they're played: repeats and endings written out. */
  readonly bars: readonly ChartBar[];
  readonly beatsPerBar: number;
  /** The chord sounding at a bar (looping past the end) and beat, or "" for no chord. */
  chordAt(bar: number, beat?: number): string;
  /** Sections and the (played) bar each starts at, with any style they name. */
  readonly sections: readonly {
    name: string;
    bar: number;
    style?: SectionStyle;
  }[];
  /** The style written for the section a (played) bar is in ("[B: bossa]" names it for every [B]); null if none. */
  styleAt(bar: number): SectionStyle | null;
  /** The time signature at a (played) bar. */
  meterAt(bar: number): Meter;
  /**
   * The chart's time-signature changes as tempo-map marks (empty when it never changes):
   * lab.clock.setTempoMap([...chart.meterMap, { bar: 0, bpm: 120 }]) so the clock follows them.
   */
  readonly meterMap: readonly TempoMark[];
}

const SIGNATURE = /^(\d{1,2})\/(1|2|4|8|16)(?:\s+|$)/;

const NO_CHORD = /^N\.?C\.?$/i;

function readBar(
  text: string,
  beatsPerBar: number,
  barNumber: number,
  previous: ChartBar | undefined,
): ChartBar {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 1 && tokens[0] === "%") {
    if (!previous)
      throw new RangeError(
        `chart: bar ${barNumber} repeats a bar (%) but there's none before it`,
      );
    // After a time signature the repeated chords share the new bar as they shared the old one.
    const length = previous.chords.reduce((sum, c) => sum + c.beats, 0);
    const scale = beatsPerBar / length;
    return {
      chords: previous.chords.map((c) => ({
        ...c,
        beat: c.beat * scale,
        beats: c.beats * scale,
      })),
    };
  }
  if (!tokens.length)
    throw new RangeError(
      `chart: bar ${barNumber} is empty (write N.C. for no chord, or % to repeat)`,
    );
  const share = beatsPerBar / tokens.length;
  const chords: ChartChord[] = [];
  tokens.forEach((token, i) => {
    if (token === "/") {
      const last = chords.at(-1);
      if (!last)
        throw new RangeError(
          `chart: bar ${barNumber} starts with "/" (it holds the chord before it)`,
        );
      last.beats += share;
      return;
    }
    const symbol = NO_CHORD.test(token) ? "" : plainSymbol(token);
    if (symbol && Chord.get(splitSlash(symbol)[0]).empty)
      throw new RangeError(
        `chart: bar ${barNumber}: "${token}" isn't a chord symbol`,
      );
    chords.push({ symbol, beat: i * share, beats: share });
  });
  return { chords };
}

/** Read a chord chart. Throws a RangeError naming the bar for anything it can't read. */
export function parseChart(
  text: string,
  options: { beatsPerBar?: number } = {},
): Chart {
  const beatsPerBar = options.beatsPerBar ?? 4;
  let meter: Meter = { beats: beatsPerBar, unit: 4 };
  let meterChanged = false;
  if (!Number.isInteger(beatsPerBar) || beatsPerBar < 1 || beatsPerBar > 16)
    throw new RangeError("chart: beatsPerBar must be 1 to 16");
  if (text.length > 10_000)
    throw new RangeError("chart: at most 10,000 characters");

  // Split into bars, keeping repeat marks as their own tokens.
  const pieces = text
    .replace(/\|\|/g, "|")
    .replace(/\|:/g, "|\u0001|")
    .replace(/:\|/g, "|\u0002|")
    .split("|");
  type Written = {
    bar: ChartBar;
    ending?: 1 | 2;
    startRepeat?: boolean;
    endRepeat?: boolean;
  };
  const written: Written[] = [];
  let pendingStart = false;
  let pendingSection: string | undefined;
  let pendingStyle: SectionStyle | undefined;
  for (const raw of pieces) {
    let piece = raw.trim();
    if (piece === "\u0001") {
      pendingStart = true;
      continue;
    }
    if (piece === "\u0002") {
      const last = written.at(-1);
      if (!last)
        throw new RangeError("chart: a repeat end (:|) with no bars before it");
      last.endRepeat = true;
      continue;
    }
    const section = piece.match(/^\[([^\]]{1,120})\]\s*/);
    if (section) {
      const [name, style] = section[1]!.split(/:(.*)/s);
      pendingSection = name!.trim();
      if (!pendingSection || pendingSection.length > 30)
        throw new RangeError(
          `chart: bar ${written.length + 1}: a section name is 1 to 30 characters`,
        );
      if (style?.trim()) {
        try {
          pendingStyle = readStyle(style);
        } catch (error) {
          throw new RangeError(
            `chart: section [${pendingSection}]: ${(error as Error).message}`,
          );
        }
      }
      piece = piece.slice(section[0].length);
    }
    const ending = piece.match(/^([12])\.\s*/);
    if (ending) piece = piece.slice(ending[0].length);
    const signature = piece.match(SIGNATURE);
    if (signature) {
      const beats = Number(signature[1]);
      if (beats < 1 || beats > 16)
        throw new RangeError(
          `chart: bar ${written.length + 1}: a time signature needs 1 to 16 beats`,
        );
      meter = { beats, unit: Number(signature[2]) };
      meterChanged = true;
      piece = piece.slice(signature[0].length);
    }
    if (!piece) continue;
    const bar = readBar(
      piece,
      meter.beats,
      written.length + 1,
      written.at(-1)?.bar,
    );
    if (meterChanged) bar.meter = { ...meter };
    meterChanged = false;
    if (pendingSection) bar.section = pendingSection;
    if (pendingStyle) bar.style = pendingStyle;
    pendingStyle = undefined;
    written.push({
      bar,
      ...(ending ? { ending: Number(ending[1]) as 1 | 2 } : {}),
      ...(pendingStart ? { startRepeat: true } : {}),
    });
    pendingStart = false;
    pendingSection = undefined;
  }
  if (!written.length)
    throw new RangeError("chart: no bars (separate bars with |)");
  if (written.length > 512) throw new RangeError("chart: at most 512 bars");

  // A "2." with no :| before it is second to nothing: its bar is played where it's written, not left out.
  const strays = new Set<Written>();
  written.forEach((entry, i) => {
    const before = written[i - 1];
    if (entry.ending !== 2 || before?.endRepeat || before?.ending === 2) return;
    delete entry.ending;
    strays.add(entry);
  });

  // A first ending runs from its "1." to the :|, however many bars it has.
  let inFirst = false;
  for (const entry of written) {
    if (entry.startRepeat || entry.ending === 2 || strays.has(entry))
      inFirst = false;
    if (entry.ending === 1) inFirst = true;
    else if (inFirst) entry.ending = 1;
    if (entry.endRepeat) inFirst = false;
  }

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
      played.push(
        ...again.filter((w) => w.ending !== 2).map((w) => w.bar),
        ...second,
      );
      from = j;
    }
  });
  // The second-ending bars were skipped above and played after the repeat.

  // Meters in played order: each bar keeps the meter it was written in, even after a repeat.
  const meters: Meter[] = [];
  let current: Meter = { beats: beatsPerBar, unit: 4 };
  const writtenMeters = new Map<ChartBar, Meter>();
  for (const entry of written) {
    if (entry.bar.meter) current = entry.bar.meter;
    writtenMeters.set(entry.bar, current);
  }
  const meterMap: TempoMark[] = [];
  played.forEach((bar, i) => {
    const meter = writtenMeters.get(bar)!;
    meters.push(meter);
    const before = meters[i - 1] ?? { beats: beatsPerBar, unit: 4 };
    if (
      i === 0
        ? meter.beats !== beatsPerBar || meter.unit !== 4
        : meter.beats !== before.beats || meter.unit !== before.unit
    ) {
      meterMap.push({ bar: i, meter: { ...meter } });
    }
  });
  if (meterMap.length && meterMap[0]!.bar !== 0)
    meterMap.unshift({ bar: 0, meter: { ...meters[0]! } });

  const bars = Object.freeze(
    played.map((bar, i) => {
      const copy: ChartBar = {
        ...bar,
        chords: bar.chords.map((c) => Object.freeze({ ...c })),
      };
      // Mark the meter where it changes in played order (a repeat can jump back to another meter).
      delete copy.meter;
      if (
        meterMap.some((mark) => mark.bar === i) &&
        (i > 0 || meters[0]!.beats !== beatsPerBar || meters[0]!.unit !== 4)
      )
        copy.meter = { ...meters[i]! };
      return Object.freeze(copy);
    }),
  );
  const sections = Object.freeze(
    bars.flatMap((bar, i) =>
      bar.section
        ? [
            {
              name: bar.section,
              bar: i,
              ...(bar.style ? { style: bar.style } : {}),
            },
          ]
        : [],
    ),
  );
  // The style each section name asks for: the first [Name: style] in the chart.
  const styles = new Map<string, SectionStyle>();
  for (const bar of bars)
    if (bar.section && bar.style && !styles.has(bar.section))
      styles.set(bar.section, bar.style);
  const wrap = (bar: number) =>
    ((Math.floor(bar) % bars.length) + bars.length) % bars.length;
  return {
    bars,
    beatsPerBar,
    sections,
    meterMap: Object.freeze(meterMap),
    meterAt(bar) {
      return { ...meters[wrap(bar)]! };
    },
    styleAt(bar) {
      const at = wrap(bar);
      let section: string | undefined;
      for (let i = 0; i <= at; i++) section = bars[i]!.section ?? section;
      const style = section === undefined ? undefined : styles.get(section);
      return style ? { ...style } : null;
    },
    chordAt(bar, beat = 0) {
      const chords = bars[wrap(bar)]!.chords;
      let current = chords[0]!;
      for (const chord of chords)
        if (chord.beat <= beat + 1e-9) current = chord;
      return current.symbol;
    },
  };
}
