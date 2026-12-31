import type { ChordAnalysis } from "@practice-lab/protocol";
import {
  chordChart,
  type ChartBar,
  type ChordKey,
} from "../recordings/chord-beats";

/**
 * A song's map from lab.media.analyze (Song Studio, docs/plans/song-studio.md): the chart's bars grouped
 * into sections (intro, verse, chorus, bridge, outro), each section's repeating chord loop, and the
 * progression that runs through the whole song.
 *
 * 1. Every bar gets a fingerprint: its chord on each beat, its pitch classes and how loud it is.
 * 2. Sections are found by dynamic programming over the bars. A section scores well when its bars repeat
 *    at a loop length (1, 2 or 4 bars); a pair of bars that don't match costs, so a verse and a chorus
 *    with different chords split where they meet. Lengths of 4, 8 and 16 bars are preferred.
 * 3. Sections that start the same way get the same letter; the letters are named by position, how often
 *    they come back and how loud they are (the loudest that comes back most is the chorus).
 * 4. Each section's loop is its shortest repeating run of bars; the song's progression is the loop heard
 *    in most bars, and the form is the list of section names.
 */

export interface SongSection {
  /** "Intro", "Verse", "Chorus", "Bridge", "Outro", or "Section C". */
  label: string;
  /** Sections with the same letter have the same music. */
  letter: string;
  /** Seconds in the file. */
  start: number;
  end: number;
  /** Index of its first bar in `bars`, and how many bars. */
  bar: number;
  bars: number;
  /** The loop: one chord symbol list per bar ("C", "Am G"), repeated `repeats` times (may end part way). */
  loop: string[];
  repeats: number;
  /** "| C | G | Am | F | ×2". */
  text: string;
  /** The loop in Roman numerals in the song's key: "I V vi IV". */
  numerals: string;
}

export interface SongMap {
  key: ChordKey | null;
  tempo: number;
  beatsPerBar: 4;
  bars: ChartBar[];
  sections: SongSection[];
  /** "Intro Verse Chorus Verse Chorus Outro". */
  form: string;
  /** The loop heard in the most bars: chords, numerals and how many bars it covers. */
  progression: {
    loop: string[];
    text: string;
    numerals: string;
    bars: number;
  } | null;
  /** The whole song as text, a section a block: "Verse (8 bars)\n| Am | F | C | G | ×2". */
  text: string;
}

interface BarPrint {
  /** Per beat: "root:third-family" or "" for no chord. */
  beats: string[];
  chroma: number[];
  energy: number;
}

function family(quality: string) {
  if (quality.startsWith("m7b5") || quality.startsWith("dim")) return "d";
  if (quality.startsWith("m") && !quality.startsWith("maj")) return "m";
  if (quality.includes("sus")) return "s";
  return "M";
}

function cosine(a: number[], b: number[]) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! ** 2;
    nb += b[i]! ** 2;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/** How alike two bars are, 0–1. */
function similarity(a: BarPrint, b: BarPrint, loudest: number) {
  let same = 0;
  for (let i = 0; i < 4; i++) if (a.beats[i] === b.beats[i]) same++;
  const louder = Math.max(a.energy, b.energy, 1e-6);
  const energy =
    1 -
    Math.min(
      1,
      Math.abs(a.energy - b.energy) / Math.max(louder, loudest * 0.25),
    );
  return 0.55 * (same / 4) + 0.3 * cosine(a.chroma, b.chroma) + 0.15 * energy;
}

/** A pair of bars a loop apart scores above this when it repeats. */
const MATCH = 0.72;
/** The price of starting a section. */
const SECTION = 0.9;
const LENGTHS = [2, 4, 6, 8, 12, 16];
const PRIOR: Record<number, number> = { 4: 0.5, 8: 0.6, 16: 0.5, 12: -0.2 };
const PERIODS = [1, 2, 4];

/** How well bars [a, b) hold together as one section: matched pairs a loop apart, less mismatched ones. */
function cohesion(sim: number[][], a: number, b: number) {
  const n = b - a;
  let best = n <= 4 ? 0 : -Infinity;
  for (const p of PERIODS) {
    if (p >= n) continue;
    let sum = 0;
    for (let i = a; i + p < b; i++) sum += sim[i]![i + p]! - MATCH;
    // A run of 4 or fewer bars may be one statement of its loop: it needn't repeat inside.
    if (n <= 4 && p === 4) continue;
    best = Math.max(best, sum);
  }
  return best === -Infinity ? 0 : best;
}

