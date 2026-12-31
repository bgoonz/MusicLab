import {
  keyFromFifths,
  type Clef,
  type MelodyInput,
  type MelodyNote,
  type Meter,
} from "./passage";

/**
 * Read the melody of a MusicXML score (partwise, as MuseScore, Sibelius, Finale and Dorico export
 * it): the first part, its first staff and voice, the top note of chords, ties joined, grace and
 * cue notes skipped, repeats played once. For a choice of part or bars, the app's passage picker
 * (`lab.excerpt`) reads the whole score. Pure, so it's unit-tested.
 */

export interface MusicXmlMelody extends MelodyInput {
  composer?: string;
  dropped: string[];
}

interface Node {
  name: string;
  attrs: Record<string, string>;
  children: Node[];
  text: string;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, e: string) => {
    if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? whole;
    const code =
      e[1] === "x" || e[1] === "X"
        ? parseInt(e.slice(2), 16)
        : parseInt(e.slice(1), 10);
    // Past U+10FFFF isn't a character (fromCodePoint would throw): keep the text as written.
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

/** A small XML reader: elements, attributes and text. */
function parseXml(source: string): Node {
  const root: Node = { name: "#root", attrs: {}, children: [], text: "" };
  const stack = [root];
  const tag =
    /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][^>]*>|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = tag.exec(source))) {
    const top = stack.at(-1)!;
    if (m[6] !== undefined) {
      top.text += decode(m[6]);
      continue;
    }
    if (m[1] !== undefined) {
      top.text += m[1];
      continue;
    }
    if (!m[3]) continue;
    if (m[2]) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of (m[4] ?? "").matchAll(
      /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
    ))
      attrs[a[1]!] = decode(a[2] ?? a[3] ?? "");
    const node: Node = { name: m[3], attrs, children: [], text: "" };
    top.children.push(node);
    if (!m[5]) stack.push(node);
  }
  return root;
}

const child = (n: Node | undefined, name: string) =>
  n?.children.find((c) => c.name === name);
const kids = (n: Node | undefined, name: string) =>
  n?.children.filter((c) => c.name === name) ?? [];
const text = (n: Node | undefined, name: string) => child(n, name)?.text.trim();
const num = (n: Node | undefined, name: string) => {
  const t = text(n, name);
  return t === undefined || t === "" ? null : Number(t);
};

const BEAT_UNITS: Record<string, number> = {
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 0.5,
  "16th": 0.25,
  "32nd": 0.125,
};

/** Quarter notes a minute: from `<sound tempo>`, else from the printed mark ("dotted quarter = 60" is 90). */
function tempoOf(el: Node): number | null {
  const sound = el.name === "sound" ? el : child(el, "sound");
  const marked = Number(sound?.attrs.tempo);
  if (marked > 0) return marked;
  for (const type of kids(el, "direction-type")) {
    const mark = child(type, "metronome");
    const unit = BEAT_UNITS[text(mark, "beat-unit") ?? ""];
    const perMinute = num(mark, "per-minute");
    if (unit && perMinute !== null && perMinute > 0)
      return perMinute * unit * (child(mark, "beat-unit-dot") ? 1.5 : 1);
  }
  return null;
}

/**
 * The measures (by index) of every ending that another follows: played once, a tune goes straight to its
 * last ending, as in the ABC reader.
 */
function skippedEndings(measures: Node[]): Set<number> {
  const endings: { first: number; last: number; number: number }[] = [];
  let open = false;
  measures.forEach((measure, i) => {
    if (open) endings.at(-1)!.last = i;
    for (const ending of kids(measure, "barline").flatMap((b) =>
      kids(b, "ending"),
    )) {
      const starts = ending.attrs.type === "start";
      // One left without its end stops where the next begins.
      if (starts && open && endings.at(-1)!.first < i)
        endings.at(-1)!.last = i - 1;
      open = starts;
      if (open)
        endings.push({
          first: i,
          last: i,
          number: parseInt(ending.attrs.number ?? "", 10),
        });
    }
  });
  const skipped = new Set<number>();
  endings.forEach((ending, k) => {
    const after = endings[k + 1];
    if (
      after &&
      after.first === ending.last + 1 &&
      after.number > ending.number
    )
      for (let i = ending.first; i <= ending.last; i++) skipped.add(i);
  });
  return skipped;
}

