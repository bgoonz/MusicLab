/** Pure helpers for <lab-score>'s display options (no DOM), so they can be tested in Node. */

export type ScoreHide = "current" | "played" | null;

/** Read the hide attribute: "current", "played", or nothing. */
export function parseHide(value: string | null): ScoreHide {
  return value === "current" || value === "played" ? value : null;
}

/**
 * Whether a measure is hidden while `playing` is the measure being played (-1 when stopped):
 * "current" hides that measure, so the reader has to look ahead; "played" hides it and every
 * measure before it, so only what's still to come stays on the page.
 */
export function measureHidden(
  hide: ScoreHide,
  measure: number,
  playing: number,
) {
  if (!hide || playing < 0) return false;
  return hide === "current" ? measure === playing : measure <= playing;
}

/**
 * Where the clock is in a score, in the score's own beats from its first measure. abcjs counts a compound
 * meter in dotted beats (6/8 is two), the clock in the meter's written ones (six), so the place inside the
 * bar goes over as a fraction of the bar.
 */
export function scorePosition(
  at: { bar: number; beat: number; beats: number },
  startBar: number,
  scoreBeats: number,
) {
  return (at.bar - startBar + at.beat / at.beats) * scoreBeats;
}

/** Seconds one of a score's beats lasts at `bpm` quarter notes a minute (lab.clock.bpm): 6/8's is dotted. */
export function scoreBeatSeconds(
  bpm: number,
  meter: { num: number; den: number },
  scoreBeats: number,
) {
  return ((60 / bpm) * ((4 * meter.num) / meter.den)) / scoreBeats;
}

/** One of abcjs's timing events: notes starting together, or a rest; the last, "end", is where the music ends. */
export interface ScoreTiming<E> {
  type: string;
  milliseconds: number;
  millisecondsPerMeasure: number;
  elements?: E[][];
  /** The notes that start here. */
  midiPitches?: { pitch: number }[];
}

/** One of <lab-score>'s notes or chords, with what draws it. */
export interface ScoreNote<E> {
  /** Index among the score's notes and chords (rests aren't counted). */
  index: number;
  /** Measure from 0 within the score. */
  measure: number;
  /** Beats from the start of the score. */
  beat: number;
  /** Length in beats. */
  beats: number;
  /** MIDI numbers sounding (one for a note, several for a chord). */
  pitches: number[];
  elements: E[];
}

/**
 * The notes in a score's timing, each lasting until the next note or rest. A tied note's later noteheads are
 * events of their own that start nothing: they belong to the note they hold.
 */
export function scoreNotes<
  E extends { getAttribute(name: string): string | null },
>(timings: readonly ScoreTiming<E>[], scoreBeats: number): ScoreNote<E>[] {
  const beatsAt = (ms: number, perMeasure: number) =>
    Math.round((ms / perMeasure) * scoreBeats * 1000) / 1000;
  const notes: ScoreNote<E>[] = [];
  let held: ScoreNote<E> | null = null; // the note still sounding
  let since = 0; // where it began
  for (const event of timings) {
    const { milliseconds, millisecondsPerMeasure } = event;
    if (event.type !== "event" && event.type !== "end") continue;
    if (held)
      held.beats = beatsAt(milliseconds - since, millisecondsPerMeasure);
    const elements = (event.elements ?? []).flat();
    const starts = event.midiPitches ?? [];
    if (starts.length) {
      held = {
        index: notes.length,
        measure: Math.floor(milliseconds / millisecondsPerMeasure + 1e-6),
        beat: beatsAt(milliseconds, millisecondsPerMeasure),
        beats: 0,
        pitches: starts.map((p) => p.pitch),
        elements,
      };
      since = milliseconds;
      notes.push(held);
    } else if (
      held &&
      elements.some((e) => /\babcjs-note\b/.test(e.getAttribute("class") ?? ""))
    )
      held.elements.push(...elements);
    else held = null; // a rest
  }
  return notes;
}

/** Fields that can sit inside a line of music as [K:G] and still mean the same. */
const INLINE_FIELDS = new Set(["K", "L", "M", "P", "Q", "R", "N"]);

/**
 * The same tune with every line of music joined into one, for layout="line": field lines in the
 * body become inline fields, lyrics lines are joined into one `w:` line, comments go. Returns null
 * when the tune can't be joined safely (several voices), so the score keeps its own lines.
 */
