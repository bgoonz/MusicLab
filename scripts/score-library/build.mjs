// Builds the score library in apps/sandbox/public/scores/ from the files downloaded into it
// (Mutopia MIDI in midi/, OpenScore MusicXML in musicxml/) and the catalogue (catalog.mjs):
//   guitar → Guitar Pro 7 (.gp) and text tab (.txt); bass → 4-string Guitar Pro and tab;
//   line → one-staff MusicXML and ABC; piano → two-staff MusicXML; quartet → four-part MusicXML;
//   viola → the line an octave up in alto clef.
// Then writes manifest.json (what tools and the passage picker list) and CREDITS.md.
// Run: node scripts/score-library/build.mjs  (no network; it only reads and writes that folder).

import { readFileSync, writeFileSync, statSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as alphaTab from "@coderline/alphatab";
import { readMidi } from "./midi.mjs";
import {
  LICENSES,
  MUTOPIA_PIECES,
  OPENSCORE_LIEDER,
  mutopiaUrl,
} from "./catalog.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = join(ROOT, "apps/sandbox/public/scores");
const TPL = join(ROOT, "templates/sight-reading-listen.html");

/** Ticks per quarter in every file we write from (LilyPond's MIDI uses 384). */
const Q = 384;
const GRID = 48; // a 32nd note

// ---------------------------------------------------------------------------------------------
// Notes from MIDI

/** Onset groups ("slices") of one line: { start, len, pitches } with rests left as gaps. */
function slicesOf(notes) {
  const byStart = new Map();
  for (const n of notes) {
    if (!byStart.has(n.start)) byStart.set(n.start, []);
    byStart.get(n.start).push(n);
  }
  const starts = [...byStart.keys()].sort((a, b) => a - b);
  return starts.map((start, i) => {
    const group = byStart.get(start);
    const next = starts[i + 1] ?? Infinity;
    const end = Math.min(next, Math.max(...group.map((n) => n.end)));
    return {
      start,
      len: end - start,
      pitches: [...new Set(group.map((n) => n.pitch))].sort((a, b) => a - b),
    };
  });
}

/** Snap to the 32nd grid and drop grace notes (shorter than a 32nd after snapping). */
function cleanNotes(notes, scale) {
  return notes
    .map((n) => ({
      ...n,
      start: Math.round((n.start * scale) / GRID) * GRID,
      end: Math.round((n.end * scale) / GRID) * GRID,
    }))
    .filter((n) => n.end - n.start >= GRID);
}

function loadPiece(piece) {
  const midi = readMidi(
    new Uint8Array(readFileSync(join(OUT, "midi", `${piece.id}.mid`)))
  );
  const scale = Q / midi.division;
  const ts = midi.timeSigs[0] ?? { num: 4, den: 4 };
  const key = midi.keySigs[0] ?? { fifths: 0, minor: false };
  const tempo = midi.tempos[0]
    ? Math.round(60e6 / midi.tempos[0].usPerQuarter)
    : 100;
  const bar = (ts.num * 4 * Q) / ts.den;
  let tracks = midi.tracks
    .filter((t) => t.notes.length)
    .map((t) => cleanNotes(t.notes, scale));
  if (piece.track !== undefined) tracks = [tracks[piece.track]];
  if (piece.octave)
    tracks = tracks.map((t) =>
      t.map((n) => ({ ...n, pitch: n.pitch + 12 * piece.octave }))
    );
  const total = Math.max(...tracks.flat().map((n) => n.end));
  // A pickup: LilyPond's MIDI starts at the pickup, so a piece whose length isn't whole bars
  // starts that much into its first bar. Pad it with rests to a whole bar.
  // A pickup is only assumed when it puts more weight on the downbeats (bass notes, chords, long
  // notes) than starting the first bar at the first note does.
  const weight = (shift) =>
    slicesOf(tracks.flat()).reduce(
      (sum, s) =>
        sum +
        ((s.start + shift) % bar === 0
          ? s.pitches.length + s.len / Q + (s.pitches[0] < 55 ? 1 : 0)
          : 0),
      0
    );
  const candidate = total % bar ? bar - (total % bar) : 0;
  const pickup = candidate && weight(candidate) > weight(0) ? candidate : 0;
  tracks = tracks.map((t) =>
    t.map((n) => ({ ...n, start: n.start + pickup, end: n.end + pickup }))
  );
  if (piece.bars) {
    const cut = piece.bars * bar;
    tracks = tracks.map((t) =>
      t
        .filter((n) => n.start < cut)
        .map((n) => ({ ...n, end: Math.min(n.end, cut) }))
    );
  }
  const end =
    Math.ceil(Math.max(...tracks.flat().map((n) => n.end)) / bar) * bar;
  return { ts, key, tempo, bar, tracks, end, pickup };
}

// ---------------------------------------------------------------------------------------------
// Spelling

const STEPS = ["C", "D", "E", "F", "G", "A", "B"];
const STEP_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"];

function keyAlters(fifths) {
  const alters = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  if (fifths > 0) for (const s of SHARP_ORDER.slice(0, fifths)) alters[s] = 1;
  if (fifths < 0)
    for (const s of [...SHARP_ORDER].reverse().slice(0, -fifths))
      alters[s] = -1;
  return alters;
}

/** { step, alter, octave } for a MIDI pitch in a key: the key's own note, else a sharp or flat. */
function spell(pitch, key) {
  const alters = keyAlters(key.fifths);
  const pc = ((pitch % 12) + 12) % 12;
  const tonicPc = (((key.fifths * 7) % 12) + 12 + (key.minor ? 9 : 0)) % 12;
  const candidates = [];
  for (const step of STEPS)
    for (const alter of [-1, 0, 1])
      if ((STEP_PC[step] + alter + 12) % 12 === pc)
        candidates.push({ step, alter });
  const inKey = candidates.find((c) => alters[c.step] === c.alter);
  let pick = inKey;
  if (
    !pick &&
    key.minor &&
    (pc === (tonicPc + 11) % 12 || pc === (tonicPc + 9) % 12)
  ) {
    // Raised 7th and 6th of a minor key: raise the key's own step.
    pick = candidates.find((c) => c.alter === alters[c.step] + 1);
  }
  if (!pick)
    pick =
      candidates.find((c) => c.alter === (key.fifths < 0 ? -1 : 1)) ??
      candidates.find((c) => c.alter === 0) ??
      candidates[0];
  const octave = Math.floor((pitch - pick.alter) / 12) - 1;
  return { ...pick, octave };
}

// ---------------------------------------------------------------------------------------------
// Durations

const VALUES = [
  { ticks: 1536, type: "whole", tex: 1 },
  { ticks: 768, type: "half", tex: 2 },
  { ticks: 384, type: "quarter", tex: 4 },
  { ticks: 192, type: "eighth", tex: 8 },
  { ticks: 96, type: "16th", tex: 16 },
  { ticks: 48, type: "32nd", tex: 32 },
];

/** Split a length (ticks) into notated values (dotted where they fit), longest first. */
function splitLength(len) {
  const parts = [];
  while (len >= GRID) {
    const dotted = VALUES.find((v) => v.ticks * 1.5 <= len && v.ticks >= 96);
    const plain = VALUES.find((v) => v.ticks <= len);
    const v =
      dotted && dotted.ticks * 1.5 > plain.ticks
        ? { ...dotted, dots: 1, len: dotted.ticks * 1.5 }
        : { ...plain, dots: 0, len: plain.ticks };
    parts.push(v);
    len -= v.len;
  }
  return parts;
}

/** A line's slices cut at bar lines and with rests filled in: [{ start, len, pitches|null }] per bar. */
function barsOf(slices, bar, end) {
  const bars = [];
  for (let b = 0; b < end / bar; b++) bars.push([]);
  let cursor = 0;
  const push = (start, len, pitches, tieFrom, fretted) => {
    while (len > 0) {
      const b = Math.floor(start / bar);
      const room = (b + 1) * bar - start;
      const piece = Math.min(room, len);
      bars[b].push({ start, len: piece, pitches, tieFrom, fretted });
      tieFrom = pitches !== null;
      start += piece;
      len -= piece;
    }
  };
  for (const s of slices) {
    if (s.start > cursor) push(cursor, s.start - cursor, null, false);
    push(s.start, s.len, s.pitches, false, s.fretted);
    cursor = s.start + s.len;
  }
  if (end > cursor) push(cursor, end - cursor, null, false);
  return bars;
}

// ---------------------------------------------------------------------------------------------
// Fretting (guitar and bass)

const GUITAR = [40, 45, 50, 55, 59, 64]; // low E … high e
const BASS = [28, 33, 38, 43];

/** Each slice's notes on strings: DP over slices, keeping the hand near one position. */
function fret(slices, tuning) {
  const MAXF = 15;
  const options = (pitches) => {
    const out = [];
    const rec = (i, used, acc) => {
      if (i === pitches.length) return out.push(acc);
      for (let s = 0; s < tuning.length; s++) {
        const f = pitches[i] - tuning[s];
        if (f < 0 || f > MAXF || used & (1 << s)) continue;
        rec(i + 1, used | (1 << s), [
          ...acc,
          { pitch: pitches[i], string: s, fret: f },
        ]);
      }
    };
    rec(0, 0, []);
    return out;
  };
  const shape = (opt) => {
    const fretted = opt.filter((n) => n.fret > 0).map((n) => n.fret);
    const lo = fretted.length ? Math.min(...fretted) : 0;
    const hi = fretted.length ? Math.max(...fretted) : 0;
    const pos = fretted.length ? (lo + hi) / 2 : null;
    let cost = Math.max(0, hi - lo - 3) * 4 + hi * 0.15 + (hi > 12 ? 4 : 0);
    // Strings must go up with pitch: a chord on crossed strings is unplayable.
    const sorted = [...opt].sort((a, b) => a.pitch - b.pitch);
    for (let i = 1; i < sorted.length; i++)
      if (sorted[i].string < sorted[i - 1].string) cost += 50;
    return { cost, pos };
  };
  let states = [{ cost: 0, pos: 0, path: [] }];
  for (const slice of slices) {
    let opts = options(slice.pitches);
    if (!opts.length) {
      // Out of range: drop the lowest (or highest) notes until the rest fit.
      let ps = slice.pitches.filter(
        (p) => p >= tuning[0] && p <= tuning.at(-1) + MAXF
      );
      opts = options(ps);
      while (!opts.length && ps.length > 1) opts = options((ps = ps.slice(1)));
      if (!opts.length) opts = [[]];
    }
    const next = [];
    for (const st of states)
      for (const opt of opts) {
        const { cost, pos } = shape(opt);
        const move =
          pos === null || st.pos === null ? 0 : Math.abs(pos - st.pos);
        next.push({
          cost: st.cost + cost + move * 0.6,
          pos: pos ?? st.pos,
          path: [...st.path, opt],
        });
      }
    next.sort((a, b) => a.cost - b.cost);
    states = next.slice(0, 40);
  }
  return states[0].path;
}

// ---------------------------------------------------------------------------------------------
// Writers

const esc = (s) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Guitar Pro 7 bytes through alphaTex and alphaTab's exporter. */
function guitarPro(piece, song, fretted, tuning, bars) {
  const names = tuning
    .map((p) => `${STEPS_SHARP[p % 12]}${Math.floor(p / 12) - 1}`)
    .reverse();
  const lines = [];
  for (const barSlices of bars) {
    const beats = [];
    for (const s of barSlices) {
      const parts = splitLength(s.len);
      parts.forEach((v, i) => {
        const dur = `.${v.tex}${v.dots ? " {d}" : ""}`;
        if (!s.pitches) return beats.push(`r${dur}`);
        const tie = s.tieFrom || i > 0;
        const notes = s.fretted.map((n) =>
          tie
            ? `-.${tuning.length - n.string}`
            : `${n.fret}.${tuning.length - n.string}`
        );
        beats.push(
          notes.length === 1
            ? notes[0] + dur
            : notes.length
            ? `(${notes.join(" ")})${dur}`
            : `r${dur}`
        );
      });
    }
    lines.push(beats.join(" "));
  }
  const tex = [
    `\\title "${piece.title.replace(/"/g, "'")}"`,
    `\\artist "${piece.composer.replace(/"/g, "'")}"`,
    `\\tempo ${song.tempo}`,
    ".",
    `\\track "${piece.instrument === "bass" ? "Bass" : "Guitar"}"`,
    "\\staff {score tabs}",
    `\\tuning (${names.join(" ")})`,
    `\\ts (${song.ts.num} ${song.ts.den})`,
    lines.join(" |\n") + " |",
  ].join("\n");
  const settings = new alphaTab.Settings();
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(tex, settings);
  const score = importer.readScore();
  return new alphaTab.exporter.Gp7Exporter().export(score, settings);
}
const STEPS_SHARP = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

/** Text tab, one column per grid step, read back by apps/web/src/excerpts/text-tab.ts. */
function textTab(piece, song, bars, tuning, grid) {
  const names =
    tuning.length === 6 ? ["E", "A", "D", "G", "B", "e"] : ["E", "A", "D", "G"];
  const width = 3;
  const slotsPerBar = song.bar / grid;
  const barText = (barSlices) => {
    // Two dashes before each slot's place, and two more per bar: the reader leaves out up to two
    // dashes of padding before a bar's first note (text-tab.ts), so this keeps every bar exact.
    const rows = tuning.map(() => Array(slotsPerBar * width + 2).fill("-"));
    for (const s of barSlices) {
      if (!s.pitches || s.tieFrom) continue;
      const slot = ((s.start % song.bar) / grid) * width;
      for (const n of s.fretted) {
        const txt = String(n.fret);
        for (let i = 0; i < txt.length; i++)
          rows[n.string][slot + 2 + i] = txt[i];
      }
    }
    return rows.map((r) => r.join(""));
  };
  const perLine = Math.max(
    1,
    Math.min(4, Math.floor(76 / (slotsPerBar * width + 3)))
  );
  const out = [
    `${piece.title}`,
    `${piece.composer}`,
    `Time: ${song.ts.num}/${song.ts.den}`,
    `Tempo: ${song.tempo}`,
    piece.instrument === "bass"
      ? "Tuning: standard bass (E A D G)"
      : "Tuning: standard (E A D G B E)",
    `Source: ${piece.credit}`,
    "",
  ];
  for (let b = 0; b < bars.length; b += perLine) {
    const group = bars.slice(b, b + perLine).map(barText);
    for (let s = tuning.length - 1; s >= 0; s--)
      out.push(`${names[s]}|${group.map((g) => g[s]).join("|")}|`);
    out.push("");
  }
  return out.join("\n");
}

/** MusicXML for staves: [{ clef, bars }], one part per entry of `parts` ([{ name, staves }]). */
function musicXml(piece, song, parts) {
  const divisions = Q / GRID; // 8 per quarter: a 32nd is 1
  const typeOf = (v) => v.type;
  const keyMode = song.key.minor ? "minor" : "major";
  const clefXml = (clef, number) => {
    const [sign, line, octave] = {
      treble: ["G", 2],
      bass: ["F", 4],
      alto: ["C", 3],
      tenor: ["C", 4],
      "treble-8": ["G", 2, -1],
    }[clef];
    return `<clef${
      number ? ` number="${number}"` : ""
    }><sign>${sign}</sign><line>${line}</line>${
      octave ? `<clef-octave-change>${octave}</clef-octave-change>` : ""
    }</clef>`;
  };
  const partList = parts
    .map(
      (p, i) =>
        `<score-part id="P${i + 1}"><part-name>${esc(
          p.name
        )}</part-name></score-part>`
    )
    .join("");
  const partXml = parts.map((p, pi) => {
    const nBars = p.staves[0].bars.length;
    const measures = [];
    for (let b = 0; b < nBars; b++) {
      let m = `<measure number="${b + 1}">`;
      if (b === 0) {
        m += `<attributes><divisions>${divisions}</divisions><key><fifths>${song.key.fifths}</fifths><mode>${keyMode}</mode></key><time><beats>${song.ts.num}</beats><beat-type>${song.ts.den}</beat-type></time>`;
        if (p.staves.length > 1) m += `<staves>${p.staves.length}</staves>`;
        m += p.staves
          .map((st, si) => clefXml(st.clef, p.staves.length > 1 ? si + 1 : 0))
          .join("");
        m += `</attributes>`;
        if (pi === 0)
          m += `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${song.tempo}</per-minute></metronome></direction-type><sound tempo="${song.tempo}"/></direction>`;
      }
      p.staves.forEach((st, si) => {
        if (si > 0)
          m += `<backup><duration>${song.bar / GRID}</duration></backup>`;
        const accidentals = {};
        for (const s of st.bars[b]) {
          splitLength(s.len).forEach((v, i) => {
            const dur = v.len / GRID;
            const staff = p.staves.length > 1 ? `<staff>${si + 1}</staff>` : "";
            const dots = v.dots ? "<dot/>" : "";
            if (!s.pitches) {
              m += `<note><rest/><duration>${dur}</duration><voice>${
                si + 1
              }</voice><type>${typeOf(v)}</type>${dots}${staff}</note>`;
              return;
            }
            const tieStart = i < splitLength(s.len).length - 1 || s.tieNext;
            const tieStop = i > 0 || s.tieFrom;
            s.pitches.forEach((pitch, ni) => {
              const sp = spell(pitch, song.key);
              const keyAlter = keyAlters(song.key.fifths)[sp.step];
              const k = `${sp.step}${sp.octave}`;
              const current = accidentals[k] ?? keyAlter;
              let acc = "";
              if (!tieStop && current !== sp.alter) {
                acc = `<accidental>${
                  { "-1": "flat", 0: "natural", 1: "sharp" }[sp.alter]
                }</accidental>`;
                accidentals[k] = sp.alter;
              }
              const ties =
                (tieStop ? `<tie type="stop"/>` : "") +
                (tieStart ? `<tie type="start"/>` : "");
              const tied =
                (tieStop ? `<tied type="stop"/>` : "") +
                (tieStart ? `<tied type="start"/>` : "");
              m += `<note>${ni > 0 ? "<chord/>" : ""}<pitch><step>${
                sp.step
              }</step>${sp.alter ? `<alter>${sp.alter}</alter>` : ""}<octave>${
                sp.octave
              }</octave></pitch><duration>${dur}</duration>${ties}<voice>${
                si + 1
              }</voice><type>${typeOf(v)}</type>${dots}${acc}${staff}${
                tied ? `<notations>${tied}</notations>` : ""
              }</note>`;
            });
          });
        }
      });
      if (b === nBars - 1)
        m += `<barline location="right"><bar-style>light-heavy</bar-style></barline>`;
      measures.push(m + "</measure>");
    }
    return `<part id="P${pi + 1}">${measures.join("\n")}</part>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
<work><work-title>${esc(piece.title)}</work-title></work>
<identification><creator type="composer">${esc(
    piece.composer
  )}</creator><rights>${esc(
    piece.rights
  )}</rights><encoding><software>Practice Lab score library (scripts/score-library/build.mjs)</software></encoding><source>${esc(
    piece.sourceUrl
  )}</source></identification>
<part-list>${partList}</part-list>
${partXml.join("\n")}
</score-partwise>
`;
}

/** ABC for one line (L:1/16, so every length is a whole number of 16ths, or a /2 for 32nds). */
function abc(piece, song, bars, clef) {
  const keyName = (() => {
    const majors = [
      "Cb",
      "Gb",
      "Db",
      "Ab",
      "Eb",
      "Bb",
      "F",
      "C",
      "G",
      "D",
      "A",
      "E",
      "B",
      "F#",
      "C#",
    ];
    const minors = [
      "Ab",
      "Eb",
      "Bb",
      "F",
      "C",
      "G",
      "D",
      "A",
      "E",
      "B",
      "F#",
      "C#",
      "G#",
      "D#",
      "A#",
    ];
    return song.key.minor
      ? `${minors[song.key.fifths + 7]}m`
      : majors[song.key.fifths + 7];
  })();
  const name = (sp) => {
    let letter = sp.octave >= 5 ? sp.step.toLowerCase() : sp.step;
    if (sp.octave >= 6) letter += "'".repeat(sp.octave - 5);
    if (sp.octave <= 3) letter += ",".repeat(4 - sp.octave);
    return letter;
  };
  const len = (ticks) => {
    const n = ticks / 96;
    return n === 1
      ? ""
      : Number.isInteger(n)
      ? String(n)
      : n === 0.5
      ? "/"
      : `${ticks / 48}/2`;
  };
  const out = [];
  bars.forEach((barSlices) => {
    const accidentals = {};
    let text = "";
    for (const s of barSlices) {
      if (!s.pitches) {
        text += `z${len(s.len)} `;
        continue;
      }
      const notes = s.pitches.map((pitch) => {
        const sp = spell(pitch, song.key);
        const k = `${sp.step}${sp.octave}`;
        const current = accidentals[k] ?? keyAlters(song.key.fifths)[sp.step];
        let acc = "";
        if (current !== sp.alter) {
          acc = { "-1": "_", 0: "=", 1: "^" }[sp.alter];
          accidentals[k] = sp.alter;
        }
        return acc + name(sp);
      });
      const l = len(s.len);
      const chord =
        notes.length === 1
          ? notes[0] + l
          : `[${notes.map((n) => n + l).join("")}]`;
      text += chord + (s.tieNext ? "-" : "") + " ";
    }
    out.push(text.trim());
  });
  const lines = [];
  for (let i = 0; i < out.length; i += 4)
    lines.push(
      out.slice(i, i + 4).join(" | ") + (i + 4 >= out.length ? " |]" : " |")
    );
  return [
    "X:1",
    `T:${piece.title}`,
    `C:${piece.composer}`,
    `S:${piece.credit}`,
    `M:${song.ts.num}/${song.ts.den}`,
    "L:1/16",
    `Q:1/4=${song.tempo}`,
    `K:${keyName}${clef && clef !== "treble" ? ` clef=${clef}` : ""}`,
    ...lines,
    "",
  ].join("\n");
}

/** Mark slices that carry over into the next bar (tieNext) from barsOf's tieFrom flags. */
function linkTies(bars) {
  const flat = bars.flat();
  for (let i = 0; i < flat.length - 1; i++)
    if (flat[i + 1].tieFrom && flat[i].pitches) flat[i].tieNext = true;
  return bars;
}

// ---------------------------------------------------------------------------------------------
// The build

const manifest = [];
const sizeOf = (file) => statSync(join(OUT, file)).size;
const add = (entry) => manifest.push({ ...entry, bytes: sizeOf(entry.file) });

for (const piece of MUTOPIA_PIECES) {
  const lic = LICENSES[piece.license];
  const sourceUrl = mutopiaUrl(piece.path);
  const credit = `Mutopia Project, typeset by ${piece.typesetter} (${lic.name})`;
  const rights = `${lic.name}. Typeset by ${piece.typesetter} for the Mutopia Project.`;
  const p = { ...piece, sourceUrl, credit, rights };
  const base = {
    title: piece.title,
    composer: piece.composer,
    level: piece.level,
    license: lic.name,
    licenseUrl: lic.url,
    source: "Mutopia Project",
    sourceUrl,
    credit: `Typeset by ${piece.typesetter} for the Mutopia Project`,
  };
  add({
    ...base,
    id: piece.id,
    format: "midi",
    instrument: piece.instrument,
    file: `midi/${piece.id}.mid`,
  });
  if (!piece.make.length) continue;
  const song = loadPiece(piece);
  const derived = {
    ...base,
    derivedFrom: piece.id,
    credit: `${base.credit}; converted by Practice Lab`,
  };

  for (const make of piece.make) {
    if (make === "guitar" || make === "bass") {
      const tuning = make === "bass" ? BASS : GUITAR;
      let notes = song.tracks.flat();
      // A melody for bass: down an octave (twice for the fiddle) so it sits on the bass.
      if (make === "bass") {
        const shift = piece.instrument === "violin" ? -24 : -12;
        notes = notes.map((n) => ({ ...n, pitch: n.pitch + shift }));
      }
      const slices = slicesOf(notes);
      const fr = fret(slices, tuning);
      slices.forEach((s, i) => {
        s.fretted = fr[i];
        s.pitches = fr[i].map((n) => n.pitch).sort((a, b) => a - b);
      });
      const kept = slices.filter((s) => s.pitches.length);
      const bars = linkTies(barsOf(kept, song.bar, song.end));
      const id = make === "bass" ? `${piece.id}-bass` : piece.id;
      const inst = make === "bass" ? "bass" : "guitar";
      const pp = {
        ...p,
        instrument: inst,
        title: make === "bass" ? `${piece.title} (bass)` : piece.title,
      };
      const gp = guitarPro(pp, song, null, tuning, bars);
      writeFileSync(join(OUT, "guitar-pro", `${id}.gp`), gp);
      add({
        ...derived,
        id: `${id}-gp`,
        format: "guitar-pro",
        instrument: inst,
        title: pp.title,
        file: `guitar-pro/${id}.gp`,
      });
      const gaps = kept.map((s) => s.start % 96 === 0 && s.len % 96 === 0);
      const grid = gaps.every(Boolean)
        ? kept.every((s) => s.start % 192 === 0 && s.len % 192 === 0)
          ? 192
          : 96
        : 48;
      if (grid >= 96) {
        writeFileSync(
          join(OUT, "tab", `${id}.txt`),
          textTab(pp, song, bars, tuning, grid)
        );
        add({
          ...derived,
          id: `${id}-tab`,
          format: "text-tab",
          instrument: inst,
          title: pp.title,
          file: `tab/${id}.txt`,
        });
      }
    }
    if (make.startsWith("line:") || make === "viola") {
      const clef = make === "viola" ? "alto" : make.slice(5);
      const shift = make === "viola" ? 12 : 0;
      const notes = song.tracks[0].map((n) => ({
        ...n,
        pitch: n.pitch + shift,
      }));
      const bars = linkTies(barsOf(slicesOf(notes), song.bar, song.end));
      const id = make === "viola" ? piece.id + "-viola" : piece.id;
      const inst = make === "viola" ? "viola" : piece.instrument;
      const title =
        make === "viola" ? `${piece.title} (viola, alto clef)` : piece.title;
      const pp = { ...p, title };
      const xml = musicXml(pp, song, [
        {
          name: inst[0].toUpperCase() + inst.slice(1),
          staves: [{ clef, bars }],
        },
      ]);
      writeFileSync(join(OUT, "musicxml", `${id}.musicxml`), xml);
      add({
        ...derived,
        id: `${id}-xml`,
        format: "musicxml",
        instrument: inst,
        clef,
        title,
        file: `musicxml/${id}.musicxml`,
      });
      if (make !== "viola") {
        writeFileSync(join(OUT, "abc", `${id}.abc`), abc(pp, song, bars, clef));
        add({
          ...derived,
          id: `${id}-abc`,
          format: "abc",
          instrument: inst,
          clef,
          title,
          file: `abc/${id}.abc`,
        });
      }
    }
    if (make === "piano") {
      const [upper, lower] = song.tracks;
      const staves = [
        {
          clef: "treble",
          bars: linkTies(barsOf(slicesOf(upper), song.bar, song.end)),
        },
        {
          clef: "bass",
          bars: linkTies(barsOf(slicesOf(lower), song.bar, song.end)),
        },
      ];
      writeFileSync(
        join(OUT, "musicxml", `${piece.id}.musicxml`),
        musicXml(p, song, [{ name: "Piano", staves }])
      );
      add({
        ...derived,
        id: `${piece.id}-xml`,
        format: "musicxml",
        instrument: "piano",
        file: `musicxml/${piece.id}.musicxml`,
      });
    }
    if (make === "quartet") {
      const names = [
        ["Violin I", "treble"],
        ["Violin II", "treble"],
        ["Viola", "alto"],
        ["Cello", "bass"],
      ];
      const parts = song.tracks.map((t, i) => ({
        name: names[i][0],
        staves: [
          {
            clef: names[i][1],
            bars: linkTies(barsOf(slicesOf(t), song.bar, song.end)),
          },
        ],
      }));
      writeFileSync(
        join(OUT, "musicxml", `${piece.id}.musicxml`),
        musicXml({ ...p, title: `${piece.title} (opening)` }, song, parts)
      );
      add({
        ...derived,
        id: `${piece.id}-xml`,
        format: "musicxml",
        instrument: "strings",
        title: `${piece.title} (opening)`,
        file: `musicxml/${piece.id}.musicxml`,
      });
    }
  }
}

for (const song of OPENSCORE_LIEDER) {
  add({
    id: song.id,
    format: "musicxml",
    instrument: "voice",
    title: song.title,
    composer: song.composer,
    level: song.level,
    license: LICENSES.CC0.name,
    licenseUrl: LICENSES.CC0.url,
    source: "OpenScore Lieder Corpus",
    sourceUrl: song.sourceUrl,
    credit:
      "OpenScore Lieder Corpus (voice and piano), via the When in Rome corpus",
    file: `musicxml/${song.id}.mxl`,
  });
}

// The built-in tunes of Play It as Written, as ABC files (Practice Lab's own transcriptions).
{
  const html = readFileSync(TPL, "utf8");
  const list = html.slice(
    html.indexOf("const TUNES = ["),
    html.indexOf("];", html.indexOf("const TUNES = [")) + 1
  );
  const tunes = Function(
    `"use strict"; return ${list.replace("const TUNES = ", "")}`
  )();
  for (const t of tunes) {
    const clef = /clef=(\w+)/.exec(t.abc)?.[1] ?? "treble";
    const title = /^T:(.*)$/m.exec(t.abc)[1];
    const text = `X:1\n${t.abc.replace(
      /^T:.*$/m,
      (l) => `${l}\nC:${t.by}\nS:Practice Lab (CC0)`
    )}\n`;
    writeFileSync(join(OUT, "abc", `pl-${t.id}.abc`), text);
    add({
      id: `pl-${t.id}`,
      format: "abc",
      instrument:
        clef === "bass" ? "bass" : clef === "alto" ? "viola" : "melody",
      clef,
      title,
      composer: t.by,
      level: t.level.toLowerCase(),
      license: LICENSES.CC0.name,
      licenseUrl: LICENSES.CC0.url,
      source: "Practice Lab",
      sourceUrl: "https://practicelabmusic.com/templates/sight-reading-listen",
      credit: "Written out in ABC by Practice Lab (a public-domain melody)",
      builtIn: "sight-reading-listen",
      file: `abc/pl-${t.id}.abc`,
    });
  }
}

// Nothing in the folder that the manifest doesn't list.
const listed = new Set(manifest.map((m) => m.file));
for (const dir of ["midi", "musicxml", "abc", "guitar-pro", "tab"])
  for (const f of readdirSync(join(OUT, dir)))
    if (!listed.has(`${dir}/${f}`))
      throw new Error(`Not in the catalogue: ${dir}/${f}`);

const FORMAT_ORDER = ["musicxml", "guitar-pro", "text-tab", "midi", "abc"];
manifest.sort(
  (a, b) =>
    FORMAT_ORDER.indexOf(a.format) - FORMAT_ORDER.indexOf(b.format) ||
    a.title.localeCompare(b.title)
);
writeFileSync(
  join(OUT, "manifest.json"),
  JSON.stringify(
    {
      version: 1,
      about:
        "Practice Lab score library: free-licensed scores and tabs. Credits: CREDITS.md",
      files: manifest,
    },
    null,
    1
  ) + "\n"
);

const credits = [
  "# Score library credits",
  "",
  "Every file here is in the public domain, CC0, or under CC BY (attribution below). Files marked",
  '"converted" were made by Practice Lab from the source named (MIDI → Guitar Pro, tab, MusicXML or',
  "ABC, by `scripts/score-library/build.mjs`); they keep the source's licence and credit.",
  "",
  "| File | Title | Composer | Source and credit | Licence |",
  "| --- | --- | --- | --- | --- |",
  ...manifest.map(
    (m) =>
      `| ${m.file} | ${m.title} | ${m.composer} | [${m.source}](${m.sourceUrl}): ${m.credit} | [${m.license}](${m.licenseUrl}) |`
  ),
  "",
];
writeFileSync(join(OUT, "CREDITS.md"), credits.join("\n"));

const byFormat = {};
for (const m of manifest) byFormat[m.format] = (byFormat[m.format] ?? 0) + 1;
console.log(
  manifest.length,
  "files",
  byFormat,
  Math.round(manifest.reduce((s, m) => s + m.bytes, 0) / 1024),
  "KB"
);
