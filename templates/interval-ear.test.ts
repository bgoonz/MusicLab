import { createTally } from "../packages/sdk/src/saving/tally";
import { readFileSync } from "node:fs";
import { Chord, Note } from "tonal";
import { describe, expect, it } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";
import { fullTheory } from "../packages/sdk/src/theory/theory-full";
import {
  arrangeBar,
  initialArrangeState,
  type ArrangedEvent,
} from "../packages/sdk/src/music/arrange";
import { feelFor } from "../packages/sdk/src/music/feel";
import { numeral } from "../packages/sdk/src/theory/numerals";
import {
  COMPING,
  GROOVES,
  STYLES as BANDS,
} from "../packages/sdk/src/music/patterns";

/**
 * The Ear Trainer's Progressions: every progression's numerals against the chords it plays, in all twelve
 * keys, how they're printed, and that each style's band sounds like the style (Bryan, 19 December 2026: "if
 * you pick jazz, it doesn't really sound like jazz").
 */
interface Schema {
  name: string;
  was?: string;
  bars: string;
  minor?: boolean;
  tell?: string;
  song?: string;
  voices?: string;
}
interface Style {
  bpm: number;
  figured?: boolean;
  band: {
    style?: string;
    instrument?: string;
    bassInstrument?: string;
  };
  list: Schema[];
}

const source = readFileSync(
  new URL("./interval-ear.html", import.meta.url),
  "utf8",
);
/** The template's own data and functions, from STYLES to voicesOf. */
const cut = (from: string, to: string) => {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  expect(start, from).toBeGreaterThan(0);
  expect(end, to).toBeGreaterThan(start);
  return source.slice(start, end);
};
const tool = new Function(
  "lab",
  `${cut("const STYLES = {", "const item = (name)")}
   ${cut("function voicesOf(", "/** Play the question from its first bar")}
   return { STYLES, MOVED, MAJOR_KEYS, MINOR_KEYS, chordFor, pretty, split, legend, voicesOf };`,
)({ theory: { numeral, Note } }) as {
  STYLES: Record<string, Style>;
  MOVED: Record<string, string>;
  MAJOR_KEYS: string[];
  MINOR_KEYS: string[];
  chordFor: (
    numeral: string,
    key: string,
    how?: { minor?: boolean; figured?: boolean },
  ) => string;
  pretty: (text: string) => string;
  split: (bars: string) => string[][];
  legend: (schema: Schema) => string;
  voicesOf: (question: { schema: Schema; tonic: number }) => number[][][];
};
const { STYLES, MOVED, MAJOR_KEYS, MINOR_KEYS, pretty, split, legend } = tool;

const all = Object.entries(STYLES).flatMap(([style, { list, figured }]) =>
  list.map((schema) => ({ style, schema, figured })),
);
const progression = (style: string, name: string) =>
  STYLES[style]!.list.find((schema) => schema.name === name)!;
const chordsOf = (style: string, name: string, key: string) => {
  const schema = progression(style, name);
  return split(schema.bars).map((bar) =>
    bar
      .map((n) =>
        tool.chordFor(n, key, {
          minor: schema.minor,
          figured: STYLES[style]!.figured,
        }),
      )
      .join(" "),
  );
};
const chromas = (symbol: string) =>
  new Set(
    Chord.get(symbol.split("/")[0]!).notes.map((note) => Note.chroma(note)!),
  );

