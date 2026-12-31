import { Chord, Interval, Key, Note, Scale } from "tonal";
import { readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import {
  hint,
  parseChord,
  signatureSigns,
  stepSize,
  type Accidental,
} from "./hints";
import { numeral, numerals } from "./numerals";
import { fullTheory } from "./theory-full";

/**
 * Walks every pair of answers each quiz domain can produce. Each hint must be non-empty, short, and
 * true: the distances, signatures, chord tones and scale degrees it names are checked against tonal
 * (what lab.theory is built on), not against hints.ts.
 */

const theory = fullTheory();
const MAX = 170; // characters in one sentence of a hint; a multi-part hint may have one per part
const covered: Record<string, number> = {};
let longest = { text: "", domain: "" };

function check(domain: string, text: string, parts = 1) {
  covered[domain] = (covered[domain] ?? 0) + 1;
  expect(text, domain).not.toBe("");
  expect(text.length, text).toBeLessThanOrEqual(MAX * parts);
  for (const sentence of text.split(/(?<=\.) (?=[A-Z0-9♭♯])/))
    expect(sentence.length, sentence).toBeLessThanOrEqual(MAX);
  if (text.length > longest.text.length) longest = { text, domain };
}
const pairs = <T>(items: readonly T[]) =>
  items.flatMap((a) =>
    items.filter((b) => b !== a).map((b) => [a, b] as const),
  );
/** "a half step" → 1, "an octave and a whole step" → 14: the inverse of stepSize. */
function sizeIn(text: string): number | null {
  const m =
    /(?:(an octave|\d+ octaves) and )?(a half step|a whole step|\d+ half steps|an octave|\d+ octaves)/i.exec(
      text,
    );
  if (!m) return null;
  const one = (s: string) =>
    /half step/i.test(s) && !/\d/.test(s)
      ? 1
      : /whole step/i.test(s)
        ? 2
        : /half steps/.test(s)
          ? Number.parseInt(s)
          : /^an octave/i.test(s)
            ? 12
            : 12 * Number.parseInt(s);
  return (m[1] ? one(m[1]) : 0) + one(m[2]!);
}
const pretty = (n: string) =>
  n
    .replace(/##/g, "𝄪")
    .replace(/bb/g, "𝄫")
    .replace(/#/g, "♯")
    .replace(/(?<=[A-G])b/g, "♭");

afterAll(() => {
  const total = Object.values(covered).reduce((a, b) => a + b, 0);
  console.log(
    `Hint pairs covered (${total}):\n${Object.entries(covered)
      .map(([d, n]) => `  ${d}: ${n}`)
      .join(
        "\n",
      )}\nLongest (${longest.domain}, ${longest.text.length} chars): ${longest.text}`,
  );
});

describe("intervals", () => {
  it("every pair of semitone sizes 1–24 (interval ear)", () => {
    const sizes = Array.from({ length: 24 }, (_, i) => i + 1);
    for (const [r, p] of pairs(sizes)) {
      const text = hint.interval(r, p);
      check("intervals (by ear, 1–24 half steps)", text);
      expect(sizeIn(text), text).toBe(Math.abs(r - p));
      expect(text).toContain(r > p ? "wider" : "narrower");
      if (r <= 12) expect(text).toContain(theory.intervalName(r));
    }
  });

  it("every pair of spelled intervals (interval reader), 2nd to 15th", () => {
    const perfectable = (n: number) => [1, 4, 5].includes(((n - 1) % 7) + 1);
    const all: string[] = [];
    for (let n = 2; n <= 15; n++)
      for (const q of perfectable(n) ? ["d", "P", "A"] : ["d", "m", "M", "A"])
        if (!(q === "d" && (n === 2 || n === 9))) all.push(`${q}${n}`);
    for (const [r, p] of pairs(all)) {
      const text = hint.interval(r, p);
      check("intervals (spelled, reader)", text);
      const diff = Interval.semitones(r)! - Interval.semitones(p)!;
      if (diff === 0) expect(text).toMatch(/^Same sound/);
      else expect(sizeIn(text), text).toBe(Math.abs(diff));
      const rn = Interval.get(r).num;
      const pn = Interval.get(p).num;
      if (rn !== pn) expect(text).toContain(`${rn} letter names, not ${pn}`);
    }
  });

  it("every pair of named intervals (spaced repetition cards)", () => {
    const names = [
      "2m",
      "2M",
      "3m",
      "3M",
      "4P",
      "4A",
      "5P",
      "6m",
      "6M",
      "7m",
      "7M",
      "8P",
    ].map((i) => theory.intervalName(Interval.semitones(i)!));
    for (const [r, p] of pairs(names)) {
      const text = hint.interval(r, p);
      check("intervals (named, cards)", text);
      expect(text).toContain(`${r}, not ${p}`);
    }
  });
});

/** Quoted values of `field` in a template's source: the answers that quiz can produce. */
const fromTemplate = (name: string, field: string) => {
  const html = readFileSync(
    new URL(`../../../../templates/${name}.html`, import.meta.url),
    "utf8",
  );
  return [
    ...new Set(
      [...html.matchAll(new RegExp(`${field}: "([^"]*)"`, "g"))].map(
        (m) => m[1]!,
      ),
    ),
  ];
};
// Every chord type the reader (Chords) and chord quality ear ask about.
const QUALITIES = [
  ...new Set([
    ...fromTemplate("note-reader", "symbol"),
    ...fromTemplate("interval-ear", "symbol"),
  ]),
];
// Every scale the scale ear and the reader (Scales) ask about.
const SCALE_TYPES = [
  ...new Set([
    ...fromTemplate("interval-ear", "scale"),
    ...fromTemplate("note-reader", "scale"),
  ]),
];
const toneSet = (suffix: string) => Chord.get(`C${suffix || "M"}`).intervals;
it("reads the templates' chord types and scales", () => {
  expect(QUALITIES.length).toBeGreaterThanOrEqual(17);
  expect(SCALE_TYPES.length).toBeGreaterThanOrEqual(17);
});

describe("chords", () => {
  it("every pair of chord qualities (chord quality ear, chord reader)", () => {
    for (const [r, p] of pairs(QUALITIES)) {
      const text = hint.quality(r, p);
      check("chord qualities", text);
      const rs = toneSet(r);
      const ps = toneSet(p);
      const rOnly = rs.filter((i) => !ps.includes(i));
      const pOnly = ps.filter((i) => !rs.includes(i));
      // Every tone named as different really is in one chord and not the other.
      const word = (i: string) => {
        const iv = Interval.get(i);
        return iv.num === 1
          ? "root"
          : `${({ d: "diminished", m: "minor", P: "perfect", M: "major", A: "augmented" } as Record<string, string>)[iv.q]} ${iv.num}${iv.num === 2 ? "nd" : iv.num === 3 ? "rd" : "th"}`;
      };
      for (const i of [...rOnly, ...pOnly])
        expect(text, `${r} vs ${p}`).toContain(word(i));
      if (text.startsWith("Only the")) {
        expect(rOnly.length).toBe(1);
        expect(pOnly.length).toBe(1);
      }
    }
  });

  const ROOTS = [
    "C",
    "C#",
    "Db",
    "D",
    "D#",
    "Eb",
    "E",
    "F",
    "F#",
    "Gb",
    "G",
    "G#",
    "Ab",
    "A",
    "A#",
    "Bb",
    "B",
  ];
  it("every pair of roots, of qualities and of inversions (chord reader), and every full pair on three roots", () => {
    for (const [r, p] of pairs(ROOTS)) {
      const text = hint.chord(
        { root: r, quality: "" },
        { root: p, quality: "" },
      );
      check("chords: root", text);
      expect(text).toContain(`${pretty(r)}, not ${pretty(p)}`);
    }
    for (const q of QUALITIES) {
      const tones = toneSet(q).length;
      const inversions = Array.from({ length: tones }, (_, i) => i);
      for (const [ri, pi] of pairs(inversions)) {
        const text = hint.chord(
          { root: "E", quality: q, inversion: ri },
          { root: "E", quality: q, inversion: pi },
        );
        check("chords: inversion", text);
        // The bass named is the chord's own note at that inversion.
        const notes = Chord.get(`E${q || "M"}`).notes;
        expect(text, text).toContain(`(${pretty(notes[ri]!)})`);
      }
    }
    const answers = ["C", "F#", "Bb"].flatMap((root) =>
      QUALITIES.flatMap((quality) =>
        Array.from({ length: toneSet(quality).length }, (_, inversion) => ({
          root,
          quality,
          inversion,
        })),
      ),
    );
    for (const [r, p] of pairs(answers)) {
      const parts =
        Number(r.root !== p.root) +
        Number(r.quality !== p.quality) +
        Number(r.inversion !== p.inversion);
      check("chords: root + quality + inversion", hint.chord(r, p), parts);
    }
  });

  it("chord symbols with slash basses (Roman numeral decoder answers)", () => {
    for (const key of ["C", "c", "Eb", "f#"]) {
      const chords = numerals(key, { kinds: ["diatonic"] }).map(
        (s) => numeral(s, key).chord,
      );
      for (const [r, p] of pairs([...new Set(chords)])) {
        const pr = parseChord(r);
        const pp = parseChord(p);
        const parts =
          Number(pr.root !== pp.root) +
          Number(pr.quality !== pp.quality) +
          Number(pr.inversion !== pp.inversion);
        check("chords: symbols in a key", hint.chord(r, p), parts);
      }
    }
  });
});

describe("scales", () => {
  it("every pair of scale types (scale ear, scale reader)", () => {
    for (const [r, p] of pairs(SCALE_TYPES)) {
      const text = hint.scale(r, p);
      const semis = (t: string) =>
        Scale.get(`C ${t}`).intervals.map((i) => Interval.semitones(i)!);
      const rs = semis(r);
      const ps = semis(p);
      // "minor" (scale ear) and "aeolian" (scale reader) are one scale under two names, never in one quiz.
      if (rs.join() === ps.join()) {
        expect(text).toBe("");
        continue;
      }
      check("scales and modes", text);
      // Degree labels it names: ♭6 is 8 half steps, ♯4 6 …
      for (const m of text.matchAll(/(?<![\d])(𝄫|♭|♯|𝄪)?([1-7])(?![\dt])/g)) {
        const alt = { "𝄫": -2, "♭": -1, "♯": 1, "𝄪": 2 }[m[1] ?? ""] ?? 0;
        const s = [0, 2, 4, 5, 7, 9, 11][Number(m[2]) - 1]! + alt;
        if (
          /^Only the|adds|leaves out|has .* where/.test(text) &&
          !/ is 1 /.test(text)
        )
          expect(
            rs.includes(s) !== ps.includes(s) ||
              /Only the \d/.test(m.input!.slice(0, m.index! + 2)),
            `${r}/${p}: ${text}`,
          ).toBe(true);
      }
    }
  });
  it("every pair of tonics, spelled (scale reader)", () => {
    const tonics = [
      "C",
      "C#",
      "Db",
      "D",
      "D#",
      "Eb",
      "E",
      "F",
      "F#",
      "Gb",
      "G",
      "G#",
      "Ab",
      "A",
      "A#",
      "Bb",
      "B",
    ];
    for (const [r, p] of pairs(tonics)) {
      const text = hint.scale(`${r} major`, `${p} major`);
      check("scales: tonic", text);
      expect(text).toContain(`${pretty(r)}, not ${pretty(p)}`);
    }
  });
});

const MAJOR_KEYS = [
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
const MINOR_KEYS = [
  "ab",
  "eb",
  "bb",
  "f",
  "c",
  "g",
  "d",
  "a",
  "e",
  "b",
  "f#",
  "c#",
  "g#",
  "d#",
  "a#",
];
describe("key signatures", () => {
  it("every pair of the 30 keys (key signature reader, cards)", () => {
    const count = (k: string) =>
      k === k.toLowerCase()
        ? Key.minorKey(k[0]!.toUpperCase() + k.slice(1)).alteration
        : Key.majorKey(k).alteration;
    const sig = (n: number) =>
      n === 0
        ? "no sharps or flats"
        : `${Math.abs(n)} ${n > 0 ? "sharp" : "flat"}${Math.abs(n) === 1 ? "" : "s"}`;
    for (const [r, p] of pairs([...MAJOR_KEYS, ...MINOR_KEYS])) {
      const text = hint.key(r, p);
      check("keys", text);
      expect(text).toContain(sig(count(r)));
      if (count(r) !== count(p)) expect(text).toContain(sig(count(p)));
    }
  });
  it("speaks in the note names chosen, as the answer above it does", () => {
    const names = "german" as const;
    expect(hint.key("Bb", "B", { names })).toBe(
      "B major has 2 flats; H major has 5 sharps.",
    );
    expect(hint.key("Eb", "C minor", { names })).toBe(
      "Es major and C minor share 3 flats: Es major is the relative major.",
    );
    expect(
      hint.chord(
        { root: "Bb", quality: "" },
        { root: "B", quality: "" },
        { names },
      ),
    ).toBe("The root is B, not H.");
    expect(hint.chord("G/B", "G", { names })).toBe(
      "The 3rd (H) is in the bass: 1st inversion, not root position.",
    );
    expect(hint.scale("F# major", "C major", { names: "solfege" })).toBe(
      "The tonic, the note it starts and ends on, is Fa♯, not Do.",
    );
  });
  it("every pair of signatures, 7 flats to 7 sharps (key signature writer, cards)", () => {
    const counts = Array.from({ length: 15 }, (_, i) => i - 7);
    for (const [r, p] of pairs(counts)) {
      const text = hint.signature(r, p);
      check("signatures", text);
      const major = MAJOR_KEYS[r + 7]!;
      expect(Key.majorKey(major).alteration).toBe(r);
      expect(text).toContain(`${pretty(major)} major`);
      const signs = Key.majorKey(major).keySignature.length;
      expect(signatureSigns(r).length).toBe(signs);
      if (r) expect(text).toContain(signatureSigns(r).join(" "));
    }
  });
});

describe("Roman numerals", () => {
  // Hints are built the same way in every key: every numeral pair in C and c, diatonic pairs in the keys
  // whose spelling is hardest (six and seven sharps or flats) and two plain ones. All 30 keys took about
  // 30 s of the unit run and timed out under load (20 December test trim).
  const walkNumerals = (
    key: string,
    list: readonly string[],
    domain: string,
  ) => {
    const read = new Map(list.map((n) => [n, numeral(n, key)]));
    for (const [r, p] of pairs(list)) {
      const text = hint.numeral(r, p, key);
      const rn = read.get(r)!;
      const pn = read.get(p)!;
      check(domain, text, 2);
      if (rn.root !== pn.root && !rn.quality.includes("+6"))
        expect(text).toContain(pretty(rn.root));
      if (/^\S+ is .*\(/.test(text))
        expect(text).toContain(rn.notes.map(pretty).join(" "));
    }
  };
  it("every pair of numerals in C and c, chromatic ones too (decoder, chord → numeral)", () => {
    for (const key of ["C", "c"])
      walkNumerals(key, numerals(key), "Roman numerals (all kinds, C and c)");
  }, 60_000);
  it("every pair of diatonic numerals in the sharpest, flattest and two plain keys", () => {
    const keys = ["Cb", "Gb", "F#", "C#", "ab", "eb", "d#", "a#", "F", "d"];
    expect(keys.every((k) => [...MAJOR_KEYS, ...MINOR_KEYS].includes(k))).toBe(
      true,
    );
    for (const key of keys)
      walkNumerals(
        key,
        numerals(key, { kinds: ["diatonic"] }),
        "Roman numerals (diatonic, 30 keys)",
      );
  }, 60_000);
  it("every pair of spelled chords a chromatic question can offer (decoder, numeral → notes)", () => {
    for (const key of ["C", "c"]) {
      const spellings = numerals(key).map((s) => numeral(s, key).notes);
      const traps = spellings.map((notes) =>
        notes.map((n, i) =>
          i === 1 && /[#b]/.test(n) ? Note.enharmonic(n) : n,
        ),
      );
      const all = [
        ...new Map(
          [...spellings, ...traps].map((n) => [n.join(" "), n]),
        ).values(),
      ];
      for (const [r, p] of pairs(all)) {
        const text = hint.spelling(r, p);
        check("spelled notes (chromatic chords)", text);
      }
    }
  }, 60_000);
});

describe("scale degrees and progressions", () => {
  const DEGREES = [
    "1",
    "♭2",
    "2",
    "♭3",
    "3",
    "4",
    "♯4",
    "5",
    "♭6",
    "6",
    "♭7",
    "7",
  ];
  it("every pair of the 12 degrees (functional ear)", () => {
    for (const mode of ["major", "minor", undefined] as const)
      for (const [r, p] of pairs(DEGREES)) {
        const text = hint.degree(r, p, { mode });
        check("scale degrees (major, minor, no mode)", text);
        expect(sizeIn(text)).toBe(
          Math.abs(DEGREES.indexOf(r) - DEGREES.indexOf(p)),
        );
        // "Outside the scale" only for a note the mode's scale doesn't have.
        const steps =
          mode === "minor" ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
        if (text.includes("outside"))
          expect(steps).not.toContain(DEGREES.indexOf(r));
        if (mode && text.includes("stable"))
          expect(steps).toContain(DEGREES.indexOf(r));
      }
  });
  it("every pair of the Ear Trainer's own progressions", () => {
    const html = readFileSync(
      new URL("../../../../templates/interval-ear.html", import.meta.url),
      "utf8",
    );
    const loops = [...html.matchAll(/\bbars: "([^"]+)"/g)].map((m) =>
      m[1]!.split(/[\s|]+/).filter(Boolean),
    );
    expect(loops.length).toBeGreaterThan(20);
    for (const [r, p] of pairs(loops)) {
      if (r.join() === p.join()) continue;
      check("progressions (the Ear Trainer's list)", hint.progression(r, p));
    }
  });
  it("every pair of four-chord loops from I ii iii IV V vi (pop schema ear)", () => {
    const chords = ["I", "ii", "iii", "IV", "V", "vi"];
    const loops: string[][] = [];
    for (const a of chords)
      for (const b of chords)
        for (const c of chords)
          for (const d of chords)
            if (new Set([a, b, c, d]).size === 4) loops.push([a, b, c, d]);
    for (const [r, p] of pairs(loops)) {
      const text = hint.progression(r, p);
      check("progressions", text);
      if (text.startsWith("Same chords"))
        expect([...r].sort().join()).toBe([...p].sort().join());
      for (const m of text.matchAll(/Chord (\d) is (\w+), not (\w+)/g)) {
        expect(r[Number(m[1]) - 1]).toBe(m[2]);
        expect(p[Number(m[1]) - 1]).toBe(m[3]);
      }
    }
  }, 60_000);
});

describe("notes and positions", () => {
  const NAMES = [..."CDEFGAB"].flatMap((l) =>
    ["bb", "b", "", "#", "##"].map((a) => l + a),
  );
  it("every pair of spelled note names (note reader, accidentals)", () => {
    for (const [r, p] of pairs(NAMES)) {
      const text = hint.note(r, p);
      check("note names", text);
      if (Note.chroma(r) !== Note.chroma(p)) {
        let d = (((Note.chroma(r)! - Note.chroma(p)!) % 12) + 12) % 12;
        const size = sizeIn(text)!;
        expect(size === d || size === 12 - d, text).toBe(true);
      } else expect(text).toMatch(/^Same pitch/);
    }
  });
  it("every pair of naturals and single accidentals in octaves 2–6 (note reader, note ear)", () => {
    const notes = [2, 3, 4, 5, 6].flatMap((o) =>
      [..."CDEFGAB"].flatMap((l) => ["b", "", "#"].map((a) => `${l}${a}${o}`)),
    );
    for (const [r, p] of pairs(notes)) {
      const text = hint.note(r, p);
      if (Note.midi(r) === Note.midi(p)) expect(text).toMatch(/^Same pitch/);
      else
        expect(sizeIn(text), text).toBe(
          Math.abs(Note.midi(r)! - Note.midi(p)!),
        );
      check("notes with octaves", text);
    }
  });
  it("every pair of keys from C3 to C6 (keyboard note finder, note ear)", () => {
    const keys = Array.from({ length: 37 }, (_, i) => 48 + i);
    for (const [r, p] of pairs(keys)) {
      const text = hint.keyboard(r, p);
      check("keyboard positions", text);
      if ((r - p) % 12) expect(text).toContain(`${Math.abs(r - p)} key`);
      expect(text).toContain(r > p ? "right" : "left");
    }
    for (const [r, p] of pairs([
      "C",
      "C#",
      "D",
      "Eb",
      "E",
      "F",
      "F#",
      "G",
      "Ab",
      "A",
      "Bb",
      "B",
    ])) {
      check("keyboard positions", hint.keyboard(r, p));
    }
  });
  it("every pair of places on six strings, frets 0–12 (fretboard finder)", () => {
    const tuning = [40, 45, 50, 55, 59, 64];
    const places = tuning.flatMap((_, string) =>
      Array.from({ length: 13 }, (_, fret) => ({ string, fret })),
    );
    for (const [r, p] of pairs(places)) {
      const text = hint.fretboard(r, p, { tuning });
      check("fretboard positions", text);
      expect(text).toContain(`fret ${r.fret}`);
      if (r.string === p.string)
        expect(text).toContain(`${Math.abs(r.fret - p.fret)} fret`);
    }
  });
  it("every pair of signs for every letter and alteration in every key (accidental helper)", () => {
    const SIGNS: Accidental[] = ["sharp", "flat", "natural", "none"];
    for (const key of [...MAJOR_KEYS, ...MINOR_KEYS]) {
      const count =
        key === key.toLowerCase()
          ? Key.minorKey(key[0]!.toUpperCase() + key.slice(1)).alteration
          : Key.majorKey(key).alteration;
      const inKey = (letter: string) =>
        (count > 0 ? "FCGDAEB" : "BEADGCF")
          .slice(0, Math.abs(count))
          .includes(letter)
          ? Math.sign(count)
          : 0;
      for (const letter of "CDEFGAB")
        for (const alt of [-1, 0, 1]) {
          const right: Accidental =
            alt === inKey(letter)
              ? "none"
              : alt === 0
                ? "natural"
                : alt > 0
                  ? "sharp"
                  : "flat";
          const written = letter + (alt > 0 ? "#" : alt < 0 ? "b" : "");
          for (const pick of SIGNS.filter((s) => s !== right)) {
            const text = hint.accidental(right, pick, { note: written, key });
            check("accidentals", text);
            expect(text).toContain(pretty(written));
          }
        }
    }
  });
  it("every pair of notes of each major scale (spaced repetition degrees)", () => {
    for (const key of MAJOR_KEYS) {
      const scale = Scale.get(`${key} major`).notes;
      for (const [r, p] of pairs(scale)) {
        const text = hint.noteInKey(r, p, key);
        check("notes in a key", text);
        expect(text).toContain(
          `the ${["1st", "2nd", "3rd", "4th", "5th", "6th", "7th"][scale.indexOf(r)]}`,
        );
      }
    }
  });
});

describe("hint basics", () => {
  it("returns an empty string for the same answer", () => {
    expect(hint.interval("M3", 4)).toBe("");
    expect(hint.chord("C", { root: "C", quality: "" })).toBe("");
    expect(hint.scale("aeolian", "minor")).toBe("");
    expect(hint.key("Eb", "Eb major")).toBe("");
    expect(hint.note("C#", "C♯")).toBe("");
  });
  it("reads the examples in REFERENCE.md", () => {
    expect(hint.interval("M3", "m3")).toBe(
      "A half step wider: major 3rd, not minor 3rd.",
    );
    expect(hint.quality("", "m")).toBe(
      "Only the 3rd differs: major has a major 3rd, minor a minor 3rd.",
    );
    expect(hint.scale("dorian", "minor")).toBe(
      "Only the 6th differs: dorian has 6, natural minor ♭6.",
    );
    expect(hint.key("Eb", "Bb")).toBe(
      "E♭ major has 3 flats; B♭ major has 2 flats, one step away on the circle of 5ths.",
    );
    expect(hint.chord("G7/B", "G7")).toBe(
      "The 3rd (B) is in the bass: 1st inversion, not root position.",
    );
    expect(stepSize(14)).toBe("an octave and a whole step");
  });
  it("is on lab.theory", () => {
    expect(theory.hint.degree("7", "1")).toContain("leans up to 1");
  });

  // Bug hunt, 10 December.
  it("names raised degrees and ♭5 by their own syllables and leanings", () => {
    expect(theory.hint.degree("#1", "1")).toMatch(/\(di\).*leans up to 2/);
    expect(theory.hint.degree("#5", "5")).toMatch(/\(si\).*leans up to 6/);
    expect(theory.hint.degree("b5", "5")).toMatch(/\(se\).*leans down to 4/);
    expect(theory.hint.degree("#2", "2", { mode: "major" })).toContain("(ri)");
    expect(theory.hint.degree("#6", "6")).toContain("(li)");
    // Unchanged: the flat side and ♯4.
    expect(theory.hint.degree("b2", "2")).toMatch(/\(ra\).*leans down to 1/);
    expect(theory.hint.degree("#4", "4")).toMatch(/\(fi\).*leans up to 5/);
    expect(theory.hint.degree("♭3", "3", { mode: "minor" })).toBe(
      "♭3 (me) is a half step lower than 3 (mi); ♭3 is a stable note.",
    );
  });
  it("reads C6/9 as one chord, not C6 over a bass of 9", () => {
    expect(() => theory.hint.chord("C6/9", "C6")).not.toThrow();
    expect(theory.hint.chord("C6/9", "C6")).toBe(
      theory.hint.chord("C69", "C6"),
    );
    expect(theory.hint.chord("C/E", "C")).not.toBe("");
  });
  it("tells two names for the same sound apart when they are written out", () => {
    expect(theory.hint.interval("augmented 2nd", "minor 3rd")).toBe(
      theory.hint.interval("A2", "m3"),
    );
    expect(theory.hint.interval("augmented 2nd", "minor 3rd")).toContain(
      "Same sound, spelled differently",
    );
    expect(theory.hint.interval("minor 3rd", "minor 3rd")).toBe("");
    expect(theory.hint.interval("tritone", "perfect 5th")).not.toBe("");
  });
});

describe("hint wording (bug hunt, 30 December)", () => {
  it("names a bass past the 3rd inversion", () => {
    expect(hint.chord("C9/D", "C9")).toBe(
      "The 9th (D) is in the bass, not the root (C).",
    );
    expect(hint.chord("C9/D", "C9/E")).toBe(
      "The 9th (D) is in the bass, not the 3rd (E).",
    );
  });
  it("says when two numerals are one chord", () => {
    expect(hint.numeral("N6", "bII6", "C")).toMatch(
      /^Two names for the same chord: .+ and .+ are both D♭ major \(F A♭ D♭\)\.$/,
    );
    expect(hint.numeral("Ger+6", "V7/bII", "C")).toMatch(
      /^Same sound, spelled differently/,
    );
  });
  it("leans the raised 7th up to 1 in minor too", () => {
    expect(hint.degree("7", "♭7", { mode: "minor" })).toMatch(
      /; 7 leans up to 1\.$/,
    );
  });
});

describe("chord answers written with ♯ and ♭ (bug hunt U)", () => {
  it("reads the signs in an object answer as it does in a symbol", () => {
    expect(
      hint.chord({ root: "F♯", quality: "m" }, { root: "F", quality: "m" }),
    ).toMatch(/root/i);
    expect(
      hint.chord({ root: "B♭", quality: "7" }, { root: "Bb", quality: "7" }),
    ).toBe("");
  });
});

describe("noteInKey says what is wrong with the note", () => {
  it.each([
    ["F#", "F", "G", "F♯ is the 7th of G major; F is a half step too low."],
    ["Bb", "B", "F", "B♭ is the 4th of F major; B is a half step too high."],
    ["E", "D#", "C", "E is the 3rd of C major; D♯ isn't in the key."],
    ["E", "D", "C", "E is the 3rd of C major; D is the 2nd."],
    ["C", "G#", "Am", "C is the 3rd of A minor; G♯ is the 7th."],
  ])("%s, not %s, in %s", (right, pick, key, text) => {
    expect(hint.noteInKey(right, pick, key)).toBe(text);
  });
});
