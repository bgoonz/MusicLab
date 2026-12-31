/**
 * The printed chart of a SongScore (Song Studio 2, docs/plans/song-studio-2.md): a page in the hand-lettered
 * style of a jazz lead sheet, as SVG for the preview and PDF to save, both painted from one drawing.
 *
 * - "chart": chord symbols over beat slashes, four bars a line, simile marks for a bar that repeats.
 * - "lead": the melody (the first treble part) engraved with the chords above, bars per line by density,
 *   lines justified to both margins.
 *
 * Conventions (common lead-sheet practice): clef and key signature on every line, time signature once;
 * title centred in large capitals, composer on the right, style and tempo on the left; boxed rehearsal
 * letters with the section's name; double bar lines at section ends; a section played twice folds into
 * repeat signs with first and second endings; bar numbers small at each line's start.
 *
 * Glyphs are outlines from Petaluma and Petaluma Script (SIL OFL 1.1, chart-glyphs.ts); nothing else is
 * needed to draw or print.
 */
import type { PdfPageSize } from "../../score/pdf";
import {
  ANCHORS,
  ENGRAVING,
  chordRun,
  missingCharacters,
  music,
  textRun,
  type ChordStyle,
  type Glyph,
  type Run,
} from "./chart-font";
import { Sheet, pageSvg, sheetPdf } from "./chart-draw";
import {
  keyFifths,
  accidentals,
  barPieces,
  beamGroups,
  keySignatureSteps,
  melodyLine,
  meterGrid,
  speller,
  staffStep,
  type Piece,
  type Spelled,
} from "./chart-music";
import { scoreInstrument } from "../instruments";
import { barTicks, type ScorePart, type SongScore } from "../types";

export interface SongChartOptions {
  /** "chart": chords over slashes; "lead": the melody with chords above. */
  view: "chart" | "lead";
  size?: PdfPageSize;
  composer?: string;
  /** Top left, such as "Medium Swing"; "Swing" when the score is swung and none is given. */
  style?: string;
  /** A label for a transposed part, such as "B♭ instruments", top right. */
  transpose?: string;
  /** Bars a line; default 4 in "chart", by density in "lead". */
  barsPerLine?: number;
  /** "jazz": C△7, C-7, Cø7, C°7 (default); "text": Cmaj7, Cm7, Cm7♭5, Cdim7. */
  chordStyle?: ChordStyle;
  /** The key signature in fifths (−7…7), when the key's name alone can't say (C♭ major is −7). */
  keyFifths?: number;
  /** Show the tempo beside the style (default true). */
  tempo?: boolean;
}

export interface SongChart {
  pages: number;
  /** Page size in points. */
  width: number;
  height: number;
  /** Page `page` (from 0) as a standalone SVG document. */
  svg(page: number): string;
  /** Every page as a PDF for lab.export. */
  pdf(): Uint8Array;
  /** Characters of the title or names that have no letter in the chart's script (left blank). */
  missing: string[];
  /** Each line's page and its bars in print order (score bars from 0; −1 is the pickup). */
  lines: { page: number; bars: number[] }[];
}

const PAGE: Record<PdfPageSize, [number, number]> = {
  letter: [612, 792],
  a4: [595.28, 841.89],
};

// ---------------------------------------------------------------------------------------------------
// The written form: bars in print order, with repeats folded

interface Ending {
  label: string;
  first: boolean;
  last: boolean;
  /** The last ending stays open on the right. */
  open: boolean;
}

export interface WrittenBar {
  /** Score bar (from 0); −1 is the pickup. */
  bar: number;
  repeatStart?: boolean;
  repeatEnd?: boolean;
  ending?: Ending;
  section?: { letter: string; name: string };
  end: "single" | "double" | "final";
  /** Restate the chord sounding at the bar line (a section or ending starts here). */
  restate?: boolean;
}

/** The chord symbols in time order, each only where the chord changes. */
export function chordChanges(
  score: SongScore,
): { start: number; text: string }[] {
  const out: { start: number; text: string }[] = [];
  for (const c of [...score.chords].sort((a, b) => a.start - b.start)) {
    const text = c.text.trim();
    if (!text) continue;
    const last = out[out.length - 1];
    if (last && last.start === c.start) last.text = text;
    else if (!last || last.text !== text) out.push({ start: c.start, text });
  }
  return out;
}

/** Content of a bar, to tell whether two bars are the same music. */
function barSignature(
  score: SongScore,
  bar: number,
  withMelody: boolean,
  melodyByBar: Map<number, string>,
): string {
  const bt = barTicks(score.meter);
  const from = bar * bt;
  let sounding = "";
  const changes: string[] = [];
  for (const c of chordChanges(score)) {
    if (c.start <= from) sounding = c.text;
    else if (c.start < from + bt) changes.push(`${c.start - from}:${c.text}`);
  }
  return `${sounding}|${changes.join(",")}${withMelody ? `|${melodyByBar.get(bar) ?? ""}` : ""}`;
}

function sectionLetters(sections: SongScore["sections"]) {
  const letters = new Map<string, string>();
  const used = new Set<string>();
  const out: { letter: string; name: string }[] = [];
  for (const s of sections) {
    // "Chorus 2" is the chorus again: same letter, same name.
    const label = s.label.trim().replace(/\s+\d+$/, "") || s.label.trim();
    const own = /^(?:Section\s+)?([A-Z])\d*'?$/.exec(label);
    let letter = letters.get(label);
    if (!letter) {
      if (own && !used.has(own[1]!)) letter = own[1]!;
      else {
        let c = 65;
        while (used.has(String.fromCharCode(c)) && c < 90) c++;
        letter = String.fromCharCode(c);
      }
      letters.set(label, letter);
      used.add(letter);
    }
    out.push({ letter, name: own ? "" : label });
  }
  return out;
}

/**
 * The bars in print order. Two neighbouring sections of the same length whose bars match fold into one
 * between repeat signs; when their last bar or two differ, those become first and second endings.
 */