const STEP: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

export function parseMusicXml(source: string): MusicXmlMelody {
  const doc = parseXml(source);
  const score = doc.children.find((c) => c.name === "score-partwise");
  if (!score) {
    if (doc.children.some((c) => c.name === "score-timewise"))
      throw new Error(
        "This MusicXML is written bar by bar (timewise); export it again as a normal (partwise) MusicXML file.",
      );
    throw new Error("This isn't a MusicXML score.");
  }
  const parts = kids(score, "part");
  if (!parts.length) throw new Error("This MusicXML score has no parts.");
  const part = parts[0]!;
  const dropped = new Set<string>();
  if (parts.length > 1)
    dropped.add(
      "other parts (only the first is read; use Import score or tab in the Music menu to pick one)",
    );
  const partName = kids(child(score, "part-list"), "score-part")
    .find((p) => p.attrs.id === part.attrs.id)
    ?.children.find((c) => c.name === "part-name")
    ?.text.trim();
  const title =
    text(child(score, "work"), "work-title") ||
    text(score, "movement-title") ||
    kids(score, "credit")
      .map((c) => text(c, "credit-words"))
      .find(Boolean) ||
    "Untitled";
  const composer = kids(child(score, "identification"), "creator")
    .find((c) => c.attrs.type === "composer")
    ?.text.trim();

  let divisions = 1;
  let meter: Meter | null = null;
  let fifths: number | null = null;
  let minor = false;
  let clef: Clef | null = null;
  let tempo: number | null = null;
  // G-4: a transposing part (a B♭ clarinet's is written a whole step above how it sounds).
  let transpose: number | null = null;
  // The octaves a clef with a small 8 adds (guitar and tenor: -1). The file gives those notes as they sound.
  let clefOctave = 0;
  let staffWanted = "1";
  let voiceWanted: string | null = null;
  const notes: MelodyNote[] = [];
  const barStarts: number[] = [];
  let measureStart = 0;
  let open: MelodyNote | null = null; // a note waiting for its tie to end
  // The pitches tied on from `open`'s chord: a chord written bottom note first has its top note
  // tied too, so the next chord's bottom note (which no longer matches open.midi) still continues it.
  let openPitches = new Set<number>();

  const measures = kids(part, "measure");
  const skipped = skippedEndings(measures);
  for (const [index, measure] of measures.entries()) {
    const skip = skipped.has(index);
    if (skip) dropped.add("repeats (played once)");
    else barStarts.push(measureStart);
    let cursor = 0; // divisions from the measure's start
    let longest = 0;
    let lastStart = 0;
    // A skipped ending can still change how the bars after it are written.
    for (const el of skip ? kids(measure, "attributes") : measure.children) {
      if (el.name === "attributes") {
        divisions = num(el, "divisions") ?? divisions;
        const time = child(el, "time");
        if (time && !meter) {
          // 3/8 + 2/8 is written as two pairs: counted together, in the shorter of their units.
          const units = kids(time, "beat-type").map((n) => Number(n.text));
          const unit = Math.max(...units);
          const beats = kids(time, "beats").reduce(
            (sum, n, i) =>
              sum +
              n.text.split("+").reduce((s, part) => s + Number(part), 0) *
                (unit / units[i]!),
            0,
          );
          if (beats >= 1 && beats <= 32 && [1, 2, 4, 8, 16, 32].includes(unit))
            meter = { beats, unit: unit as Meter["unit"] };
        } else if (time && meter)
          dropped.add("meter changes (the first meter is kept)");
        const key = child(el, "key");
        if (key && fifths === null) {
          fifths = num(key, "fifths") ?? 0;
          minor = text(key, "mode") === "minor";
        } else if (
          key &&
          fifths !== null &&
          (num(key, "fifths") ?? 0) !== fifths
        )
          dropped.add("key changes (the first key is kept)");
        const shift = child(el, "transpose");
        const chromatic = num(shift, "chromatic");
        if (
          transpose === null &&
          chromatic !== null &&
          Number.isInteger(chromatic)
        )
          transpose =
            chromatic + 12 * Math.round(num(shift, "octave-change") ?? 0);
        const clefs = kids(el, "clef");
        if (clefs.length && !clef) {
          const c =
            clefs.find((x) => (x.attrs.number ?? "1") === "1") ?? clefs[0]!;
          staffWanted = c.attrs.number ?? "1";
          const sign = text(c, "sign");
          const line = num(c, "line");
          clefOctave = Math.round(num(c, "clef-octave-change") ?? 0);
          clef =
            sign === "F"
              ? "bass"
              : sign === "C"
                ? line === 4
                  ? "tenor"
                  : "alto"
                : sign === "percussion"
                  ? "percussion"
                  : "treble";
          if (clefs.length > 1)
            dropped.add("the lower staff (only the top staff is read)");
        }
      } else if (el.name === "direction" || el.name === "sound") {
        tempo ??= tempoOf(el);
      } else if (el.name === "backup") cursor -= num(el, "duration") ?? 0;
      else if (el.name === "forward") {
        // Silence with no rest written: it takes its time, at a bar's end too.
        cursor += num(el, "duration") ?? 0;
        longest = Math.max(longest, cursor);
      } else if (el.name === "note") {
        const duration = num(el, "duration") ?? 0;
        const isChord = !!child(el, "chord");
        if (child(el, "grace")) {
          dropped.add("grace notes");
          continue;
        }
        if (child(el, "cue")) {
          // Another player's notes aren't read, but they take their time.
          dropped.add("cue notes");
          if (!isChord) cursor += duration;
          longest = Math.max(longest, cursor);
          continue;
        }
        const start = isChord ? lastStart : cursor;
        if (!isChord) {
          lastStart = cursor;
          cursor += duration;
        }
        longest = Math.max(longest, cursor);
        const staff = text(el, "staff") ?? "1";
        const voice = text(el, "voice") ?? "1";
        if (staff !== staffWanted) continue;
        if (voiceWanted === null && !child(el, "rest")) voiceWanted = voice;
        if (voiceWanted !== null && voice !== voiceWanted) {
          dropped.add("other voices (only the first is read)");
          continue;
        }
        const pitch = child(el, "pitch");
        if (!pitch) continue; // a rest (or an unpitched note)
        const midi =
          ((num(pitch, "octave") ?? 4) + 1) * 12 +
          (STEP[text(pitch, "step") ?? "C"] ?? 0) +
          Math.round(num(pitch, "alter") ?? 0) -
          12 * clefOctave;
        const at = measureStart + start / divisions;
        const length = duration / divisions;
        const ties = kids(el, "tie").map((t) => t.attrs.type);
        if (isChord) {
          dropped.add("chords (the top note is kept)");
          const same = notes.at(-1);
          if (same && Math.abs(same.start - at) < 1e-6) {
            if (midi > same.midi) same.midi = midi;
            if (ties.includes("start")) {
              if (open !== same) openPitches = new Set();
              open = same;
              openPitches.add(midi);
            }
          }
          continue;
        }
        if (
          ties.includes("stop") &&
          open &&
          (open.midi === midi || openPitches.has(midi))
        ) {
          open.length += length;
          if (!ties.includes("start")) open = null;
          continue;
        }
        const note: MelodyNote = { start: at, length, midi };
        notes.push(note);
        open = ties.includes("start") ? note : null;
        openPitches = new Set(open ? [midi] : []);
      }
      if (el.name === "barline" && kids(el, "repeat").length)
        dropped.add("repeats (played once)");
    }
    if (skip) continue;
    measureStart +=
      Math.max(longest, 0) / divisions ||
      (meter ? (meter.beats * 4) / meter.unit : 4);
  }
  if (!notes.length)
    throw new Error("This MusicXML score has no notes in its first part.");
  const sounds = (transpose ?? 0) + 12 * clefOctave;
  return {
    title,
    composer,
    part: partName || "Melody",
    clef: clef ?? "treble",
    meter: meter ?? { beats: 4, unit: 4 },
    key: fifths === null ? null : keyFromFifths(fifths, minor),
    tempo,
    notes,
    barStarts,
    length: measureStart,
    ...(sounds ? { transpose: Math.max(-48, Math.min(48, sounds)) } : {}),
    dropped: [...dropped],
  };
}