/** How much the loudness changes at bar `a` (two bars either side), 0–1: a section often starts there. */
function jump(prints: BarPrint[], a: number) {
  if (a <= 0 || a >= prints.length) return 0;
  const mean = (from: number, to: number) => {
    let e = 0;
    let c = 0;
    for (let i = Math.max(0, from); i < Math.min(prints.length, to); i++) {
      e += prints[i]!.energy;
      c++;
    }
    return c ? e / c : 0;
  };
  const before = mean(a - 2, a);
  const after = mean(a, a + 2);
  const ratio =
    Math.max(before, after) / Math.max(1e-6, Math.min(before, after));
  return Math.min(1, Math.log(ratio) / Math.log(1.35));
}

/** The reward for a section starting where the loudness changes. */
const JUMP = 1.2;

function segment(
  sim: number[][],
  count: number,
  prints: BarPrint[],
): [number, number][] {
  const score = new Float64Array(count + 1).fill(-Infinity);
  const from = new Int32Array(count + 1).fill(-1);
  score[0] = 0;
  for (let b = 1; b <= count; b++)
    for (let a = 0; a < b; a++) {
      if (score[a] === -Infinity) continue;
      const n = b - a;
      // Any length at either end (a pickup, a ringing last bar), the usual lengths in between.
      if (!LENGTHS.includes(n) && a !== 0 && b !== count) continue;
      if (n > 16) continue;
      const s =
        score[a]! +
        cohesion(sim, a, b) +
        (PRIOR[n] ?? 0) -
        SECTION +
        JUMP * jump(prints, a);
      if (s > score[b]!) {
        score[b] = s;
        from[b] = a;
      }
    }
  const spans: [number, number][] = [];
  for (let b = count; b > 0; b = from[b]!) spans.unshift([from[b]!, b]);
  return spans;
}

/** How alike two sections are: their bars compared from the start, as far as the shorter one goes. */
function sectionSimilarity(
  sim: number[][],
  a: [number, number],
  b: [number, number],
) {
  const n = Math.min(a[1] - a[0], b[1] - b[0], 8);
  let sum = 0;
  for (let t = 0; t < n; t++) sum += sim[a[0] + t]![b[0] + t]!;
  return n ? sum / n : 0;
}

const MAJOR_DEGREES = [
  "I",
  "bII",
  "II",
  "bIII",
  "III",
  "IV",
  "#IV",
  "V",
  "bVI",
  "VI",
  "bVII",
  "VII",
];
const MINOR_DEGREES = [
  "I",
  "bII",
  "II",
  "III",
  "#III",
  "IV",
  "#IV",
  "V",
  "VI",
  "#VI",
  "VII",
  "#VII",
];