export function oneLine(abc: string): string | null {
  const lines = abc.replace(/\r\n?/g, "\n").split("\n");
  const keyLine = lines.findIndex((line) => /^K:/.test(line));
  if (keyLine < 0) return abc;
  const header = lines.slice(0, keyLine + 1);
  const music: string[] = [];
  const words: string[] = [];
  for (const raw of lines.slice(keyLine + 1)) {
    const line = raw.trim();
    if (!line || line.startsWith("%")) continue;
    const field = /^([A-Za-z+]):(.*)$/.exec(line);
    if (field) {
      const [, name, value] = field as unknown as [string, string, string];
      if (name === "V") return null;
      if (name === "w") words.push(value.trim());
      else if (INLINE_FIELDS.has(name)) music.push(`[${name}:${value.trim()}]`);
      continue;
    }
    // A comment after the music, and the backslash that continues a line.
    music.push(
      line
        .replace(/(^|[^\\])%.*$/, "$1")
        .replace(/\\\s*$/, "")
        .trim(),
    );
  }
  const body = music.filter(Boolean).join(" ");
  return [
    ...header,
    body,
    ...(words.length ? [`w:${words.join(" ")}`] : []),
  ].join("\n");
}

/**
 * Roughly how wide (in abcjs units, before scaling) one line of this music needs so notes aren't
 * squeezed: a share per note or rest and a little per bar line.
 */
export function lineWidth(abc: string) {
  const keyLine = abc.search(/^K:.*$/m);
  const body = (keyLine < 0 ? abc : abc.slice(keyLine).replace(/^K:.*$/m, ""))
    .replace(/^[A-Za-z+]:.*$/gm, "") // field lines (lyrics too)
    .replace(/"[^"]*"/g, "") // chord symbols and annotations
    .replace(/![^!]*!|\+[^+\s]*\+/g, "") // decorations
    .replace(/\[[A-Za-z]:[^\]]*\]/g, ""); // inline fields
  const notes = body.match(/[_^=]*[A-Ga-gzxZ][,']*/g)?.length ?? 0;
  const bars = body.match(/\|/g)?.length ?? 0;
  return 60 + notes * 32 + bars * 14;
}

/** The music of a one-line tune, cut into bars: each piece ends with its bar line (the last may have none). */
function splitBars(body: string) {
  const bars: string[] = [];
  let current = "";
  let i = 0;
  while (i < body.length) {
    const rest = body.slice(i);
    // Chord symbols and annotations, decorations and inline fields may hold a | that isn't a bar line.
    const skip = /^("[^"]*"|![^!]*!|\[[A-Za-z]:[^\]]*\])/.exec(rest);
    if (skip) {
      current += skip[0];
      i += skip[0].length;
      continue;
    }
    const bar = /^(:*\|+[\]:]*|\[\|[:]*|::)\s*([0-9][0-9,-]*)?/.exec(rest);
    if (bar && bar[0].trim()) {
      current += bar[0];
      i += bar[0].length;
      // A bar line at the very start (a repeat sign) belongs to the first bar.
      if (current.replace(/[\s|:\][0-9,-]/g, "")) {
        bars.push(current.trim());
        current = "";
      }
      continue;
    }
    current += body[i];
    i++;
  }
  if (current.trim()) bars.push(current.trim());
  return bars;
}

/** How far one line may squeeze its music (natural width ÷ room) before <lab-score> wraps it on a phone. */
const SQUEEZE = 2.5;

/**
 * On a narrow screen, how many bars to put on each line so the notes keep enough room, or null to keep
 * one line. A line may squeeze its music to 2/5 of its natural width (lineWidth) before it wraps; each
 * line holds at least two bars, there are at most three lines (so the score still fits a phone screen
 * with the tool around it), and the lines come out even (8 bars: 4 + 4, not 5 + 3).
 */
export function barsPerLine(abc: string, fit: number): number | null {
  const joined = oneLine(abc);
  if (joined === null || /^w:/m.test(joined)) return null;
  const keyLine = joined.search(/^K:.*$/m);
  if (keyLine < 0) return null;
  const bars = splitBars(
    joined.slice(keyLine).split("\n").slice(1).join(" "),
  ).length;
  const room = fit * SQUEEZE;
  const width = lineWidth(joined);
  if (bars < 3 || width <= room) return null;
  const most = Math.max(
    2,
    Math.ceil(bars / 3),
    Math.floor(room / ((width - 60) / bars)),
  );
  if (most >= bars) return null;
  return Math.ceil(bars / Math.ceil(bars / most));
}

/**
 * The same tune with its music on lines of `perLine` bars each, the lines a little closer together (lyrics and
 * several voices keep their own lines).
 */
export function wrapLines(abc: string, perLine: number): string {
  const joined = oneLine(abc);
  if (joined === null || /^w:/m.test(joined)) return abc;
  const lines = joined.split("\n");
  const keyLine = lines.findIndex((line) => /^K:/.test(line));
  if (keyLine < 0) return abc;
  const bars = splitBars(lines.slice(keyLine + 1).join(" "));
  const out: string[] = [];
  for (let i = 0; i < bars.length; i += perLine)
    out.push(bars.slice(i, i + perLine).join(" "));
  // Lines a little closer than abcjs's usual 46pt apart, so a phone has room for them.
  return [
    ...lines.slice(0, keyLine),
    "%%staffsep 24",
    lines[keyLine],
    ...out,
  ].join("\n");
}