export function writtenBars(
  score: SongScore,
  view: "chart" | "lead",
  melodyByBar: Map<number, string> = new Map(),
): WrittenBar[] {
  const sections = [...score.sections]
    .filter((s) => s.bar >= 0 && s.bar < score.bars)
    .sort((a, b) => a.bar - b.bar);
  const named = sectionLetters(sections);
  const starts = new Map<number, { letter: string; name: string }>();
  sections.forEach((s, i) => starts.set(s.bar, named[i]!));
  const sig = (b: number) =>
    barSignature(score, b, view === "lead", melodyByBar);
  const out: WrittenBar[] = [];
  // The pickup; a chord chart leaves it out when no chord starts in it.
  if (
    score.pickup > 0 &&
    (view === "lead" || chordChanges(score).some((c) => c.start < 0))
  )
    out.push({ bar: -1, end: "single" });
  let i = 0;
  const sectionEnd = (k: number) => sections[k + 1]?.bar ?? score.bars;
  let next = 0; // next score bar to write
  while (next < score.bars) {
    const k = sections.findIndex((s) => s.bar === next);
    if (k >= 0 && k + 1 < sections.length) {
      const a = sections[k]!.bar;
      const n = sectionEnd(k) - a;
      const b = sections[k + 1]!.bar;
      const m = sectionEnd(k + 1) - b;
      // Two names (a verse and a chorus on the same chords) are two sections: each keeps its box.
      if (n === m && n >= 4 && named[k]!.letter === named[k + 1]!.letter) {
        let same = 0;
        while (same < n && sig(a + same) === sig(b + same)) same++;
        const differ = n - same;
        // Matching up to the last one or two bars, and those differ from the very end.
        let tailSame = true;
        for (let t = same; t < n; t++)
          if (sig(a + t) === sig(b + t)) tailSame = false;
        if (same >= n / 2 && differ <= 2 && tailSame) {
          for (let t = 0; t < n; t++) {
            const w: WrittenBar = { bar: a + t, end: "single" };
            if (t === 0) {
              w.repeatStart = true;
              w.section = starts.get(a);
              w.restate = true;
            }
            if (differ && t >= same)
              w.ending = {
                label: "1.",
                first: t === same,
                last: t === n - 1,
                open: false,
              };
            if (t === n - 1) w.repeatEnd = true;
            out.push(w);
          }
          for (let t = same; t < n; t++) {
            if (!differ) break;
            out.push({
              bar: b + t,
              end: "single",
              ending: {
                label: "2.",
                first: t === same,
                last: t === n - 1,
                open: true,
              },
              restate: t === same,
            });
          }
          next = b + n;
          i = k + 2;
          continue;
        }
      }
    }
    const w: WrittenBar = { bar: next, end: "single" };
    if (k >= 0) {
      w.section = starts.get(next);
      w.restate = true;
    }
    out.push(w);
    next++;
  }
  void i;
  // Double bar lines where a section ends; the final bar line at the end.
  const sectionStarts = new Set(sections.map((s) => s.bar));
  for (let j = 0; j < out.length; j++) {
    const w = out[j]!;
    const after = out[j + 1];
    if (!after) w.end = "final";
    else if (
      !w.repeatEnd &&
      (after.section || after.repeatStart || sectionStarts.has(after.bar)) &&
      w.bar >= 0
    )
      w.end = "double";
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------
// Bars: what each holds and how wide it wants to be

interface ChordMark {
  /** Ticks from the bar line. */
  tick: number;
  run: Run;
  scale: number;
}

interface BarPlan {
  w: WrittenBar;
  pieces: Piece[];
  /** Natural space after each piece, in staff spaces. */
  spaces: number[];
  /** Space before the first piece (accidentals, padding), staff spaces. */
  lead: number;
  trail: number;
  chords: ChordMark[];
  /** Chart view: beats in the bar and whether it is a simile bar. */
  beats: number;
  simile: boolean;
  /** Spelled notes per piece (lead). */
  spelled: Spelled[][];
  accidentals: (number | null)[][];
  /** Ticks this bar covers (the pickup bar is shorter). */
  from: number;
  /** Highest and lowest staff steps reached (heads, stems), for the system's height. */
  high: number;
  low: number;
}

function naturalSpace(len: number) {
  return 1.05 + 1.05 * Math.log2(1 + len / 3);
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------------------------------------------
// Drawing constants, in staff spaces unless named otherwise

const E = ENGRAVING;
const STAFF_LINE = E.staffLineThickness! * 1.05;
const STEM = E.stemThickness! * 1.35;
const THIN = E.thinBarlineThickness!;
const THICK = E.thickBarlineThickness!;
const LEDGER = E.legerLineThickness! * 1.1;
const BEAM = E.beamThickness!;
const BEAM_GAP = E.beamSpacing!;
const CHORD_EM = 2.9;
const MUSIC_EM = 4; // a music glyph's em is four staff spaces

const DEFAULT_SP = 5.1; // 7.2 mm staff
const MIN_SP = 4.25; // 6 mm staff
const MARGIN_X = 40;
const MARGIN_TOP = 38;
const MARGIN_BOTTOM = 40;

/** The part with the tune: the one instrument named that plays one, or the line written as the melody. */
const isTune = (part: ScorePart) =>
  part.instrument
    ? scoreInstrument(part.instrument).role === "lead"
    : part.name === "Melody";

/** Make a chart (see the file comment). */
export function songChart(
  score: SongScore,
  options: SongChartOptions,
): SongChart {
  const size: PdfPageSize = options.size === "a4" ? "a4" : "letter";
  const [W, H] = PAGE[size];
  const meter = score.meter;
  const bt = barTicks(meter);
  const grid = meterGrid(meter);
  const fifths = Math.max(
    -7,
    Math.min(7, Math.round(options.keyFifths ?? keyFifths(score.key))),
  );
  const spell = speller(
    fifths,
    score.key?.mode === "minor" ? score.key.tonic : null,
  );
  const chordStyle = options.chordStyle ?? "jazz";
  const melodyPart = score.lead?.length
    ? { clef: "treble" as const, notes: score.lead }
    : // The tune's own part, whatever its clef (a low voice is written in the bass clef).
      (score.parts.find((p) => p.notes.length && isTune(p)) ??
      score.parts.find((p) => p.clef === "treble" && p.notes.length) ??
      score.parts.find((p) => p.clef !== "percussion" && p.notes.length));
  // A lead sheet with no melody to write is a chord chart.
  const view = options.view === "lead" && melodyPart ? "lead" : "chart";
  const clef: "treble" | "bass" =
    view === "lead" && melodyPart?.clef === "bass" ? "bass" : "treble";

  // The melody, cut at bar lines.
  const perBar = new Map<
    number,
    {
      start: number;
      end: number;
      pitches: number[];
      tied: boolean;
      tie: boolean;
    }[]
  >();
  const melodyByBar = new Map<number, string>();
  if (view === "lead" && melodyPart) {
    for (const e of melodyLine(melodyPart.notes)) {
      const first = Math.floor(e.start / bt);
      const last = Math.floor((e.end - 1) / bt);
      for (let b = first; b <= last; b++) {
        if (b >= score.bars || b < -1) continue;
        const from = Math.max(e.start, b * bt);
        const to = Math.min(e.end, (b + 1) * bt);
        if (to <= from) continue;
        const list = perBar.get(b) ?? [];
        list.push({
          start: from - b * bt,
          end: to - b * bt,
          pitches: e.pitches,
          tied: b > first,
          tie: b < last && b + 1 < score.bars,
        });
        perBar.set(b, list);
      }
    }
    for (const [b, list] of perBar)
      melodyByBar.set(
        b,
        list
          .map(
            (e) =>
              `${e.start}-${e.end}:${e.pitches.join(".")}${e.tie ? "~" : ""}${e.tied ? "^" : ""}`,
          )
          .join(","),
      );
  }

  const written = writtenBars(score, view, melodyByBar);
  const changes = chordChanges(score);
  /** The chord sounding on each beat of a bar, to tell a bar that repeats the one before. */
  const harmony = (bar: number) => {
    const from = bar * bt;
    const beats: string[] = [];
    for (let t = from; t < from + bt; t += grid.beat) {
      let now = "";
      for (const c of changes) if (c.start <= t) now = c.text;
      beats.push(now);
    }
    return beats.join("|");
  };
  const chordsIn = (bar: number) => {
    const from = bar < 0 ? -score.pickup : bar * bt;
    const to = bar < 0 ? 0 : from + bt;
    const out: { tick: number; text: string }[] = [];
    let sounding: string | null = null;
    for (const c of changes) {
      if (c.start <= from) sounding = c.text;
      else if (c.start < to)
        out.push({ tick: c.start - (bar < 0 ? -bt : from), text: c.text });
    }
    const at = bar < 0 ? bt - score.pickup : 0;
    const exact = changes.find((c) => c.start === from);
    if (exact) out.unshift({ tick: at, text: exact.text });
    return { list: out, sounding: exact ? null : sounding, at };
  };

  // ---- Plan each written bar
  const acc = accidentals(fifths);
  let previousChart = "";
  const plans: BarPlan[] = written.map((w, index) => {
    const { list, sounding, at } = chordsIn(w.bar);
    const marks = [...list];
    if (
      sounding &&
      (w.restate || index === 0 || (w.bar === 0 && written[0]?.bar === -1))
    )
      marks.unshift({ tick: at, text: sounding });
    const chords: ChordMark[] = marks.map((c) => ({
      tick: c.tick,
      run: chordRun(c.text, chordStyle),
      scale: 1,
    }));
    const from = w.bar < 0 ? bt - score.pickup : 0;
    const plan: BarPlan = {
      w,
      pieces: [],
      spaces: [],
      lead: 1.1,
      trail: 0.9,
      chords,
      beats: 0,
      simile: false,
      spelled: [],
      accidentals: [],
      from,
      high: 8,
      low: 0,
    };
    if (view === "chart") {
      const beatTicks = grid.beat;
      plan.beats = Math.max(1, Math.round((bt - from) / beatTicks));
      // A bar with the same chords on every beat as the bar before: a simile mark.
      const content = w.bar >= 0 ? harmony(w.bar) : "";
      plan.simile =
        !!content.replace(/\|/g, "") &&
        content === previousChart &&
        !w.restate &&
        !w.ending &&
        !w.repeatStart &&
        index > 0;
      if (plan.simile) plan.chords = [];
      previousChart = content;
      return plan;
    }
    // Lead sheet: pieces, spelling, accidentals, natural spacing.
    // (The pickup's events are already in ticks from a bar line a whole bar before the first.)
    const events = perBar.get(w.bar) ?? [];
    plan.pieces = barPieces(events, meter, from);
    acc.bar();
    let high = 8;
    let low = 0;
    for (const p of plan.pieces) {
      const sp = p.pitches.map((m) => spell(m));
      plan.spelled.push(sp);
      plan.accidentals.push(sp.map((s) => acc.note(s, p.tied)));
      const steps = sp.map((s) => staffStep(s, clef));
      if (steps.length) {
        const top = Math.max(...steps);
        const bottom = Math.min(...steps);
        const up = (top + bottom) / 2 < 4;
        high = Math.max(high, top + (up && p.value < 48 ? 7 : 1));
        low = Math.min(low, bottom - (!up && p.value < 48 ? 7 : 1));
      }
    }
    plan.high = high;
    plan.low = low;
    plan.spaces = plan.pieces.map((p, i) => {
      if (p.wholeBar) return 7;
      let s = naturalSpace(p.length);
      if (p.dots) s += 0.5;
      const nextAcc = plan.accidentals[i + 1]?.some((a) => a !== null);
      if (nextAcc) s += 0.9;
      return Math.max(s, 1.9 + (p.dots ? 0.6 : 0) + (nextAcc ? 1.1 : 0));
    });
    if (plan.accidentals[0]?.some((a) => a !== null)) plan.lead += 1.0;
    return plan;
  });

  // Chord symbols fit between each other: spaces grow where a symbol needs more room.
  const chordWidth = (c: ChordMark) =>
    (c.run.width / 1000) * CHORD_EM * c.scale;
  const pieceX = (plan: BarPlan, spaces: number[]) => {
    const xs: number[] = [];
    let x = plan.lead;
    for (const s of spaces) {
      xs.push(x);
      x += s;
    }
    return { xs, end: x + plan.trail };
  };
  const tickX = (
    plan: BarPlan,
    xs: number[],
    spaces: number[],
    tick: number,
  ) => {
    for (let i = 0; i < plan.pieces.length; i++) {
      const p = plan.pieces[i]!;
      if (tick >= p.start && tick < p.start + p.length)
        return (
          xs[i]! + ((tick - p.start) / p.length) * (p.wholeBar ? 0 : spaces[i]!)
        );
    }
    return plan.lead;
  };
  if (view === "lead")
    for (const plan of plans) {
      for (let k = 0; k < plan.chords.length; k++) {
        const c = plan.chords[k]!;
        const { xs, end } = pieceX(plan, plan.spaces);
        const x = tickX(plan, xs, plan.spaces, c.tick);
        const nextX =
          k + 1 < plan.chords.length
            ? tickX(plan, xs, plan.spaces, plan.chords[k + 1]!.tick)
            : end + 0.4;
        const need = chordWidth(c) + 0.7 - (nextX - x);
        if (need > 0) {
          // Widen the pieces between this chord and the next.
          const idx = plan.pieces
            .map((p, i) => i)
            .filter((i) => {
              const p = plan.pieces[i]!;
              const nextTick = plan.chords[k + 1]?.tick ?? bt;
              return p.start + p.length > c.tick && p.start < nextTick;
            });
          const total = sum(idx.map((i) => plan.spaces[i]!)) || 1;
          for (const i of idx)
            plan.spaces[i]! += (need * plan.spaces[i]!) / total;
          if (!idx.length) plan.trail += need;
        }
      }
    }

  // ---- Lines: which bars share a line
  const lineStartWidth = (first: boolean) => {
    const clefW = music(clef === "treble" ? "gClef" : "fClef").advance / 250;
    const keyW = keyWidth();
    const timeW = first ? timeWidth() + 1.0 : 0;
    return 0.6 + clefW + 0.9 + keyW + (keyW ? 0.8 : 0) + timeW + 0.4;
  };
  function keyWidth() {
    const steps = keySignatureSteps(fifths, clef);
    if (!steps.length) return 0;
    const g = music(fifths > 0 ? "accidentalSharp" : "accidentalFlat");
    const adv = (g.box[2] - g.box[0]) / 250;
    return steps.length * (adv + 0.15);
  }
  function timeWidth() {
    const digits = [String(meter.beats), String(meter.beatType)];
    const scale = TIME_SCALE;
    return Math.max(
      ...digits.map(
        (d) =>
          sum([...d].map((c) => music(`timeSig${c}`).advance / 250)) * scale,
      ),
    );
  }
  const natural = (plan: BarPlan) =>
    view === "chart"
      ? 0
      : plan.lead +
        sum(plan.spaces) +
        plan.trail +
        (plan.w.repeatStart ? 1.4 : 0) +
        (plan.w.repeatEnd ? 1.4 : 0);

  interface Line {
    plans: BarPlan[];
    first: boolean;
    /** Staff spaces above the top line and below the bottom line that ink reaches. */
    above: number;
    below: number;
    widths: number[];
    /** Line length in points (shorter for a short last line). */
    length: number;
  }

  function breakLines(sp: number): Line[] {
    const avail = (W - 2 * MARGIN_X) / sp;
    const target = Math.max(1, Math.round(options.barsPerLine ?? 4));
    const full = (p: BarPlan) => (p.w.bar >= 0 ? 1 : 0);
    // Best breaks by cost: lines of `target` bars, sections starting lines, nothing overfull.
    const n = plans.length;
    const best = new Array<number>(n + 1).fill(Infinity);
    const from = new Array<number>(n + 1).fill(-1);
    best[0] = 0;
    for (let j = 1; j <= n; j++) {
      let count = 0;
      let nat = 0;
      let mid = 0;
      for (let i = j - 1; i >= 0; i--) {
        const plan = plans[i]!;
        count += full(plan);
        nat += natural(plan);
        if (count > target + 1) break;
        if (
          i < j - 1 &&
          (plans[i + 1]!.w.section || plans[i + 1]!.w.repeatStart)
        )
          mid++;
        if (best[i] === Infinity || count === 0) continue;
        const room = avail - lineStartWidth(i === 0);
        if (view === "lead" && nat > room * 1.02 && j - i > 1) continue;
        const last = j === n;
        let c = 0;
        if (count < target && !last) c += (target - count) ** 2 * 6;
        // A fifth bar is easiest to take when it is the second ending that closes a strain.
        if (count > target) c += plans[j - 1]!.w.ending?.label === "2." ? 3 : 5;
        c += mid * 5;
        if (view === "lead") c += Math.max(0, nat / room - 0.85) * 15;
        if (best[i]! + c < best[j]!) {
          best[j] = best[i]! + c;
          from[j] = i;
        }
      }
    }
    const lines: Line[] = [];
    const cuts: number[] = [];
    for (let j = n; j > 0; j = from[j]!) cuts.unshift(j);
    let at = 0;
    for (const cut of cuts) {
      lines.push({
        plans: plans.slice(at, cut),
        first: at === 0,
        above: 0,
        below: 0,
        widths: [],
        length: 0,
      });
      at = cut;
    }
    // Widths: bars about equal, wider where one needs more, justified to the margins; a short last line
    // keeps the other lines' bar widths.
    lines.forEach((line, li) => {
      const room = avail - lineStartWidth(line.first);
      const count = line.plans.filter((p) => p.w.bar >= 0).length;
      const last = li === lines.length - 1;
      const lineRoom =
        last && count < target && lines.length > 1
          ? (room * Math.max(count, 1)) / target
          : room;
      const need = line.plans.map((p) =>
        p.w.bar < 0
          ? Math.max(
              view === "lead" ? natural(p) * 1.1 : 0,
              (score.pickup / bt) * 0.6 * (room / target),
            )
          : view === "lead"
            ? natural(p)
            : 0,
      );
      const fixed = line.plans.map((p) => p.w.bar < 0);
      const widths = need.slice();
      for (let round = 0; round < line.plans.length; round++) {
        const free = line.plans.map((_, k) => k).filter((k) => !fixed[k]);
        const left =
          Math.max(lineRoom, sum(need)) -
          sum(line.plans.map((_, k) => (fixed[k] ? widths[k]! : 0)));
        const each = free.length ? left / free.length : 0;
        const over = free.filter((k) => need[k]! > each);
        if (!over.length) {
          for (const k of free) widths[k] = each;
          break;
        }
        for (const k of over) {
          fixed[k] = true;
          widths[k] = need[k]!;
        }
      }
      line.widths = widths;
      line.length = lineStartWidth(line.first) + sum(line.widths);
      // Vertical reach.
      let high = 8;
      let low = 0;
      for (const p of line.plans) {
        high = Math.max(high, p.high);
        low = Math.min(low, p.low);
      }
      const chordTop = 2.2 + CHORD_EM * 0.95;
      const noteAbove = (high - 8) / 2 + 0.6;
      const hasChords = line.plans.some((p) => p.chords.length);
      const ending = line.plans.some((p) => p.w.ending);
      const section = line.plans.some((p) => p.w.section);
      line.above =
        Math.max(noteAbove, 0) +
        (hasChords || ending || section ? chordTop : 1) +
        (ending ? ENDING_RISE + 0.3 : 0) +
        (section ? BOX_HEIGHT + 0.6 : 0);
      line.below = Math.max(1.2, -low / 2 + 0.8);
    });
    return lines;
  }

  // ---- Header and page fitting
  const title = (score.title || "Untitled").trim();
  const composer = options.composer?.trim() ?? "";
  const style = (
    options.style ??
    (score.swing ? "Swing" : score.swing16 ? "Swung 16ths" : "")
  ).trim();
  const missing = [
    ...new Set([
      ...missingCharacters(title.toUpperCase()),
      ...missingCharacters(composer),
      ...missingCharacters(style),
      ...missingCharacters(options.transpose ?? ""),
    ]),
  ];
  const header = layoutHeader();
  function layoutHeader() {
    const maxW = (W - 2 * MARGIN_X) * 0.88;
    const text = title.toUpperCase();
    const widthAt = (s: string, em: number) =>
      (textRun(s, 40).width / 1000) * em;
    // Greedy word wrap at a size; a word too long for a line is cut.
    const wrap = (em: number) => {
      const out: string[] = [];
      let line = "";
      for (let word of text.split(/\s+/)) {
        while (widthAt(word, em) > maxW && word.length > 1) {
          let k = word.length - 1;
          while (k > 1 && widthAt(word.slice(0, k), em) > maxW) k--;
          if (line) out.push(line);
          out.push(word.slice(0, k));
          line = "";
          word = word.slice(k);
        }
        const next = line ? `${line} ${word}` : word;
        if (line && widthAt(next, em) > maxW) {
          out.push(line);
          line = word;
        } else line = next;
      }
      if (line) out.push(line);
      return out;
    };
    // One line as large as 30 pt down to 21, else two, else three lines, shrinking to 12 pt.
    let size = 30;
    let lines = [text];
    for (const [most, smallest] of [
      [1, 21],
      [2, 16],
      [3, 12],
    ] as const) {
      for (size = 30; size >= smallest; size--) {
        lines = wrap(size);
        if (lines.length <= most) break;
      }
      if (lines.length <= most) break;
    }
    if (lines.length > 3) {
      lines = lines.slice(0, 3);
      lines[2] = `${lines[2]!.slice(0, -1)}…`;
    }
    const titleHeight = lines.length * size * 1.12;
    return {
      size,
      lines,
      height: titleHeight + 26 + (options.transpose ? 14 : 0),
    };
  }

  let sp = DEFAULT_SP;
  let lines = breakLines(sp);
  const heightOf = (ls: Line[], s: number, gap: number) =>
    sum(ls.map((l) => (l.above + 4 + l.below) * s)) +
    gap * s * Math.max(0, ls.length - 1);
  const usable = H - MARGIN_TOP - MARGIN_BOTTOM - header.height;
  const MIN_GAP = 1.2;
  for (const s of [DEFAULT_SP, 4.9, 4.7, 4.5, MIN_SP]) {
    const ls = breakLines(s);
    if (heightOf(ls, s, MIN_GAP) <= usable) {
      sp = s;
      lines = ls;
      break;
    }
    if (s === MIN_SP) {
      sp = DEFAULT_SP;
      lines = breakLines(sp);
    }
  }

  // Pages: lines flow down; the first page holds the header.
  const pages: Line[][] = [[]];
  {
    let y = header.height;
    const room = H - MARGIN_TOP - MARGIN_BOTTOM;
    for (const line of lines) {
      const h = (line.above + 4 + line.below) * sp;
      const page = pages[pages.length - 1]!;
      if (page.length && y + h > room) {
        pages.push([line]);
        y = 18 + h + MIN_GAP * sp;
      } else {
        page.push(line);
        y += h + MIN_GAP * sp;
      }
    }
  }

  // ---- Draw
  const sheet = new Sheet(W, H);
  /** Ties waiting for their end note: pitch, start point and the line they began on. */
  const pendingTies: {
    midi: number;
    x: number;
    y: number;
    above: boolean;
    line: object;
  }[] = [];
  const tupletDone = new Set<object>();
  pages.forEach((pageLines, pi) => {
    if (pi) sheet.newPage();
    let y = MARGIN_TOP;
    if (pi === 0) {
      drawHeader(y);
      y += header.height;
    } else {
      const run = textRun(`${title.toUpperCase()}  (${pi + 1})`, 30);
      const em = Math.min(
        11,
        ((W - 2 * MARGIN_X) / Math.max(1, run.width)) * 1000,
      );
      sheet.run(run, W / 2 - ((run.width / 1000) * em) / 2, y + 8, em);
      y += 18;
    }
    // Spread the lines a little when the page has room, never more than a few staff spaces each.
    const content = heightOf(pageLines, sp, MIN_GAP);
    const room = H - MARGIN_BOTTOM - y;
    const lastPage = pi === pages.length - 1;
    const extra =
      pageLines.length > 1 && !lastPage
        ? Math.min((room - content) / (pageLines.length - 1), 2.5 * sp)
        : pageLines.length > 1
          ? Math.min(
              Math.max(0, room - content) / (pageLines.length - 1),
              1.2 * sp,
            )
          : 0;
    for (const line of pageLines) {
      const top = y + line.above * sp;
      drawLine(line, top);
      y = top + (4 + line.below + MIN_GAP) * sp + Math.max(0, extra);
    }
    if (pages.length > 1) {
      const run = textRun(`${pi + 1}`);
      sheet.run(
        run,
        W / 2 - ((run.width / 1000) * 10) / 2,
        H - MARGIN_BOTTOM / 2,
        10,
      );
    }
  });

  function drawHeader(top: number) {
    const { size, lines: tl } = header;
    let y = top + size * 0.7;
    for (const l of tl) {
      const run = textRun(l, 40);
      sheet.run(run, W / 2 - ((run.width / 1000) * size) / 2, y, size);
      y += size * 1.12;
    }
    const rowY = top + header.height - 8;
    // Each side has under half the width; a long name or style gets smaller.
    const half = (W - 2 * MARGIN_X) * 0.46;
    const fit = (run: Run, most: number, room = half) =>
      Math.min(most, (room / Math.max(1, run.width)) * 1000);
    if (composer) {
      const run = textRun(composer);
      const em = fit(run, 13);
      sheet.run(run, W - MARGIN_X - (run.width / 1000) * em, rowY, em);
    }
    let x = MARGIN_X;
    const em = 13;
    if (style) {
      const run = textRun(style);
      const styleEm = fit(run, 13, half - 60);
      sheet.run(run, x, rowY, styleEm);
      x += (run.width / 1000) * styleEm + 8;
    }
    if (options.tempo !== false && score.tempo > 0) {
      // (♩ = 120)
      const open = textRun("(");
      sheet.run(open, x, rowY, em);
      x += (open.width / 1000) * em + 1.5;
      const head = music("noteheadBlack");
      const s = 3.2; // points to the staff space for the little note
      sheet.glyph(head.shape, x, rowY - s * 0.3, s * MUSIC_EM);
      const stemX = x + (ANCHORS.noteheadBlack![0] / 250) * s - (STEM * s) / 2;
      sheet.line(
        stemX,
        rowY - s * 0.3 - (ANCHORS.noteheadBlack![1] / 250) * s,
        stemX,
        rowY - s * 3.6,
        STEM * s,
      );
      x += (head.advance / 250) * s + 3;
      let bpm = score.tempo;
      if (grid.compound) {
        // A dotted quarter to the beat in 6/8.
        const dot = music("augmentationDot");
        sheet.glyph(dot.shape, x - 1.5, rowY - s * 0.3, s * MUSIC_EM);
        x += 3;
        bpm = (score.tempo * 2) / 3;
      }
      const rest = textRun(`= ${Math.round(bpm)})`);
      sheet.run(rest, x, rowY, em);
    }
    if (options.transpose) {
      const run = textRun(options.transpose);
      // Centred under the title.
      const em2 = fit(run, 11, (W - 2 * MARGIN_X) * 0.6);
      sheet.run(
        run,
        W / 2 - ((run.width / 1000) * em2) / 2,
        y - size * 1.12 + 16,
        em2,
      );
    }
  }

  // ------------------------------------------------------------------------------------------------
  // One line (system)

  function drawLine(line: Line, top: number) {
    const x0 = MARGIN_X;
    const x1 = x0 + line.length * sp;
    const yStep = (step: number) => top + (8 - step) * (sp / 2);
    // Staff lines
    for (let l = 0; l < 5; l++)
      sheet.line(x0, top + l * sp, x1, top + l * sp, STAFF_LINE * sp);
    // Clef, key, time
    let x = x0 + 0.6 * sp;
    const clefGlyph = music(clef === "treble" ? "gClef" : "fClef");
    sheet.glyph(
      clefGlyph.shape,
      x,
      yStep(clef === "treble" ? 2 : 6),
      sp * MUSIC_EM,
    );
    x += (clefGlyph.advance / 250 + 0.9) * sp;
    const keySteps = keySignatureSteps(fifths, clef);
    if (keySteps.length) {
      const g = music(fifths > 0 ? "accidentalSharp" : "accidentalFlat");
      for (const k of keySteps) {
        sheet.glyph(
          g.shape,
          x - (g.box[0] / 250) * sp,
          yStep(k.step),
          sp * MUSIC_EM,
        );
        x += ((g.box[2] - g.box[0]) / 250 + 0.15) * sp;
      }
      x += 0.8 * sp;
    }
    if (line.first) {
      const digits = [String(meter.beats), String(meter.beatType)];
      const tw = timeWidth();
      digits.forEach((d, di) => {
        const w =
          sum([...d].map((c) => music(`timeSig${c}`).advance / 250)) *
          TIME_SCALE;
        let dx = x + ((tw - w) / 2) * sp;
        for (const c of d) {
          const g = music(`timeSig${c}`);
          sheet.glyph(
            g.shape,
            dx,
            yStep(di === 0 ? 6 : 2),
            sp * MUSIC_EM * TIME_SCALE,
          );
          dx += (g.advance / 250) * TIME_SCALE * sp;
        }
      });
      x += (tw + 1.0) * sp;
    }
    x += 0.4 * sp;
    // Bar number at the line's start (not for the pickup).
    const firstBar = line.plans.find((p) => p.w.bar >= 0);
    if (
      firstBar &&
      line.plans[0]!.w.bar >= 0 &&
      !(line.first && firstBar.w.bar === 0)
    ) {
      const run = textRun(String(firstBar.w.bar + 1));
      sheet.run(run, x0 + 0.1 * sp, top - 1.3 * sp, 1.9 * sp);
    }
    // Rows above the staff: chords, then endings, then rehearsal boxes.
    let high = 8;
    for (const p of line.plans) high = Math.max(high, p.high);
    const noteAbove = Math.max(0, (high - 8) / 2 + 0.6);
    const chordBase = top - (noteAbove + 2.2) * sp;
    const chordTopY = chordBase - CHORD_EM * 0.95 * sp;
    const endingY = chordTopY - ENDING_RISE * sp;
    const hasEnding = line.plans.some((p) => p.w.ending);
    const boxBottom = (hasEnding ? endingY : chordTopY) - 0.5 * sp;

    line.plans.forEach((plan, bi) => {
      const width = line.widths[bi]! * sp;
      const start = x;
      const end = x + width;
      let contentStart = start;
      if (plan.w.repeatStart) {
        // Thick, thin, dots: at the line's start it follows the key signature.
        const atLineStart = bi === 0;
        let rx = atLineStart ? start - 0.2 * sp : start;
        sheet.line(
          rx + (THICK * sp) / 2,
          top,
          rx + (THICK * sp) / 2,
          top + 4 * sp,
          THICK * sp,
        );
        rx += (THICK + E.barlineSeparation!) * sp;
        sheet.line(
          rx + (THIN * sp) / 2,
          top,
          rx + (THIN * sp) / 2,
          top + 4 * sp,
          THIN * sp,
        );
        rx += (THIN + E.repeatBarlineDotSeparation!) * sp;
        repeatDots(rx);
        contentStart = rx + 0.8 * sp;
      }
      let contentEnd = end;
      if (plan.w.repeatEnd) contentEnd = end - 1.4 * sp;
      // Contents
      if (view === "chart")
        drawChartBar(plan, contentStart, contentEnd, top, chordBase);
      else
        drawLeadBar(plan, line, bi, contentStart, contentEnd, top, chordBase);
      // Bar line at the end
      drawBarline(plan.w, end, top, bi === line.plans.length - 1);
      // Section box
      if (plan.w.section) {
        const bx = bi === 0 ? x0 : start;
        drawRehearsal(plan.w.section, bx, boxBottom);
      }
      // Ending bracket
      if (plan.w.ending) {
        const e = plan.w.ending;
        const lw = E.repeatEndingLineThickness! * 1.4 * sp;
        const ex0 = start + (e.first ? 0.25 * sp : 0);
        const ex1 = end - (e.last && !e.open ? 0.35 * sp : 0);
        sheet.line(ex0, endingY, ex1, endingY, lw);
        if (e.first) {
          sheet.line(
            ex0,
            endingY - lw / 2,
            ex0,
            endingY + (ENDING_RISE - 0.2) * sp,
            lw,
          );
          const run = textRun(e.label);
          sheet.run(run, ex0 + 0.45 * sp, endingY + 1.65 * sp, 2.2 * sp);
        }
        if (e.last && !e.open)
          sheet.line(
            ex1,
            endingY - lw / 2,
            ex1,
            endingY + (ENDING_RISE - 0.2) * sp,
            lw,
          );
      }
      x = end;
    });

    function repeatDots(rx: number) {
      const dot = music("repeatDot");
      sheet.glyph(dot.shape, rx, top + 1.5 * sp, sp * MUSIC_EM);
      sheet.glyph(dot.shape, rx, top + 2.5 * sp, sp * MUSIC_EM);
    }

    function drawBarline(
      w: WrittenBar,
      bx: number,
      top: number,
      lineEnd: boolean,
    ) {
      const bottom = top + 4 * sp;
      const thin = THIN * sp;
      const thick = THICK * sp;
      const gap = E.barlineSeparation! * sp;
      if (w.repeatEnd) {
        const dot = music("repeatDot");
        const dw = (dot.box[2] / 250) * sp;
        sheet.line(bx - thick / 2, top, bx - thick / 2, bottom, thick);
        sheet.line(
          bx - thick - gap - thin / 2,
          top,
          bx - thick - gap - thin / 2,
          bottom,
          thin,
        );
        const dx =
          bx - thick - gap - thin - E.repeatBarlineDotSeparation! * sp - dw;
        sheet.glyph(dot.shape, dx, top + 1.5 * sp, sp * MUSIC_EM);
        sheet.glyph(dot.shape, dx, top + 2.5 * sp, sp * MUSIC_EM);
        return;
      }
      if (w.end === "final") {
        sheet.line(bx - thick / 2, top, bx - thick / 2, bottom, thick);
        sheet.line(
          bx - thick - gap - thin / 2,
          top,
          bx - thick - gap - thin / 2,
          bottom,
          thin,
        );
        return;
      }
      if (w.end === "double") {
        sheet.line(bx - thin / 2, top, bx - thin / 2, bottom, thin);
        sheet.line(
          bx - thin * 1.5 - gap,
          top,
          bx - thin * 1.5 - gap,
          bottom,
          thin,
        );
        return;
      }
      void lineEnd;
      sheet.line(bx - thin / 2, top, bx - thin / 2, bottom, thin);
    }

    function drawRehearsal(
      section: { letter: string; name: string },
      bx: number,
      bottom: number,
    ) {
      const em = BOX_EM * sp;
      const run = textRun(section.letter);
      const w = (run.width / 1000) * em;
      const h = 0.72 * em;
      const pad = BOX_PAD * sp;
      const bw = w + 2 * pad;
      const bh = h + 2 * pad;
      sheet.rect(bx, bottom - bh, bw, bh, E.textEnclosureThickness! * 1.4 * sp);
      sheet.run(run, bx + pad - (run.glyphs[0] ? 0 : 0), bottom - pad, em);
      if (section.name) {
        const nameRun = textRun(section.name);
        sheet.run(nameRun, bx + bw + 0.6 * sp, bottom - pad, 2.4 * sp);
      }
    }
  }

  // ------------------------------------------------------------------------------------------------
  // Chart bars: slashes and chords

  function placeChords(
    marks: { x: number; mark: ChordMark }[],
    limit: number,
    baseline: number,
  ) {
    // Shrink a symbol that runs into the next (down to 70%), then nudge the next one right.
    let minX = -Infinity;
    marks.forEach((m, i) => {
      const next = marks[i + 1];
      const room = (next ? next.x : limit) - m.x - 0.5 * sp;
      let scale = 1;
      const w = (m.mark.run.width / 1000) * CHORD_EM * sp;
      if (w > room) scale = Math.max(0.7, room / w);
      const x = Math.max(m.x, minX);
      sheet.run(m.mark.run, x, baseline, CHORD_EM * sp * scale);
      minX = x + w * scale + 0.45 * sp;
    });
  }

  function drawChartBar(
    plan: BarPlan,
    start: number,
    end: number,
    top: number,
    chordBase: number,
  ) {
    const mid = top + 2 * sp;
    if (plan.simile) {
      const g = music("repeat1Bar");
      const gw = ((g.box[2] - g.box[0]) / 250) * sp;
      sheet.glyph(
        g.shape,
        (start + end) / 2 - gw / 2 - (g.box[0] / 250) * sp,
        mid + 0.15 * sp,
        sp * MUSIC_EM,
      );
      return;
    }
    const slash = music("noteheadSlashHorizontalEnds");
    const sw = (slash.box[2] / 250) * sp * 0.82;
    const pad = 0.9 * sp;
    const inner = end - start - 2 * pad;
    const n = plan.beats;
    const beatX = (k: number) => start + pad + (inner / n) * (k + 0.5) - sw / 2;
    for (let k = 0; k < n; k++)
      sheet.glyph(slash.shape, beatX(k), mid, sp * MUSIC_EM * 0.82);
    const marks = plan.chords.map((c) => {
      const beat = (c.tick - plan.from) / grid.beat;
      const k = Math.floor(beat);
      const x = beat === k ? beatX(k) : beatX(k) + (inner / n) * (beat - k);
      return { x: Math.max(start + 0.4 * sp, x - 0.2 * sp), mark: c };
    });
    placeChords(marks, end + 0.3 * sp, chordBase);
  }

  // ------------------------------------------------------------------------------------------------
  // Lead-sheet bars: notes, rests, beams, ties, tuplets

  function drawLeadBar(
    plan: BarPlan,
    line: Line,
    bi: number,
    start: number,
    end: number,
    top: number,
    chordBase: number,
  ) {
    const yStep = (step: number) => top + (8 - step) * (sp / 2);
    const natTotal = plan.lead + sum(plan.spaces) + plan.trail;
    const f = (end - start) / sp / natTotal;
    const xs: number[] = [];
    let cx = start + plan.lead * sp * Math.min(f, 1.15);
    const leadUsed = plan.lead * Math.min(f, 1.15);
    const f2 =
      ((end - start) / sp - leadUsed) / (sum(plan.spaces) + plan.trail);
    plan.spaces.forEach((s) => {
      xs.push(cx);
      cx += s * f2 * sp;
    });
    const head = (p: Piece) =>
      music(
        p.value >= 48
          ? "noteheadWhole"
          : p.value >= 24
            ? "noteheadHalf"
            : "noteheadBlack",
      );

    // Stem directions: a beamed group shares one.
    const groups = beamGroups(plan.pieces, meter);
    const groupOf = new Map<number, number>();
    groups.forEach((g, gi) => g.forEach((i) => groupOf.set(i, gi)));
    const steps = plan.spelled.map((sp2) => sp2.map((s) => staffStep(s, clef)));
    const upOf = (idx: number[]) => {
      let hi = -Infinity;
      let lo = Infinity;
      for (const i of idx)
        for (const s of steps[i]!) {
          hi = Math.max(hi, s);
          lo = Math.min(lo, s);
        }
      return hi - 4 <= 4 - lo ? hi - 4 < 4 - lo || (hi + lo) / 2 < 4 : false;
    };
    const stemUp = plan.pieces.map((_, i) => {
      const g = groupOf.get(i);
      return upOf(g !== undefined ? groups[g]! : [i]);
    });

    // Rests and notes
    const stemEnds: { x: number; headY: number; endY: number }[] = [];
    plan.pieces.forEach((p, i) => {
      const x = xs[i]!;
      if (!p.pitches.length) {
        drawRest(p, x, i, top, start, end);
        stemEnds.push({ x, headY: 0, endY: 0 });
        return;
      }
      const h = head(p);
      const hw = (h.box[2] / 250) * sp;
      const st = steps[i]!;
      const up = stemUp[i]!;
      // Ledger lines
      const maxS = Math.max(...st);
      const minS = Math.min(...st);
      for (let l = 10; l <= maxS; l += 2)
        sheet.line(
          x - 0.4 * sp,
          yStep(l),
          x + hw + 0.4 * sp,
          yStep(l),
          LEDGER * sp,
        );
      for (let l = -2; l >= minS; l -= 2)
        sheet.line(
          x - 0.4 * sp,
          yStep(l),
          x + hw + 0.4 * sp,
          yStep(l),
          LEDGER * sp,
        );
      // Heads (a second in a chord goes to the other side of the stem)
      const sorted = st.map((s, k) => ({ s, k })).sort((a, b) => a.s - b.s);
      let prev = -99;
      let flip = false;
      for (const { s, k } of sorted) {
        flip = s - prev === 1 ? !flip : false;
        prev = s;
        const hx = flip ? (up ? x + hw - 0.12 * sp : x - hw + 0.12 * sp) : x;
        sheet.glyph(h.shape, hx, yStep(s), sp * MUSIC_EM);
        // Accidental
        const a = plan.accidentals[i]![k];
        if (a !== null && a !== undefined) {
          const name =
            a === 1
              ? "accidentalSharp"
              : a === -1
                ? "accidentalFlat"
                : a === 2
                  ? "accidentalDoubleSharp"
                  : a === -2
                    ? "accidentalDoubleFlat"
                    : "accidentalNatural";
          const g = music(name);
          const gw = ((g.box[2] - g.box[0]) / 250) * sp;
          const column =
            sorted.length > 1
              ? (sorted.findIndex((o) => o.k === k) % 2) * gw * 1.1
              : 0;
          sheet.glyph(
            g.shape,
            x - gw - 0.3 * sp - column - (g.box[0] / 250) * sp,
            yStep(s),
            sp * MUSIC_EM,
          );
        }
        // Dot
        if (p.dots) {
          const dot = music("augmentationDot");
          const dy = s % 2 === 0 ? -sp / 2 : 0;
          sheet.glyph(
            dot.shape,
            x + hw + 0.35 * sp,
            yStep(s) + dy,
            sp * MUSIC_EM,
          );
        }
      }
      // Ties
      const tieFrom = (s: number, midi: number) => {
        const above = !up;
        pendingTies.push({
          midi,
          x: x + hw + 0.1 * sp,
          y: yStep(s) + (above ? -0.55 : 0.55) * sp,
          above,
          line,
        });
      };
      if (p.tied) {
        for (let k = 0; k < st.length; k++) {
          const midi = p.pitches[k]!;
          const at = pendingTies.findIndex((t) => t.midi === midi);
          if (at >= 0) {
            const t = pendingTies[at]!;
            pendingTies.splice(at, 1);
            const yEnd = yStep(st[k]!) + (t.above ? -0.55 : 0.55) * sp;
            if (t.line === line) drawTie(t.x, x - 0.1 * sp, t.y, t.above);
            else {
              // The tie began on the line above: finish it from this line's start.
              drawTie(start - 1.2 * sp, x - 0.1 * sp, yEnd, t.above);
            }
          }
        }
      }
      if (p.tie) st.forEach((s, k) => tieFrom(s, p.pitches[k]!));
      // Stem
      if (p.value < 48) {
        const anchor =
          ANCHORS[p.value >= 24 ? "noteheadHalf" : "noteheadBlack"]!;
        const top1 = yStep(maxS);
        const bottom1 = yStep(minS);
        const sx = up
          ? x + (anchor[0] / 250) * sp - (STEM * sp) / 2
          : x + (anchor[2] / 250) * sp + (STEM * sp) / 2;
        const headY = up
          ? bottom1 - (anchor[1] / 250) * sp
          : top1 - (anchor[3] / 250) * sp;
        let len = 3.4 + (p.value <= 3 ? 0.6 : 0);
        let endY = up ? top1 - len * sp : bottom1 + len * sp;
        // Notes far from the staff reach its middle line.
        if (up && endY > top + 2 * sp) endY = top + 2 * sp;
        if (!up && endY < top + 2 * sp) endY = top + 2 * sp;
        stemEnds.push({ x: sx, headY, endY });
        if (!groupOf.has(i)) {
          sheet.line(sx, headY, sx, endY, STEM * sp);
          if (p.value <= 6) {
            const flag = music(
              p.value <= 3
                ? up
                  ? "flag16thUp"
                  : "flag16thDown"
                : up
                  ? "flag8thUp"
                  : "flag8thDown",
            );
            sheet.glyph(flag.shape, sx - (STEM * sp) / 2, endY, sp * MUSIC_EM);
          }
        }
        len = 0;
      } else stemEnds.push({ x, headY: 0, endY: 0 });
    });
    // Ties left open at the end of a line run to its end.
    if (bi === line.plans.length - 1)
      for (const t of pendingTies) drawTie(t.x, end + 0.6 * sp, t.y, t.above);

    // Beams
    groups.forEach((g) => {
      const up = stemUp[g[0]!]!;
      const first = g[0]!;
      const last = g[g.length - 1]!;
      const xa = stemEnds[first]!.x;
      const xb = stemEnds[last]!.x;
      const ends = g.map((i) => stemEnds[i]!.endY);
      const ya = ends[0]!;
      const yb = ends[ends.length - 1]!;
      let slope = xb > xa ? (yb - ya) / (xb - xa) : 0;
      const maxRise = Math.min(1.0 * sp, (xb - xa) * 0.18);
      if (Math.abs(yb - ya) > maxRise)
        slope = (Math.sign(yb - ya) * maxRise) / (xb - xa);
      // A middle note further out than both ends: a flat beam.
      const heads = g.map((i) => stemEnds[i]!.headY);
      const inner = heads.slice(1, -1);
      if (
        inner.length &&
        (up
          ? Math.min(...inner) < Math.min(heads[0]!, heads[heads.length - 1]!)
          : Math.max(...inner) > Math.max(heads[0]!, heads[heads.length - 1]!))
      )
        slope = 0;
      const levels = g.some((i) => plan.pieces[i]!.value <= 3) ? 2 : 1;
      const minStem = (3.0 + (levels - 1) * 0.6) * sp;
      // Place the beam so every stem is long enough.
      let y0 = ya;
      for (const i of g) {
        const sx = stemEnds[i]!.x;
        const hy = stemEnds[i]!.headY;
        const by = y0 + slope * (sx - xa);
        if (up && hy - by < minStem) y0 -= minStem - (hy - by);
        if (!up && by - hy < minStem) y0 += minStem - (by - hy);
      }
      // Beams keep near the staff: an up beam reaching above, a down beam below, the middle line is fine.
      const beamAt = (sx: number) => y0 + slope * (sx - xa);
      const t = BEAM * sp;
      const dir = up ? 1 : -1; // beams stack toward the heads
      for (const i of g) {
        const sx = stemEnds[i]!.x;
        sheet.line(
          sx,
          stemEnds[i]!.headY,
          sx,
          beamAt(sx) - (dir * STEM * sp) / 4,
          STEM * sp,
        );
      }
      const half = (STEM * sp) / 2;
      const beam = (xl: number, xr: number, level: number) => {
        const off = dir * level * (BEAM + BEAM_GAP) * sp;
        sheet.polygon([
          [xl, beamAt(xl) + off],
          [xr, beamAt(xr) + off],
          [xr, beamAt(xr) + off + dir * t],
          [xl, beamAt(xl) + off + dir * t],
        ]);
      };
      beam(xa - half, xb + half, 0);
      // Second beams between neighbouring sixteenths; a lone sixteenth gets a stub.
      if (levels > 1)
        g.forEach((i, k) => {
          if (plan.pieces[i]!.value > 3) return;
          const sx = stemEnds[i]!.x;
          const nextI = g[k + 1];
          const prevI = g[k - 1];
          if (nextI !== undefined && plan.pieces[nextI]!.value <= 3)
            beam(sx - half, stemEnds[nextI]!.x + half, 1);
          else if (prevI !== undefined && plan.pieces[prevI]!.value <= 3)
            return;
          else {
            const stub = 1.1 * sp;
            if (
              nextI === undefined ||
              (prevI !== undefined && plan.pieces[prevI]!.dots)
            )
              beam(sx - stub, sx + half, 1);
            else beam(sx - half, sx + stub, 1);
          }
        });
      // A triplet beamed on its own: just the 3, beyond the beam.
      const tp = plan.pieces[first]!.tuplet;
      if (
        tp &&
        g.every((i) => plan.pieces[i]!.tuplet === tp) &&
        plan.pieces[first]!.start === tp.start &&
        plan.pieces[last]!.start + plan.pieces[last]!.length ===
          tp.start + tp.length
      ) {
        tupletDone.add(tp);
        const three = music("tuplet3");
        const mx = (xa + xb) / 2;
        const by = beamAt(mx);
        const s3 = sp * MUSIC_EM * 0.75;
        const w3 = (three.box[2] / 1000) * s3;
        sheet.glyph(
          three.shape,
          mx - w3 / 2,
          up ? by - 0.7 * sp : by + 0.7 * sp + (three.box[3] / 1000) * s3,
          s3,
        );
      }
    });

    // Triplet brackets for the rest
    const tuplets = [
      ...new Set(
        plan.pieces
          .map((p) => p.tuplet)
          .filter((t): t is NonNullable<typeof t> => !!t),
      ),
    ];
    for (const tp of tuplets) {
      if (tupletDone.has(tp)) continue;
      const idx = plan.pieces
        .map((p, i) => i)
        .filter((i) => plan.pieces[i]!.tuplet === tp);
      const notes = idx.filter((i) => plan.pieces[i]!.pitches.length);
      const up = notes.length
        ? notes.filter((i) => stemUp[i]).length >= notes.length / 2
        : true;
      const xa = xs[idx[0]!]! - 0.2 * sp;
      const lastI = idx[idx.length - 1]!;
      const xb =
        xs[lastI]! + (head(plan.pieces[lastI]!).box[2] / 250) * sp + 0.2 * sp;
      let y = up ? top - 1.2 * sp : top + 5.2 * sp;
      for (const i of notes) {
        const e = stemEnds[i]!;
        const hy = Math.min(e.headY || Infinity, e.endY || Infinity);
        const ly = Math.max(e.headY, e.endY);
        if (up) y = Math.min(y, hy - 1.2 * sp);
        else y = Math.max(y, ly + 1.2 * sp);
      }
      const lw = E.tupletBracketThickness! * sp;
      const three = music("tuplet3");
      const s3 = sp * MUSIC_EM * 0.75;
      const w3 = (three.box[2] / 1000) * s3;
      const mx = (xa + xb) / 2;
      const hook = (up ? 1 : -1) * 0.6 * sp;
      sheet.line(xa, y, mx - w3 / 2 - 0.3 * sp, y, lw);
      sheet.line(mx + w3 / 2 + 0.3 * sp, y, xb, y, lw);
      sheet.line(xa, y - lw / 2, xa, y + hook, lw);
      sheet.line(xb, y - lw / 2, xb, y + hook, lw);
      sheet.glyph(
        three.shape,
        mx - w3 / 2,
        y + ((three.box[3] / 1000) * s3) / 2,
        s3,
      );
    }
    tupletDone.clear();

    // Chord symbols
    const marks = plan.chords.map((c) => {
      let x = start + 0.3 * sp;
      for (let i = 0; i < plan.pieces.length; i++) {
        const p = plan.pieces[i]!;
        if (c.tick >= p.start && c.tick < p.start + p.length) {
          x =
            xs[i]! +
            ((c.tick - p.start) / p.length) * ((xs[i + 1] ?? end) - xs[i]!);
          if (c.tick === p.start) x = xs[i]! - 0.2 * sp;
          // Nothing is drawn under it but a centred rest: each chord at its share of the bar.
          if (p.wholeBar)
            x =
              start +
              0.8 * sp +
              ((c.tick - p.start) / p.length) * (end - start - 1.6 * sp);
          break;
        }
      }
      return { x, mark: c };
    });
    placeChords(marks, end + 0.5 * sp, chordBase);
  }
  function drawRest(
    p: Piece,
    x: number,
    _i: number,
    top: number,
    start: number,
    end: number,
  ) {
    if (p.wholeBar) {
      const g = music("restWhole");
      const gw = ((g.box[2] - g.box[0]) / 250) * sp;
      sheet.glyph(g.shape, (start + end) / 2 - gw / 2, top + sp, sp * MUSIC_EM);
      return;
    }
    const name =
      p.value >= 48
        ? "restWhole"
        : p.value >= 24
          ? "restHalf"
          : p.value >= 12
            ? "restQuarter"
            : p.value >= 6
              ? "rest8th"
              : "rest16th";
    const g = music(name);
    const y = p.value >= 48 ? top + sp : top + 2 * sp;
    sheet.glyph(g.shape, x, y, sp * MUSIC_EM);
    if (p.dots) {
      const dot = music("augmentationDot");
      sheet.glyph(
        dot.shape,
        x + (g.box[2] / 250 + 0.3) * sp,
        top + 1.5 * sp,
        sp * MUSIC_EM,
      );
    }
  }

  function drawTie(xa: number, xb: number, y: number, above: boolean) {
    const span = xb - xa;
    if (span < 0.5 * sp) return;
    const h = Math.min(1.6 * sp, 0.45 * sp + span * 0.08) * (above ? -1 : 1);
    const thick = E.tieMidpointThickness! * sp * (above ? -1 : 1);
    const c1 = xa + span * 0.25;
    const c2 = xa + span * 0.75;
    const n = (v: number) => Math.round(v * 100) / 100;
    sheet.fill(
      `M${n(xa)} ${n(y)}C${n(c1)} ${n(y + h)} ${n(c2)} ${n(y + h)} ${n(xb)} ${n(y)}` +
        `C${n(c2)} ${n(y + h + thick)} ${n(c1)} ${n(y + h + thick)} ${n(xa)} ${n(y)}Z`,
    );
  }

  const pageTitle = title;
  return {
    pages: sheet.pages.length,
    width: W,
    height: H,
    svg: (page: number) => pageSvg(sheet, page, pageTitle),
    pdf: () => sheetPdf(sheet, size, pageTitle),
    missing,
    lines: pages.flatMap((ls, page) =>
      ls.map((l) => ({ page, bars: l.plans.map((p) => p.w.bar) })),
    ),
  };
}

/** The ending bracket's height over the chord symbols, the rehearsal box's letter size and padding. */
const ENDING_RISE = 1.9;
const BOX_EM = 3.0;
const BOX_PAD = 0.45;
const BOX_HEIGHT = BOX_EM * 0.72 + 2 * BOX_PAD;

/** Time-signature digits are drawn at this share of their size: two staff spaces each. */
const TIME_SCALE = 0.5;

export type { Glyph };