/** A chord symbol as a Roman numeral in the key: "Am" in C → "vi", "G7" → "V7", "Bb" in C → "bVII". */
export function romanNumeral(symbol: string, key: ChordKey | null): string {
  const match = /^([A-G])([b#]?)([^/]*)(?:\/([A-G][b#]?))?$/.exec(symbol);
  if (!match || !key) return symbol;
  const letter = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[match[1] as "C"];
  const root =
    (letter + (match[2] === "#" ? 1 : match[2] === "b" ? 11 : 0)) % 12;
  const quality = match[3] ?? "";
  const step = (root - key.tonic + 12) % 12;
  // Degrees from the tonic; in minor the natural minor's steps take no accidental (VI, VII, III).
  const degree = (key.mode === "major" ? MAJOR_DEGREES : MINOR_DEGREES)[step]!;
  const fam = family(quality);
  let text = fam === "m" || fam === "d" ? degree.toLowerCase() : degree;
  if (quality.startsWith("m7b5")) text += "ø7";
  else if (quality === "dim7") text += "°7";
  else if (quality.startsWith("dim")) text += "°";
  else if (quality === "m7") text += "7";
  else if (quality === "maj7") text += "maj7";
  else if (quality === "7") text += "7";
  else if (quality) text += quality.replace(/^m(?!aj)/, "");
  return text;
}

function loopOf(bars: string[]): { loop: string[]; repeats: number } {
  for (const p of [1, 2, 4, 8]) {
    if (p > bars.length) break;
    if (p === bars.length) return { loop: bars, repeats: 1 };
    let same = 0;
    let pairs = 0;
    for (let i = p; i < bars.length; i++) {
      pairs++;
      if (bars[i] === bars[i - p]) same++;
    }
    if (pairs && same / pairs >= 0.75)
      return { loop: bars.slice(0, p), repeats: bars.length / p };
  }
  return { loop: bars, repeats: 1 };
}

const barText = (bar: ChartBar) => bar.chords.map((c) => c.text).join(" ");

function loopText(loop: string[], repeats: number) {
  const r = Math.round(repeats * 4) / 4;
  return `| ${loop.join(" | ")} |${r > 1 ? ` ×${Number.isInteger(r) ? r : r.toFixed(1)}` : ""}`;
}

/**
 * A song's sections, loops and overall progression from lab.media.analyze's result (see the file
 * comment). `transpose` names everything that many semitones higher, as chordChart does.
 */
export function songMap(
  analysis: ChordAnalysis,
  options: { transpose?: number } = {},
): SongMap {
  const chart = chordChart(analysis, options);
  const shift = ((Math.round(options.transpose ?? 0) % 12) + 12) % 12;
  const bars = chart.bars;
  const n = analysis.beats.length;
  const prints: BarPrint[] = bars.map((bar) => {
    const chroma = new Array<number>(12).fill(0);
    let energy = 0;
    let count = 0;
    for (let i = bar.beat; i < Math.min(n, bar.beat + 4); i++) {
      const e = analysis.energy[i] ?? 0;
      const c = analysis.chroma[i];
      if (!c) continue;
      for (let p = 0; p < 12; p++) chroma[(p + shift) % 12]! += c[p]! * e;
      energy += e;
      count++;
    }
    const names =
      bar.chords.length === 2
        ? [bar.chords[0]!, bar.chords[0]!, bar.chords[1]!, bar.chords[1]!]
        : [bar.chords[0]!, bar.chords[0]!, bar.chords[0]!, bar.chords[0]!];
    return {
      beats: names.map((c) => {
        const m = /^([A-G][b#]?)([^/]*)/.exec(c.text);
        return m ? `${m[1]}:${family(m[2] ?? "")}` : "";
      }),
      chroma,
      energy: count ? energy / count : 0,
    };
  });
  const loudest = Math.max(0, ...prints.map((p) => p.energy));
  const sim = prints.map((a) => prints.map((b) => similarity(a, b, loudest)));
  const spans = bars.length ? segment(sim, bars.length, prints) : [];

  // Letters: a section gets the letter of the first earlier one it matches.
  const letters: number[] = [];
  spans.forEach((span, i) => {
    let letter = -1;
    let best = 0.78;
    for (let j = 0; j < i; j++) {
      const s = sectionSimilarity(sim, spans[j]!, span);
      if (s > best) {
        best = s;
        letter = letters[j]!;
      }
    }
    letters.push(letter >= 0 ? letter : Math.max(-1, ...letters) + 1);
  });

  // A short, quieter opening that plays the next section's chords (no tune yet) is still the intro.
  const barsLoud = (a: number, b: number) => {
    let e = 0;
    for (let i = a; i < b; i++) e += prints[i]!.energy;
    return b > a ? e / (b - a) : 0;
  };
  if (
    spans.length > 2 &&
    spans[0]![1] - spans[0]![0] <= 4 &&
    letters.indexOf(letters[0]!, 1) > 0 &&
    barsLoud(spans[0]![0], spans[0]![1]) <
      0.9 * barsLoud(spans[1]![0], spans[1]![1])
  )
    letters[0] = Math.max(...letters) + 1;

  // Names by position, how often a letter comes back, and loudness.
  const groups = new Map<number, number[]>();
  letters.forEach((l, i) => groups.set(l, [...(groups.get(l) ?? []), i]));
  const loud = (l: number) => {
    const idx = groups.get(l)!;
    let e = 0;
    let c = 0;
    for (const i of idx)
      for (let b = spans[i]![0]; b < spans[i]![1]; b++) {
        e += prints[b]!.energy;
        c++;
      }
    return c ? e / c : 0;
  };
  const names = new Map<number, string>();
  const last = spans.length - 1;
  if (
    spans.length > 2 &&
    groups.get(letters[0]!)!.length === 1 &&
    spans[0]![1] - spans[0]![0] <= 8
  )
    names.set(letters[0]!, "Intro");
  if (
    spans.length > 2 &&
    groups.get(letters[last]!)!.length === 1 &&
    !names.has(letters[last]!)
  )
    names.set(letters[last]!, "Outro");
  // The chorus is the loudest of what's left (if clearly louder than the first), the verse the first heard.
  const first = (l: number) => groups.get(l)![0]!;
  const middle = [...groups.keys()]
    .filter((l) => !names.has(l))
    .sort((a, b) => first(a) - first(b));
  if (middle.length === 1) names.set(middle[0]!, "Verse");
  else if (middle.length > 1) {
    const verse = middle[0]!;
    const chorus = middle
      .slice(1)
      .reduce((a, b) => (loud(b) > loud(a) ? b : a));
    if (loud(chorus) >= loud(verse) * 0.97 || groups.get(chorus)!.length > 1) {
      names.set(verse, "Verse");
      names.set(chorus, "Chorus");
    } else {
      names.set(verse, "Chorus");
      names.set(chorus, "Verse");
    }
  }
  for (const l of groups.keys())
    if (!names.has(l)) {
      const idx = groups.get(l)!;
      names.set(
        l,
        idx.length === 1 && idx[0] !== 0 && idx[0] !== last
          ? "Bridge"
          : `Section ${String.fromCharCode(65 + l)}`,
      );
    }
  // Two different letters both named Bridge: the later ones are sections of their own.
  const used = new Set<string>();
  for (const l of [...groups.keys()].sort(
    (a, b) => groups.get(a)![0]! - groups.get(b)![0]!,
  )) {
    const name = names.get(l)!;
    if (used.has(name)) names.set(l, `Section ${String.fromCharCode(65 + l)}`);
    used.add(names.get(l)!);
  }

  const endOf = (bar: number) =>
    bars[bar + 1]?.time ??
    analysis.beats[Math.min(n - 1, bars[bar]!.beat + 4)] ??
    analysis.end ??
    bars[bar]!.time;
  const key = chart.key;
  const sections: SongSection[] = spans.map(([a, b], i) => {
    const texts = bars.slice(a, b).map(barText);
    const { loop, repeats } = loopOf(texts);
    const numerals = loop
      .map((bar) =>
        bar
          .split(" ")
          .map((c) => (c === "N.C." ? c : romanNumeral(c, key)))
          .join(" "),
      )
      .join(" | ");
    return {
      label: names.get(letters[i]!)!,
      letter: String.fromCharCode(65 + letters[i]!),
      start: bars[a]!.time,
      end: endOf(b - 1),
      bar: a,
      bars: b - a,
      loop,
      repeats: Math.round(repeats * 100) / 100,
      text: loopText(loop, repeats),
      numerals,
    };
  });

  // The song's progression: the loop heard in the most bars (sections with the same loop add up).
  const cover = new Map<string, { loop: string[]; bars: number }>();
  for (const s of sections) {
    if (s.loop.every((b) => b === "N.C.")) continue;
    const k = s.loop.join("|");
    const entry = cover.get(k) ?? { loop: s.loop, bars: 0 };
    entry.bars += s.bars;
    cover.set(k, entry);
  }
  let progression: SongMap["progression"] = null;
  for (const entry of cover.values())
    if (!progression || entry.bars > progression.bars)
      progression = {
        loop: entry.loop,
        bars: entry.bars,
        text: loopText(entry.loop, 1),
        numerals: entry.loop
          .map((bar) =>
            bar
              .split(" ")
              .map((c) => (c === "N.C." ? c : romanNumeral(c, key)))
              .join(" "),
          )
          .join(" | "),
      };

  const text = sections
    .map(
      (s) => `${s.label} (${s.bars} bar${s.bars === 1 ? "" : "s"})\n${s.text}`,
    )
    .join("\n\n");
  return {
    key,
    tempo: chart.tempo,
    beatsPerBar: 4,
    bars,
    sections,
    form: sections.map((s) => s.label).join(" "),
    progression,
    text,
  };
}