// Read independently of the template: how far each degree is above the tonic, and what each suffix adds.
const DEGREES: Record<string, number> = {
  I: 0,
  II: 2,
  III: 4,
  IV: 5,
  V: 7,
  VI: 9,
  VII: 11,
};
const TONES: Record<string, number[]> = {
  upper: [0, 4, 7],
  upper7: [0, 4, 7, 10],
  upper7b9: [0, 1, 4, 7, 10],
  uppermaj7: [0, 4, 7, 11],
  lower: [0, 3, 7],
  lower7: [0, 3, 7, 10],
  lowerø7: [0, 3, 6, 10],
  "lower°7": [0, 3, 6, 9],
};
function expected(text: string, tonic: number) {
  const [, sign, roman, suffix, fifth] =
    /^([b#]?)([IV]+|[iv]+)([^/]*)(\/5)?$/.exec(text)!;
  const upper = roman!.toUpperCase();
  const root =
    tonic + DEGREES[upper]! + (sign === "b" ? -1 : sign === "#" ? 1 : 0);
  const tones = TONES[(roman === upper ? "upper" : "lower") + suffix]!;
  expect(tones, text).toBeDefined();
  return {
    root: (root + 12) % 12,
    tones: new Set(tones.map((tone) => (root + tone + 12) % 12)),
    bass: fifth ? (tonic + 7) % 12 : (root + 12) % 12,
  };
}

describe("Ear Trainer: the progressions", () => {
  it("has a few of each style, each with its own name and its own chords", () => {
    expect(Object.keys(STYLES)).toEqual([
      "pop",
      "jazz",
      "blues",
      "country",
      "gospel",
      "bossa",
      "classical",
    ]);
    const names = all.map(({ schema }) => schema.name);
    expect(new Set(names).size).toBe(names.length);
    for (const [style, { list }] of Object.entries(STYLES)) {
      expect(list.length, style).toBeGreaterThanOrEqual(5);
      expect(list.length, style).toBeLessThanOrEqual(6);
      for (const a of list)
        for (const b of list)
          if (a !== b) {
            const [x, y] = [a, b].map(({ bars }) => split(bars).flat());
            expect(x!.join(), `${a.name} and ${b.name}`).not.toBe(y!.join());
            // A loop heard from its second chord would be the same answer twice.
            if (x!.length === y!.length)
              for (let turn = 1; turn < x!.length; turn++)
                if (style !== "pop")
                  expect(
                    [...x!.slice(turn), ...x!.slice(0, turn)].join(),
                    `${a.name} turned round is ${b.name}`,
                  ).not.toBe(y!.join());
          }
    }
  });

  it("plays the chord each numeral names, in every key", () => {
    for (const { schema, style, figured } of all) {
      if (figured) continue;
      (schema.minor ? MINOR_KEYS : MAJOR_KEYS).forEach((key, tonic) => {
        expect(Note.chroma(key)).toBe(tonic);
        for (const text of split(schema.bars).flat()) {
          const symbol = tool.chordFor(text, key, { minor: schema.minor });
          const where = `${style}, ${schema.name}: ${text} in ${key} is ${symbol}`;
          const want = expected(text, tonic);
          const [chord, bass] = symbol.split("/");
          expect(Chord.get(chord!).empty, where).toBe(false);
          expect(Note.chroma(Chord.get(chord!).tonic!), where).toBe(want.root);
          expect(chromas(symbol), where).toEqual(want.tones);
          expect(Note.chroma(bass ?? Chord.get(chord!).tonic!), where).toBe(
            want.bass,
          );
          // No chart writes a chord on E double flat.
          expect(chord, where).not.toMatch(/^[A-G](bb|##)/);
        }
      });
    }
  });

  it("spells the well-known ones the way a chart does", () => {
    expect(chordsOf("jazz", "ii–V–I", "C")).toEqual([
      "Dm7",
      "G7",
      "Cmaj7",
      "Cmaj7",
    ]);
    expect(chordsOf("jazz", "Minor ii–V–i", "C")).toEqual([
      "Dm7b5",
      "G7b9",
      "Cm7",
      "Cm7",
    ]);
    expect(chordsOf("jazz", "Backdoor", "C")).toEqual([
      "Fm7",
      "Bb7",
      "Cmaj7",
      "Cmaj7",
    ]);
    expect(chordsOf("jazz", "Tritone sub", "Db")).toEqual([
      "Ebm7",
      "D7",
      "Dbmaj7",
      "Dbmaj7",
    ]);
    expect(chordsOf("jazz", "Rhythm bridge", "Bb")).toEqual([
      "D7",
      "G7",
      "C7",
      "F7",
    ]);
    expect(chordsOf("blues", "Jazz blues", "F")).toEqual([
      ..."F7 Bb7 F7 F7 Bb7 Bdim7 F7 D7 Gm7 C7".split(" "),
      "F7 D7",
      "Gm7 C7",
    ]);
    expect(chordsOf("blues", "Minor blues", "B").slice(8)).toEqual([
      "G7",
      "F#7",
      "Bm7",
      "Bm7",
    ]);
    expect(chordsOf("gospel", "Walk-up", "C")).toEqual([
      "C7",
      "F",
      "F#dim7",
      "C/G",
    ]);
    expect(chordsOf("bossa", "Ipanema", "F")).toEqual(
      "Fmaj7 Fmaj7 G7 G7 Gm7 Gb7 Fmaj7 Gb7".split(" "),
    );
    expect(chordsOf("bossa", "Black Orpheus", "A")).toEqual([
      "Am7",
      "Bm7b5 E7b9",
      "Am7",
      "Bm7b5 E7b9",
    ]);
    expect(chordsOf("classical", "Lament", "C")).toEqual([
      "Cm",
      "Gm/Bb",
      "Fm/Ab",
      "G",
    ]);
  });

  it("gives jazz, blues and bossa their sevenths, and pop its plain triads", () => {
    for (const style of ["jazz", "blues", "bossa"])
      for (const { name, bars } of STYLES[style]!.list)
        for (const text of split(bars).flat())
          expect(text, `${style}, ${name}`).toMatch(/7/);
    for (const { bars } of STYLES.pop!.list) expect(bars).not.toMatch(/7/);
  });

  it("has the blues forms their names promise", () => {
    const bars = (name: string) => split(progression("blues", name).bars);
    for (const name of [
      "Twelve-bar blues",
      "Quick change",
      "Minor blues",
      "Jazz blues",
    ])
      expect(bars(name), name).toHaveLength(12);
    expect(bars("Eight-bar blues")).toHaveLength(8);
  });

  it("only points a retired style at one that is there", () => {
    for (const [old, now] of Object.entries(MOVED)) {
      expect(STYLES[old]).toBeUndefined();
      expect(STYLES[now], old).toBeDefined();
    }
  });

  it("prints sharps and flats as signs, on buttons, bars and chords", () => {
    expect(
      ["bVII7", "bVI", "V7b9", "#iv°7", "iiø7", "I/5"].map(pretty),
    ).toEqual(["♭VII7", "♭VI", "V7♭9", "♯iv°7", "iiø7", "I/5"]);
    expect(
      ["Bb7", "Ebmaj7", "Dm7b5", "F#m", "Ab", "Gm/Bb"].map(pretty),
    ).toEqual(["B♭7", "E♭maj7", "Dm7♭5", "F♯m", "A♭", "Gm/B♭"]);
    for (const { schema, figured } of all) {
      expect(legend(schema), schema.name).not.toMatch(
        /[IVv\d–]#|#[IViv]|b[IViv\d]/,
      );
      for (const key of schema.minor ? MINOR_KEYS : MAJOR_KEYS)
        for (const text of split(schema.bars).flat())
          expect(
            pretty(tool.chordFor(text, key, { minor: schema.minor, figured })),
          ).not.toMatch(/b|#/);
    }
  });
});

describe("Ear Trainer: the classical progressions' four voices", () => {
  const { list } = STYLES.classical!;
  const inC = (schema: Schema) => tool.voicesOf({ schema, tonic: 0 }).flat();

  it("sing the notes of the chords they're named for, in every key", () => {
    for (const schema of list)
      (schema.minor ? MINOR_KEYS : MAJOR_KEYS).forEach((key, tonic) => {
        const voices = tool.voicesOf({ schema, tonic });
        const bars = split(schema.bars);
        expect(voices.map((bar) => bar.length)).toEqual(
          bars.map((bar) => bar.length),
        );
        bars.flat().forEach((text, i) => {
          const symbol = tool.chordFor(text, key, {
            minor: schema.minor,
            figured: true,
          });
          const notes = voices.flat()[i]!;
          const where = `${schema.name}: ${text} in ${key} is ${symbol}, ${notes}`;
          expect(notes, where).toHaveLength(4);
          const tones = chromas(symbol);
          const sung = new Set(notes.map((midi) => midi % 12));
          for (const chroma of sung)
            expect(tones.has(chroma), where).toBe(true);
          const [, bass] = symbol.split("/");
          expect(notes[0]! % 12, where).toBe(
            Note.chroma(bass ?? Chord.get(symbol).tonic!),
          );
          // Only the fifth may be missing.
          const { notes: names, intervals } = Chord.get(symbol.split("/")[0]!);
          names.forEach((name, k) => {
            if (!intervals[k]!.startsWith("5"))
              expect(sung.has(Note.chroma(name)!), where).toBe(true);
          });
          expect(Math.min(...notes), where).toBeGreaterThanOrEqual(35);
          expect(Math.max(...notes), where).toBeLessThanOrEqual(84);
          expect(
            [...notes].sort((a, b) => a - b),
            where,
          ).toEqual(notes);
        });
      });
  });

  it("have no parallel fifths or octaves, and no upper voice leaps past a fourth", () => {
    for (const schema of list) {
      const chords = inC(schema);
      for (let i = 1; i < chords.length; i++) {
        const [from, to] = [chords[i - 1]!, chords[i]!];
        for (let low = 0; low < 4; low++) {
          if (low > 0)
            expect(
              Math.abs(to[low]! - from[low]!),
              `${schema.name}, chord ${i + 1}, voice ${low + 1}`,
            ).toBeLessThanOrEqual(5);
          for (let high = low + 1; high < 4; high++) {
            const before = (from[high]! - from[low]!) % 12;
            const after = (to[high]! - to[low]!) % 12;
            const moved = from[high] !== to[high] && from[low] !== to[low];
            if (moved && before === after)
              expect(
                [0, 7],
                `${schema.name}: voices ${low + 1} and ${high + 1} into chord ${i + 1}`,
              ).not.toContain(after);
          }
        }
      }
    }
  });
});

/** Two passes of a progression as the band's arranger plays them (its written drums), in C. */
function rendered(style: string, schema: Schema, tonic = 0) {
  const { band, bpm } = STYLES[style]!;
  const key = (schema.minor ? MINOR_KEYS : MAJOR_KEYS)[tonic]!;
  const bars = split(schema.bars).map((bar) =>
    bar.map((text) => tool.chordFor(text, key, { minor: schema.minor })),
  );
  const named = BANDS[band.style!]!;
  const feel = feelFor(band.style);
  let state = initialArrangeState();
  const events: (ArrangedEvent & { bar: number })[] = [];
  for (let bar = 0; bar < bars.length * 2; bar++) {
    const chords = bars[bar % bars.length]!;
    const beats = 4 / chords.length;
    const result = arrangeBar(
      {
        bar,
        beats: 4,
        bpm,
        feel,
        segments: chords.map((symbol, i) => ({
          symbol,
          beat: i * beats,
          beats,
        })),
        next: bars[(bar + 1) % bars.length]![0]!,
        groove: GROOVES[named.groove] ?? null,
        comping: COMPING[named.comping] ?? null,
        compingName: named.comping,
        compGuitar: /guitar/.test(band.instrument!),
        bass: feel.bass,
        crash: false,
      },
      state,
    );
    state = result.state;
    events.push(...result.events.map((event) => ({ ...event, bar })));
  }
  return { events, bars };
}
const of = (
  { events }: ReturnType<typeof rendered>,
  role: ArrangedEvent["role"],
) => events.filter((event) => event.role === role && !event.muted);
const average = (list: number[]) =>
  list.reduce((sum, x) => sum + x, 0) / list.length;

describe("Ear Trainer: what each style's band plays", () => {
  const played = Object.entries(STYLES).filter(([, { band }]) => band.style);

  it("every style but classical is a style the band has, at a tempo of its own kind", () => {
    expect(played.map(([style]) => style)).toEqual([
      "pop",
      "jazz",
      "blues",
      "country",
      "gospel",
      "bossa",
    ]);
    for (const [style, { band }] of played)
      expect(BANDS[band.style!], style).toBeDefined();
    const { jazz, gospel, bossa, blues } = STYLES;
    expect(jazz!.bpm).toBeGreaterThanOrEqual(110);
    expect(bossa!.bpm).toBeGreaterThanOrEqual(110);
    expect(gospel!.bpm).toBeLessThanOrEqual(80);
    expect(blues!.bpm).toBeGreaterThan(gospel!.bpm);
  });

  it("every chord is heard: its root in the bass where it starts, its third and seventh above", () => {
    for (const [style, { list }] of played)
      for (const schema of list)
        for (const tonic of [0, 4, 7]) {
          const take = rendered(style, schema, tonic);
          const bass = of(take, "bass");
          const comp = of(take, "comp");
          take.bars.forEach((chords, at) =>
            chords.forEach((symbol, i) => {
              const where = `${style}, ${schema.name}, bar ${at + 1}: ${symbol}`;
              const start = (i * 4) / chords.length;
              const root = Note.chroma(
                symbol.split("/")[1] ?? Chord.get(symbol).tonic!,
              );
              const first = bass
                .filter(
                  (e) =>
                    e.bar === at && e.chord === symbol && e.beat >= start - 0.6,
                )
                .map((e) => e.notes![0]! % 12);
              // The bass may hold its note over from the bar before when the chord stays.
              const before = take.bars[(at || take.bars.length) - 1]!.at(-1);
              if (before !== symbol) expect(first, where).toContain(root);
              const tones = Chord.get(symbol.split("/")[0]!);
              const sounding = new Set(
                comp
                  .filter((e) => e.chord === symbol)
                  .flatMap((e) => e.notes!.map((midi) => midi % 12)),
              );
              tones.intervals.forEach((interval, k) => {
                if (/^[37]/.test(interval))
                  expect(
                    sounding.has(Note.chroma(tones.notes[k]!)!),
                    `${where}: its ${interval}`,
                  ).toBe(true);
              });
            }),
          );
        }
  });

  it("keeps the chords in the middle of the piano and the bass under them", () => {
    for (const [style, { list }] of played)
      for (const schema of list)
        for (const tonic of [0, 6, 11]) {
          const take = rendered(style, schema, tonic);
          const where = `${style}, ${schema.name}`;
          for (const { notes } of of(take, "comp")) {
            expect(Math.min(...notes!), where).toBeGreaterThanOrEqual(45);
            expect(Math.max(...notes!), where).toBeLessThanOrEqual(84);
            expect(notes!.length, where).toBeLessThanOrEqual(6);
          }
          for (const { notes } of of(take, "bass")) {
            expect(notes![0]!, where).toBeGreaterThanOrEqual(28);
            expect(notes![0]!, where).toBeLessThanOrEqual(60);
          }
        }
  });

  it("jazz swings: walking quarters, a swung cymbal, four-note voicings without the root", () => {
    for (const schema of STYLES.jazz!.list) {
      const take = rendered("jazz", schema);
      const count = take.bars.length * 2;
      expect(of(take, "bass").length / count, schema.name).toBeGreaterThan(3);
      const offbeats = of(take, "drums")
        .filter((e) => e.drum === "ride")
        .map((e) => e.beat % 1)
        .filter((at) => at > 0.2);
      expect(offbeats.length, schema.name).toBeGreaterThan(0);
      expect(average(offbeats), schema.name).toBeGreaterThan(0.58);
      const chords = of(take, "comp").filter((e) => e.notes!.length >= 4);
      expect(chords.length, schema.name).toBeGreaterThan(0);
      // A half-diminished chord keeps its root: its ninth would clash with the key.
      for (const { notes, chord } of chords.filter(
        (e) => !e.chord!.endsWith("m7b5"),
      ))
        expect(
          notes!.map((midi) => midi % 12),
          `${schema.name}: ${chord}`,
        ).not.toContain(Note.chroma(Chord.get(chord!).tonic!));
    }
  });

  it("the blues shuffles, bossa and pop are straight, and country goes boom-chick", () => {
    const offbeat = (style: string, name: string) =>
      of(rendered(style, progression(style, name)), "drums")
        .map((e) => e.beat % 1)
        .filter((at) => at > 0.3 && at < 0.75);
    expect(average(offbeat("blues", "Twelve-bar blues"))).toBeGreaterThan(0.6);
    expect(average(offbeat("bossa", "Ipanema"))).toBeCloseTo(0.5, 1);
    expect(average(offbeat("pop", "Doo-wop"))).toBeCloseTo(0.5, 1);
    const bass = of(
      rendered("country", progression("country", "Two chords")),
      "bass",
    );
    expect(
      bass.filter((e) => e.beat < 0.1 || Math.abs(e.beat - 2) < 0.1).length,
    ).toBeGreaterThan(bass.length * 0.7);
  });
});

describe("Ear Trainer: due reviews", () => {
  for (const [mode, kind] of [
    ["chordsMode", "quality"],
    ["scalesMode", "scale"],
  ] as const)
    it(`${mode}: doesn't ask one the musician has switched off`, () => {
      const code = cutScript(
        "interval-ear.html",
        "function next() {",
        `function ${mode}(`,
      );
      const off = { name: "off", symbol: "", scale: "", on: false };
      const on = { name: "on", symbol: "m", scale: "", on: true };
      const asked = (REVIEW: unknown[]) => {
        const scope: Record<string, any> = {
          REVIEW,
          current: null,
          enabled: () => [on],
          tally: { pick: (pool: unknown[]) => pool[0] },
          lab: standIn({
            random: {
              chance: () => true,
              pick: (list: unknown[]) => list[0],
              pickOther: (list: unknown[]) => list[0],
              int: () => 0,
            },
          }),
        };
        runScript(`${code} next();`, scope);
        return scope.current[kind];
      };
      expect(asked([off])).toBe(on);
      const due = { ...on, name: "due" };
      expect(asked([off, due])).toBe(due);
    });
});

describe("Ear Trainer: Chords", () => {
  const FILE = "interval-ear.html";
  const part = (head: string) => cutScript(FILE, head, "function chordsMode(");
  type Quality = { name: string; symbol: string; on: boolean };
  const QUALITIES = runScript(
    `${part("const QUALITIES =")} return QUALITIES;`,
    {},
  ) as Quality[];
  const TWINS = runScript(
    `${part("const TWINS =")} return TWINS;`,
    {},
  ) as Record<string, string>;
  const pick = (...symbols: string[]) =>
    QUALITIES.filter((q) => symbols.includes(q.symbol));
  /** Half steps above the root. */
  const steps = (symbol: string) =>
    Chord.get(`C${symbol}`).notes.map((note) => Note.chroma(note)!);
  /** The same pitch classes counted from each of them in turn, but the first. */
  const upsideDown = (symbol: string) =>
    steps(symbol)
      .slice(1)
      .map((from) =>
        String(
          steps(symbol)
            .map((n) => (n - from + 12) % 12)
            .sort((a, b) => a - b),
        ),
      );

  it("knows every chord that is another one upside down", () => {
    const found: Record<string, string> = {};
    for (const a of QUALITIES)
      for (const b of QUALITIES)
        if (
          a !== b &&
          upsideDown(a.symbol).includes(
            String(steps(b.symbol).sort((x, y) => x - y)),
          )
        )
          found[a.symbol] = b.symbol;
    expect(TWINS).toEqual(found);
    // By hand: Csus2 is C D G, Gsus4 is G C D; C6 is C E G A, Am7 is A C E G; Cm6 is C E♭ G A, Am7♭5 is A C E♭ G.
    expect(found).toEqual({
      sus2: "sus4",
      sus4: "sus2",
      6: "m7",
      m7: "6",
      m6: "m7b5",
      m7b5: "m6",
    });
  });

  /** The inversion asked, with chance always taking the highest one offered. */
  const inversion = (asked: string, set: string[], fixed = false) =>
    runScript(
      `${part("const TWINS =")} ${part("function next()")} next(); return current.inversion;`,
      {
        current: null,
        REVIEW: [],
        enabled: () => pick(...set),
        tally: { pick: () => pick(asked)[0] },
        $: (id: string) =>
          standIn(
            id === "voicing" ? { value: "inversions" } : { checked: fixed },
          ),
        lab: {
          random: {
            int: (_: number, to: number) => to,
            pick: ([first]: string[]) => first,
          },
          theory: { chordNotes: (name: string) => Chord.get(name).notes },
        },
      },
    ) as number;

  it("asks a chord in root position when its twin could be answered too", () => {
    for (const [a, b] of Object.entries(TWINS))
      expect(inversion(a, [a, b]), a).toBe(0);
  });
  it("inverts the others, a chord without its twin, and any on a known root", () => {
    expect(inversion("M", ["M", "m"])).toBe(2);
    expect(inversion("7", ["7", "m7", "6"])).toBe(3);
    expect(inversion("m7", ["maj7", "7", "m7", "m7b5"])).toBe(3);
    expect(inversion("sus2", ["sus2", "sus4"], true)).toBe(2);
  });
});

describe("Ear Trainer: the set a musician chose", () => {
  const FILE = "interval-ear.html";
  /** One mode's sets, with `review` brought back: opened on `chosen`, then what `then` does. */
  const run = (
    [mode, list, sets]: [string, string, string],
    chosen: string[],
    review: string[],
    then: string,
    over: Record<string, unknown> = {},
  ) => {
    const part = (head: string) => cutScript(FILE, head, `function ${mode}(`);
    const saved: { enabled: string[] }[] = [];
    let asked = 0;
    runScript(
      `${part(`const ${list} =`)} ${part(`const ${sets} =`)}
       const REVIEW = ${list}.filter((one) => review.includes(one.symbol ?? one.scale));
       ${part("const borrowed =")} ${part("function turnOn(")} ${part("const enabled =")}
       ${part("function keepAnswerable()")} ${part("function useSet(")} ${part("function persist()")}
       const find = (id) => ${list}.find((one) => (one.symbol ?? one.scale) === id);
       turnOn(chosen); ${then}`,
      {
        chosen,
        review,
        kept: null,
        answered: true,
        next: () => (asked += 1),
        lab: {
          settings: { preset: false },
          save: (value: { enabled: string[] }) => saved.push(value),
        },
        ...over,
      },
    );
    return { enabled: saved.at(-1)?.enabled, asked };
  };
  const CHORDS: [string, string, string] = [
    "chordsMode",
    "QUALITIES",
    "TYPE_SETS",
  ];
  const SCALES: [string, string, string] = [
    "scalesMode",
    "SCALES",
    "SCALE_SETS",
  ];

  it("doesn't take in what review brought back", () => {
    expect(run(CHORDS, ["M", "m"], ["dim"], "persist()").enabled).toEqual([
      "M",
      "m",
    ]);
    expect(run(CHORDS, ["M", "m"], ["7"], 'useSet("triads")').enabled).toEqual([
      "M",
      "m",
      "dim",
      "aug",
    ]);
    expect(
      run(SCALES, ["major", "dorian"], ["locrian"], "persist()").enabled,
    ).toEqual(["major", "dorian"]);
  });
  it("keeps a review item the musician's own set has", () => {
    expect(
      run(CHORDS, ["M", "m", "dim"], ["dim"], "persist()").enabled,
    ).toEqual(["M", "m", "dim"]);
  });
  it("asks a new question only when the open one's answer leaves the set", () => {
    const on = (id: string, answered = false) => ({
      answered,
      current: {
        get quality() {
          return { on: id === "in" };
        },
        get scale() {
          return { on: id === "in" };
        },
      },
    });
    for (const [mode, set] of [
      [CHORDS, "major-minor"],
      [SCALES, "basics"],
    ] as const) {
      const change = `useSet("${set}")`;
      expect(run(mode, [], [], change, on("out")).asked).toBe(1);
      expect(run(mode, [], [], change, on("in")).asked).toBe(0);
      expect(run(mode, [], [], change, on("out", true)).asked).toBe(0);
    }
    const intervals = (semitones: number, answered: boolean) => {
      let asked = 0;
      runScript(
        `${cutScript(FILE, "function keepAnswerable()", "function intervalsMode(")} keepAnswerable();`,
        {
          answered,
          current: { interval: { semitones } },
          allowed: () => [5, 7, 12],
          next: () => (asked += 1),
        },
      );
      return asked;
    };
    expect([
      intervals(4, false),
      intervals(7, false),
      intervals(4, true),
    ]).toEqual([1, 0, 0]);
  });
  it("leaves the choices live after an answer, so they can still be compared", () => {
    for (const [mode, list] of [CHORDS, SCALES]) {
      const disabled = (answered: boolean, playing: boolean) => {
        const button = standIn();
        runScript(
          `${cutScript(FILE, "function buildChoices()", `function ${mode}(`)} buildChoices();`,
          {
            answered,
            enabled: () => [{ name: list }],
            document: { createElement: () => button },
            $: () => standIn({ playing }),
          },
        );
        return button.disabled;
      };
      expect(disabled(true, false), "before Start").toBe(true);
      expect(disabled(false, true), "asked").toBe(false);
      expect(disabled(true, true), "answered").toBe(false);
    }
  });
});

it("Ear Trainer says two octaves, a minor 3rd and an octave", () => {
  const an = runScript(
    `${cutScript("interval-ear.html", "const an =")} return an;`,
    {},
  );
  expect(
    ["two octaves", "minor 3rd", "octave", "augmented 11th"].map(an),
  ).toEqual(["two octaves", "a minor 3rd", "an octave", "an augmented 11th"]);
});

it("Ear Trainer: choices compared going down all start on the question's top note", () => {
  const heard: number[][] = [];
  const play = runScript(
    `${cutScript("interval-ear.html", "function play(interval = current.interval)")} return play;`,
    {
      current: { root: 60, interval: { semitones: 7 }, direction: "down" },
      $: () => ({ value: "piano" }),
      lab: {
        sound: {
          cancelScheduled: () => {},
          sequence: (notes: number[]) => heard.push(notes),
        },
      },
    },
  );
  play();
  play({ semitones: 4 });
  expect(heard).toEqual([
    [67, 60],
    [67, 63],
  ]);
});

it("Ear Trainer, Scales: melodic minor comes back down as natural minor", () => {
  const notes = runScript(
    `${cutScript("interval-ear.html", "function notes(", "function scalesMode(")} return notes;`,
    {
      current: { root: "A" },
      $: () => ({ value: "updown" }),
      lab: { theory: fullTheory() },
    },
  );
  const down = (scale: string) =>
    notes({ scale })
      .slice(8)
      .map((note: string) => note.replace(/\d/, ""))
      .join(" ");
  expect(notes({ scale: "melodic minor" }).slice(5, 8)).toEqual([
    "F#4",
    "G#4",
    "A4",
  ]);
  expect(down("melodic minor")).toBe("G F E D C B A");
  expect(down("harmonic minor")).toBe("G# F E D C B A");
});

describe("Ear Trainer: the answer's root", () => {
  it.each([
    ["chordsMode", "quality"],
    ["scalesMode", "scale"],
  ])("%s writes E♭, not Eb", (mode, kind) => {
    const asked = { name: "Major", symbol: "M", scale: "major" };
    const feedback = { textContent: "" };
    runScript(
      `${cutScript("interval-ear.html", "const rootName =")} ${cutScript("interval-ear.html", "function answer(", `function ${mode}(`)} answer(asked, {});`,
      {
        asked,
        answered: false,
        current: { root: "Eb", [kind]: asked },
        enabled: () => [],
        $: (id: string) =>
          id === "feedback" ? feedback : standIn({ children: [] }),
      },
    );
    expect(feedback.textContent).toBe("Correct: E♭ major.");
  });
});

it("Ear Trainer, Progressions: a missed one comes back without a routine, also next time", () => {
  const list = ["One", "Two", "Three", "Four"].map((name) => ({ name }));
  const FILE = "interval-ear.html";
  let saved: any;
  let seed = 1;
  /** Always the same rolls, spread as chance would. */
  const roll = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const visit = () => {
    const scope: Record<string, any> = {
      lab: standIn({
        review: [],
        settings: {},
        save: (data: unknown) => (saved = data),
        random: {
          chance: () => false,
          pickNew: (all: unknown[]) => all[Math.floor(roll() * all.length)],
        },
      }),
      STYLES: { pop: { list } },
      MAJOR_KEYS: ["C"],
      pickStyle: () => "pop",
      spell: (schema: unknown) => ({ schema, key: "C" }),
      ...{ upcoming: "", answered: false, current: null },
      ...{ total: 0, correct: 0, streak: 0, best: 0, sessionBest: 0 },
      tally: createTally(saved?.tally, {
        random: roll,
      }),
      missed: new Map(),
      right: new Set(),
    };
    const run = runScript(
      `${["const item =", "const reviewNames =", "const persist =", "function makeItem(", "function answer("].map((head) => cutScript(FILE, head, "function progressionsMode(")).join("\n")} return { makeItem, answer };`,
      scope,
    );
    return { ...run, scope };
  };
  const first = visit();
  for (const schema of [...list, ...list]) {
    first.scope.current = { schema, key: "C" };
    first.scope.answered = false;
    first.answer(schema.name === "Four" ? list[0] : schema, standIn());
  }
  const later = visit();
  const asked = Array.from({ length: 2000 }, () => {
    later.scope.current = later.makeItem();
    return later.scope.current.schema.name;
  });
  const times = (name: string) => asked.filter((n) => n === name).length;
  for (const other of ["One", "Two", "Three"])
    expect(times("Four")).toBeGreaterThan(times(other) * 1.3);
});
