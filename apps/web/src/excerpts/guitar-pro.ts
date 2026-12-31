import type {
  Excerpt,
  ExcerptFret,
  ExcerptMeter,
} from "@practice-lab/protocol";
import type * as AlphaTab from "@coderline/alphatab/core";
import type { ParsedMeasure, ParsedPart, ParsedScore } from "./musicxml";
import {
  EPSILON,
  asWritten,
  groupChords,
  keyName,
  round,
  type TimedPitch,
} from "./score-events";

/**
 * Guitar Pro → timed notes, read with alphaTab (parsing only: nothing is drawn or played, so no
 * fonts or SoundFonts load). alphaTab is about 240 KiB compressed, so it's loaded with `import()`
 * only when someone opens a Guitar Pro file.
 *
 * Reads .gp3, .gp4, .gp5, .gpx (Guitar Pro 6), .gp (Guitar Pro 7 and 8) and .gtp. One part per
 * track, or per staff when a track has several; drum tracks are left out. Bars are read as written
 * (repeats aren't unrolled, as in the MusicXML reader); all voices of a bar are merged, and notes
 * that start together become one chord. Ties are joined, grace notes skipped (they take no time),
 * and bars fuller than their time signature are cut at the bar line. String, fret and technique
 * (bend, hammer-on, pull-off, slide, vibrato, dead note, palm mute, natural harmonic) and
 * left-hand fingering go into `frets` and `fingers`; tuning and capo onto the part.
 */

type AT = typeof AlphaTab;
type Note = AlphaTab.model.Note;
type Clef = Excerpt["clef"];

const TICKS_PER_QUARTER = 960;
const METER_UNITS = [1, 2, 4, 8, 16, 32];

/** Load alphaTab's core (the parser) on first use. Not its main entry: that sets up workers. */
let loading: Promise<AT> | null = null;
export function loadAlphaTab(): Promise<AT> {
  loading ??= import("@coderline/alphatab/core").catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** Read a Guitar Pro file's bytes. `fallbackTitle` is used when the file has no title. */
export async function parseGuitarPro(
  bytes: Uint8Array,
  fallbackTitle = "Untitled",
): Promise<ParsedScore> {
  const at = await loadAlphaTab();
  const settings = new at.Settings();
  settings.core.logLevel = at.LogLevel.None;
  let score: AlphaTab.model.Score;
  try {
    score = at.importer.ScoreLoader.loadScoreFromBytes(bytes, settings);
  } catch {
    throw new Error(
      "This doesn't look like a Guitar Pro file, or it's damaged.",
    );
  }
  return scoreFrom(at, score, fallbackTitle);
}

function clefOf(at: AT, clef: AlphaTab.model.Clef): Clef {
  switch (clef) {
    case at.model.Clef.F4:
      return "bass";
    case at.model.Clef.C3:
      return "alto";
    case at.model.Clef.C4:
      return "tenor";
    case at.model.Clef.Neutral:
      return "percussion";
    default:
      return "treble";
  }
}

function meterOf(numerator: number, denominator: number): ExcerptMeter {
  if (
    !Number.isInteger(numerator) ||
    numerator < 1 ||
    numerator > 32 ||
    !METER_UNITS.includes(denominator)
  )
    return { beats: 4, unit: 4 };
  return { beats: numerator, unit: denominator as ExcerptMeter["unit"] };
}

function scoreFrom(
  at: AT,
  score: AlphaTab.model.Score,
  fallbackTitle: string,
): ParsedScore {
  // Bars: where each starts and how long it is, in quarters.
  const bars: { start: number; length: number; meter: ExcerptMeter }[] = [];
  let at0 = 0;
  for (const masterBar of score.masterBars) {
    const meter = meterOf(
      masterBar.timeSignatureNumerator,
      masterBar.timeSignatureDenominator,
    );
    const nominal = (meter.beats * 4) / meter.unit;
    // calculateDuration() is shorter than the meter for a pickup bar.
    const actual = masterBar.calculateDuration() / TICKS_PER_QUARTER;
    const length = round(Math.min(64, actual > EPSILON ? actual : nominal));
    bars.push({ start: round(at0), length, meter });
    at0 += length;
  }
  const pickup = score.masterBars[0]?.isAnacrusis ? 1 : 0;

  // Tempo marks from the bars' tempo automations (the last one wins at a position).
  const tempos = new Map<number, number>();
  score.masterBars.forEach((masterBar, i) => {
    for (const automation of masterBar.tempoAutomations) {
      if (!(automation.value >= 10 && automation.value <= 500)) continue;
      const ratio = Math.max(0, Math.min(1, automation.ratioPosition || 0));
      tempos.set(
        round(bars[i]!.start + ratio * bars[i]!.length),
        Math.round(automation.value * 100) / 100,
      );
    }
  });
  if (!tempos.has(0) && score.tempo >= 10 && score.tempo <= 500)
    tempos.set(0, score.tempo);
  const tempoMarks = [...tempos]
    .sort((a, b) => a[0] - b[0])
    .map(([start, bpm]) => ({ start, bpm }));

  const parts: ParsedPart[] = [];
  for (const track of score.tracks) {
    const name =
      track.name.trim() ||
      track.shortName?.trim() ||
      `Track ${track.index + 1}`;
    for (const staff of track.staves) {
      if (staff.isPercussion) continue;
      const tuning = staff.isStringed ? [...staff.tuning].reverse() : [];
      const isTab =
        tuning.length >= 1 &&
        tuning.length <= 12 &&
        tuning.every((midi) => midi > 0 && midi <= 127);
      const left = new Map<string, number>();
      const sounding = notesOf(
        at,
        staff,
        bars,
        isTab ? tuning.length : 0,
        left,
      );
      if (!sounding.length) continue;
      const { notes, transpose } = asWritten(sounding, isTab ? tuning : []);
      const several = track.staves.length > 1;
      const measures: ParsedMeasure[] = bars.map((bar, i) => {
        const written = staff.bars[i];
        const masterBar = score.masterBars[i]!;
        const fifths = written ? written.keySignature : masterBar.keySignature;
        const minor =
          (written ? written.keySignatureType : masterBar.keySignatureType) ===
          at.model.KeySignatureType.Minor;
        return {
          number: String(i + 1 - pickup),
          start: bar.start,
          length: bar.length,
          meter: { ...bar.meter },
          key: keyName(fifths, minor ? "minor" : "major"),
          clef: written ? clefOf(at, written.clef) : "treble",
        };
      });
      parts.push({
        id: several
          ? `T${track.index + 1}-s${staff.index + 1}`
          : `T${track.index + 1}`,
        name: several ? `${name} (staff ${staff.index + 1})` : name,
        measures,
        notes,
        tempoMarks,
        ...(isTab ? { tuning } : {}),
        ...(transpose ? { transpose } : {}),
        ...(isTab && staff.capo > 0 && staff.capo <= 24
          ? { capo: staff.capo }
          : {}),
        ...skippedOf(score, left),
      });
    }
  }
  if (!parts.length) {
    throw new Error(
      score.tracks.length
        ? "This file has no tracks with notes to play (drum tracks are left out)."
        : "This Guitar Pro file has no tracks.",
    );
  }
  return { title: (score.title.trim() || fallbackTitle).slice(0, 120), parts };
}

/** Words for what the passage leaves out: the score's repeats, then what notesOf counted in `left`. */
function skippedOf(
  score: AlphaTab.model.Score,
  left: Map<string, number>,
): { skipped?: string[] } {
  const skipped: string[] = [];
  const repeats = score.masterBars.some(
    (bar) => bar.isRepeatStart || bar.repeatCount > 0,
  );
  const endings = score.masterBars.some((bar) => bar.alternateEndings > 0);
  if (repeats || endings)
    skipped.push(
      `${repeats && endings ? "repeats and alternate endings" : repeats ? "repeats" : "alternate endings"} (bars play once, in order)`,
    );
  for (const [what, count] of left)
    skipped.push(count === 1 ? `1 ${what}` : `${count} ${what}s`);
  return skipped.length ? { skipped } : {};
}

/** Count one thing the passage leaves out (singular name; skippedOf adds the "s"). */
const leaveOut = (left: Map<string, number>, what: string) =>
  left.set(what, (left.get(what) ?? 0) + 1);

/** Every note of one staff, ties joined, as timed pitches grouped into chords. */
function notesOf(
  at: AT,
  staff: AlphaTab.model.Staff,
  bars: { start: number; length: number }[],
  stringCount: number,
  left: Map<string, number>,
) {
  const pitches: TimedPitch[] = [];
  /** The timed pitch each alphaTab note became (a tie's destination maps to its origin's). */
  const made = new Map<Note, TimedPitch>();
  staff.bars.forEach((bar, index) => {
    const span = bars[index];
    if (!span) return;
    const barEnd = span.start + span.length;
    for (const voice of bar.voices) {
      for (const beat of voice.beats) {
        if (beat.isEmpty || beat.isRest) continue;
        if (beat.graceType !== at.model.GraceType.None) {
          for (const _ of beat.notes) leaveOut(left, "grace note");
          continue;
        }
        if (beat.hasWhammyBar) leaveOut(left, "whammy-bar dip");
        if (beat.tap) leaveOut(left, "tapped note");
        if (beat.slap || beat.pop) leaveOut(left, "slapped or popped note");
        // displayStart/displayDuration: as written (playback shortens a beat a grace note steals from).
        const offset = beat.displayStart / TICKS_PER_QUARTER;
        if (offset >= span.length - EPSILON) continue; // past the bar line of an overfull bar
        const start = round(span.start + offset);
        const end = Math.min(
          barEnd,
          start + beat.displayDuration / TICKS_PER_QUARTER,
        );
        for (const note of beat.notes) {
          const origin =
            note.isTieDestination && note.tieOrigin
              ? made.get(note.tieOrigin)
              : undefined;
          const fret = stringCount ? fretOf(at, note, stringCount) : null;
          if (origin) {
            origin.length = round(Math.max(origin.length, end - origin.start));
            // A hammer-on, slide or vibrato can start on the tied end of a note.
            if (origin.fret && fret) {
              for (const flag of [
                "hammer",
                "pull",
                "slide",
                "vibrato",
              ] as const)
                if (fret[flag]) origin.fret[flag] = true;
            }
            made.set(note, origin);
            continue;
          }
          const midi = note.realValue;
          if (!Number.isFinite(midi)) continue;
          if (stringCount) {
            if (note.isLetRing) leaveOut(left, "let-ring note");
            if (
              note.harmonicType !== at.model.HarmonicType.None &&
              note.harmonicType !== at.model.HarmonicType.Natural
            )
              leaveOut(left, "artificial or tapped harmonic");
            if (note.isTrill) leaveOut(left, "trill");
          }
          const pitch: TimedPitch = {
            start,
            length: round(Math.max(0, end - start)),
            measure: index,
            midi: Math.max(0, Math.min(127, Math.round(midi))),
            fret,
            finger: stringCount ? fingerOf(at, note) : null,
          };
          made.set(note, pitch);
          pitches.push(pitch);
        }
      }
    }
  });
  return groupChords(pitches);
}

/** String (1 = highest), fret and techniques of one note. */
function fretOf(at: AT, note: Note, stringCount: number): ExcerptFret | null {
  // alphaTab numbers strings from the lowest (1); guitarists from the highest.
  const string = stringCount - note.string + 1;
  if (
    !Number.isInteger(string) ||
    string < 1 ||
    string > 12 ||
    !Number.isInteger(note.fret) ||
    note.fret < 0 ||
    note.fret > 36
  )
    return null;
  const result: ExcerptFret = { string, fret: note.fret };
  // Bend values are in quarter tones.
  const bendTop = Math.max(
    0,
    ...(note.bendPoints ?? []).map((point) => point.value),
  );
  if (note.hasBend && bendTop > 0)
    result.bend = Math.round(Math.min(5, Math.max(0.25, bendTop / 2)) * 4) / 4;
  if (note.isHammerPullOrigin) {
    const destination = note.hammerPullDestination;
    if (destination && destination.fret < note.fret) result.pull = true;
    else result.hammer = true;
  }
  if (
    note.slideOutType === at.model.SlideOutType.Shift ||
    note.slideOutType === at.model.SlideOutType.Legato
  )
    result.slide = true;
  if (
    note.vibrato !== at.model.VibratoType.None ||
    note.beat.vibrato !== at.model.VibratoType.None
  )
    result.vibrato = true;
  if (note.isDead) result.mute = true;
  if (note.isPalmMute) result.palmMute = true;
  if (note.harmonicType === at.model.HarmonicType.Natural)
    result.harmonic = true;
  return result;
}

/** Left-hand finger, 1 (index) to 4 (little); null for none or the thumb. */
function fingerOf(at: AT, note: Note): number | null {
  const finger = note.leftHandFinger;
  const { IndexFinger, LittleFinger } = at.model.Fingers;
  return finger >= IndexFinger && finger <= LittleFinger
    ? finger - IndexFinger + 1
    : null;
}

/** File extensions of Guitar Pro files. */
export const GUITAR_PRO_EXTENSION = /\.(gp|gp3|gp4|gp5|gpx|gtp)$/i;

/**
 * Whether bytes start like a Guitar Pro 3–5 file ("FICHIER GUITAR PRO" after a length byte) or
 * Guitar Pro 6 (.gpx, "BCFZ" or "BCFS"). Guitar Pro 7 and 8 files are ZIP archives: tell them
 * from .mxl by what's inside (see read-score.ts).
 */
export function hasGuitarProHeader(bytes: Uint8Array): boolean {
  const ascii = (from: number, length: number) =>
    String.fromCharCode(...bytes.subarray(from, from + length));
  const magic = ascii(0, 4);
  if (magic === "BCFZ" || magic === "BCFS") return true;
  return /^(FICHIER GUITAR PRO|CLIPBOARD GUITAR PRO|FICHIER GUITARE PRO)/.test(
    ascii(1, 24),
  );
}
