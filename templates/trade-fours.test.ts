import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Note as Pitch } from "tonal";
import { matchPerformance } from "../packages/sdk/src/input/match";
import { feelFor, swingBeat } from "../packages/sdk/src/music/feel";
import {
  pattern,
  rhythm,
  transposeChord,
} from "../packages/sdk/src/music/patterns";
import { cutScript, runScript, standIn } from "./cut-script";

/**
 * Trade Fours' "Play the notes" scoring: the template's own matchPhrase (the block between
 * `phrase-math:start` and `phrase-math:end`, pure, so it runs here as is).
 */
const source = readFileSync(
  new URL("./trade-fours.html", import.meta.url),
  "utf8",
);
const block =
  /\/\* phrase-math:start \*\/([\s\S]*?)\/\* phrase-math:end \*\//.exec(
    source,
  )![1]!;

interface Note {
  midi: number;
  time: number;
}
const matchPhrase = new Function(`${block}; return matchPhrase;`)() as (
  phrase: Note[],
  played: Note[],
  options: { beat: number },
) => { matched: boolean[]; score: number };

const plan =
  /\/\* phrase-plan:start \*\/([\s\S]*?)\/\* phrase-plan:end \*\//.exec(
    source,
  )![1]!;
const { cellsFor, melodyMotion } = new Function(
  `${plan}; return { cellsFor, melodyMotion };`,
)() as {
  cellsFor: (level: number | string) => string[];
  melodyMotion: (level: number | string) => string;
};
/** The block that places and names answers, pure. */
const cutAnswers = () =>
  /\/\* answers:start \*\/([\s\S]*?)\/\* answers:end \*\//.exec(source)![1]!;
const has = (level: number | string, cell: string) =>
  cellsFor(level).includes(cell);

const BEAT = 0.5; // 120 BPM
// C D E G on the beat, starting at 10 s.
const PHRASE: Note[] = [60, 62, 64, 67].map((midi, i) => ({
  midi,
  time: 10 + i * BEAT,
}));
const shift = (notes: Note[], by: { midi?: number; time?: number }) =>
  notes.map((n) => ({
    midi: n.midi + (by.midi ?? 0),
    time: n.time + (by.time ?? 0),
  }));

describe("Trade Fours: matchPhrase", () => {
  it("counts an exact echo", () => {
    expect(matchPhrase(PHRASE, PHRASE, { beat: BEAT })).toEqual({
      matched: [true, true, true, true],
      score: 1,
    });
  });

  it("counts every note an octave low", () => {
    const result = matchPhrase(PHRASE, shift(PHRASE, { midi: -12 }), {
      beat: BEAT,
    });
    expect(result.score).toBe(1);
  });

  it("counts a note a semitone off, but not two", () => {
    const played = PHRASE.map((n, i) => ({
      ...n,
      midi: n.midi + (i === 1 ? 1 : i === 2 ? 2 : 0),
    }));
    expect(matchPhrase(PHRASE, played, { beat: BEAT }).matched).toEqual([
      true,
      true,
      false,
      true,
    ]);
  });

  it("counts notes a quarter of a beat late, and a whole phrase started up to a beat late", () => {
    expect(
      matchPhrase(PHRASE, shift(PHRASE, { time: BEAT / 4 }), { beat: BEAT })
        .score,
    ).toBe(1);
    // Started a beat late but in time with itself: still the phrase (Bryan: scored liberally).
    expect(
      matchPhrase(PHRASE, shift(PHRASE, { time: BEAT }), { beat: BEAT }).score,
    ).toBe(1);
    // Two beats late is too late.
    expect(
      matchPhrase(PHRASE, shift(PHRASE, { time: 2 * BEAT }), { beat: BEAT })
        .score,
    ).toBeLessThan(1);
  });

  it("doesn't count the right notes in the wrong order", () => {
    const backwards = [...PHRASE]
      .reverse()
      .map((n, i) => ({ midi: n.midi, time: PHRASE[i]!.time }));
    expect(
      matchPhrase(PHRASE, backwards, { beat: BEAT }).score,
    ).toBeLessThanOrEqual(0.5);
  });

  it("scores half the notes missing as a half", () => {
    const result = matchPhrase(PHRASE, [PHRASE[0]!, PHRASE[2]!], {
      beat: BEAT,
    });
    expect(result).toEqual({ matched: [true, false, true, false], score: 0.5 });
  });

  it("ignores extra notes", () => {
    const extras = [
      { midi: 70, time: 10.1 },
      { midi: 55, time: 10.7 },
      { midi: 66, time: 11.2 },
      { midi: 61, time: 12 },
    ];
    expect(
      matchPhrase(PHRASE, [...extras, ...PHRASE], { beat: BEAT }).score,
    ).toBe(1);
  });

  it("takes the played notes in order, once each", () => {
    // One C played: it can't count for two Cs.
    const twice = [
      { midi: 60, time: 10 },
      { midi: 60, time: 10.1 },
    ];
    expect(
      matchPhrase(twice, [{ midi: 60, time: 10.05 }], { beat: BEAT }),
    ).toEqual({ matched: [true, false], score: 0.5 });
  });
});

describe("Trade Fours: difficulty", () => {
  const straight = (cell: string) =>
    [...cell].every((mark, i) => mark === "." || i % 2 === 0);

  it("keeps Easy on quarters and eighths", () => {
    expect(cellsFor(1).every(straight)).toBe(true);
    expect(has(1, "xxxx")).toBe(false);
    expect(has("nope", "x...")).toBe(true);
  });

  it("adds syncopation at Medium, and still no sixteenths", () => {
    expect(has(2, "..x.")).toBe(true);
    expect(
      cellsFor(2).every((cell) => cell !== "xxxx" && cell !== ".xxx"),
    ).toBe(true);
  });

  it("brings in sixteenths at Hard, and busier ones at Advanced", () => {
    expect(has(3, "xxxx")).toBe(true);
    expect(has(3, ".xxx")).toBe(false);
    expect(has(4, ".xxx")).toBe(true);
    expect(has(4, "xxx.")).toBe(true);
  });

  it("lets Play the notes leap only once the rhythm is already hard", () => {
    expect(melodyMotion(1)).toBe("step");
    expect(melodyMotion(2)).toBe("step");
    expect(melodyMotion(3)).toBe("mixed");
    expect(melodyMotion(4)).toBe("leap");
  });
});

describe("Trade Fours: your own answer", () => {
  const answers = cutAnswers();
  const beat = 60 / 70;
  /** The verdict and score of an answer of notes at `at` (beats) over a band's groove. */
  const answered = (at: number[], groove = "swing") => {
    let entry = { score: 0 };
    let words = "";
    runScript(
      `${answers} ${cutScript("trade-fours.html", "function scoreTrade(trade")}
       expected = answerGrid(1, groove).map((at) => ({ time: 10 + at * beat, pass: 0 }));
       scoreTrade(0);`,
      {
        ...{ beat, groove, expected: [], calls: {}, lastTake: null },
        played: at.map((place) => 10 + place * beat),
        rounds: { 0: { mode: "answer", bars: 1, bpm: 70, beat } },
        lab: { score: { match: matchPerformance, windows: { goodMs: 35 } } },
        addResult: (result: typeof entry, text: string) => {
          entry = result;
          words = text;
        },
      },
    );
    return [entry.score, words];
  };

  it("is on time in swung eighths, triplets and sixteenths over Swing", () => {
    expect(answered([0, 2 / 3, 1, 5 / 3])).toEqual([100, "4 notes, on time"]);
    expect(answered([0, 1 / 3, 2 / 3])[0]).toBe(100);
    expect(answered([0, 0.25, 0.5, 0.75])[0]).toBe(100);
  });
  it("is on time with the band's own off-beats over Swing", () => {
    expect(answered([0, 0.6, 1, 1.6])).toEqual([100, "4 notes, on time"]);
  });
  it("is still off between the places it could land", () => {
    expect(answered([0.125, 0.86])[0]).toBeLessThan(50);
  });
  it("keeps to sixteenths over a straight band", () => {
    expect(answered([0, 0.5, 0.75], "rock")[0]).toBe(100);
    expect(answered([2 / 3], "rock")[0]).toBeLessThan(50);
  });
  it("counts a note doubled on one place once", () => {
    expect(answered([0, 0.01])[0]).toBe(50);
  });

  const line = new Function(`${answers}; return tradesLine;`)() as (
    trades: { mode: string; bars: number; bpm: number }[],
  ) => string;
  it("names the trades by what they had in common", () => {
    const echo = { mode: "echo", bars: 1, bpm: 70 };
    const melody = { mode: "notes", bars: 4, bpm: 80 };
    expect(line([echo])).toBe("1 1-bar echo at 70 BPM");
    expect(line([echo, echo])).toBe("2 1-bar echoes at 70 BPM");
    expect(line([echo, { ...echo, bars: 2 }])).toBe("2 echoes at 70 BPM");
    expect(line([echo, { ...echo, bpm: 90 }])).toBe("2 1-bar echoes");
    expect(line([echo, melody])).toBe("2 trades");
  });
});

describe("Trade Fours: an echo", () => {
  const answers = cutAnswers();
  const beat = 60 / 70;
  /** The verdict on taps `off` ms from a call of quarters. */
  const echoed = (...off: number[]) => {
    let words = "";
    runScript(
      `${answers} ${cutScript("trade-fours.html", "function scoreTrade(trade")} scoreTrade(0);`,
      {
        expected: off.map((_, i) => ({ time: 10 + i * beat, pass: 0 })),
        played: off.map((ms, i) => 10 + i * beat + ms / 1000),
        rounds: { 0: { mode: "echo", bars: 1, bpm: 70, beat } },
        lab: { score: { match: matchPerformance, windows: { goodMs: 35 } } },
        addResult: (_: object, text: string) => (words = text),
      },
    );
    return words;
  };
  it("says early or late by as much as it leans that way, and only when it does", () => {
    expect(echoed(-65, 45, -65, 45)).toBe("4 of 4 notes, 55 ms off");
    expect(echoed(60, 60, 60, 60)).toBe("4 of 4 notes, 60 ms late");
    expect(echoed(-70, -50, -70, -50)).toBe("4 of 4 notes, 60 ms early");
    expect(echoed(10, -10, 10, -10)).toBe("4 of 4 notes, on time");
  });

  const overBand = new Function(`${answers}; return overBand;`)() as (
    notes: { beat: number; duration: number }[],
    groove: string,
  ) => { beat: number; duration: number }[];
  /** The places a one-bar grid of sixteenths gets over a band. */
  const places = (grid: string, groove: string) =>
    overBand(
      [...grid].flatMap((mark, i) =>
        mark === "x" ? [{ beat: i / 4, duration: 0.25 }] : [],
      ),
      groove,
    ).map((n) => n.beat);
  it("swings the call's off-beat eighths with the Swing band's, but not in sixteenths", () => {
    expect(places("x.x...x.xxxxx..x", "swing")).toEqual([
      0, 0.6, 1.6, 2, 2.25, 2.5, 2.75, 3, 3.75,
    ]);
    expect(places("x.x...x.", "bossa")).toEqual([0, 0.5, 1.5]);
  });
  it("falls where the band's own off-beats do", () => {
    expect(
      overBand([{ beat: 0.5, duration: 0.5 }], "swing")[0]!.beat,
    ).toBeCloseTo(swingBeat(0.5, feelFor(undefined, "swing").swing, 0.5), 1);
  });
  it("lays the phrase itself out so: what sounds is what the answer is marked against", () => {
    const { makePhrase, makeMelody } = runScript(
      `${answers} ${[
        "const SCALE =",
        "function makePhrase(",
        "function makeMelody(",
      ]
        .map((head) => cutScript("trade-fours.html", head))
        .join("\n")} return { makePhrase, makeMelody };`,
      {
        $: (id: string) => ({ value: id === "groove" ? "swing" : "1" }),
        cellsFor: () => ["x.x."],
        firstMidi: () => 60,
        lab: standIn({
          patterns: { rhythm, pattern },
          theory: { Note: Pitch },
          random: {
            pick: (list: unknown[]) => list[0],
            int: () => 0,
          },
          randomizer: {
            seeded: () => ({
              melody: ({ rhythm: { cells } }: any) => ({
                notes: cells.map((c: object) => ({ ...c, note: "C4" })),
              }),
            }),
          },
        }),
      },
    );
    const at = [0, 0.6, 1, 1.6, 2, 2.6, 3, 3.6];
    const phrase = makePhrase(1);
    const sounds = phrase.at(0, 60).map((e: { time: number }) => e.time);
    expect(sounds).toEqual(at);
    expect(
      phrase.expected({ start: 0, bpm: 60 }).map((e: any) => e.time),
    ).toEqual(sounds);
    expect(makeMelody(1).map((n: { beat: number }) => n.beat)).toEqual(at);
  });
});

describe("Trade Fours: a tempo changed while it plays", () => {
  /** Two 1-bar trades of Echo the notes, from 60 BPM, with 120 asked for in the first call. */
  function play() {
    const listeners: ((event: Record<string, unknown>) => void)[] = [];
    /** The tempo the band reads as it queues each bar, made between the tool's two listeners. */
    const bandBars: number[] = [];
    let changed: (event: unknown) => void = () => {};
    const clock = {
      ...{ bpm: 60, speed: 1, running: true },
      onBeat: (then: (typeof listeners)[number]) => listeners.push(then),
      band: () =>
        listeners.push(({ beat, bpm }) => {
          if (beat === 0) bandBars.push(bpm as number);
        }),
      setBpm: (bpm: number) => (clock.bpm = bpm),
    };
    const details: string[] = [];
    const detail = {
      set textContent(text: string) {
        details.push(text);
      },
    };
    const live = { mode: "notes", bars: 1, startNote: "C" };
    const scope: Record<string, any> = {
      ...{ live, liveFrom: { bar: 0, trade: 0 }, settingsWaiting: false },
      ...{ nextBpm: null, rounds: {}, melodies: {}, turnDetail: "" },
      notesMode: () => true,
      makeMelody: () => [{ note: "C4", midi: 60, beat: 1, duration: 1 }],
      YOUR_TURN: { notes: () => "play it back" },
      tempo: {
        addEventListener: (_: string, then: typeof changed) => (changed = then),
      },
      scoreSoon: () => {},
      $: (id: string) => (id === "detail" ? detail : standIn()),
      lab: standIn({ clock }),
    };
    const cut = (head: string) => cutScript("trade-fours.html", head);
    runScript(
      [
        cut("lab.clock.onBeat("),
        "lab.clock.band();",
        cutScript("trade-fours.html", "lab.clock.onBeat(", "const band ="),
        cut("function setTurn("),
        cut("function showDetail() {"),
        cut('tempo.addEventListener("change"'),
      ].join("\n"),
      scope,
    );
    let time = 10;
    for (let bar = 0; bar < 4; bar++)
      for (let beat = 0; beat < 4; beat++) {
        for (const listener of listeners)
          listener({
            ...{ time, bar, beat, bpm: clock.bpm, countingIn: false },
            ui: (draw: () => void) => draw(),
          });
        if (bar === 0 && beat === 0) changed({ detail: { bpm: 120 } });
        time += 60 / clock.bpm;
      }
    return { scope, details, bandBars };
  }

  it("the band plays the call's first bar at the new tempo too", () => {
    expect(play().bandBars).toEqual([60, 60, 120, 120]);
  });

  it("waits for the next call, and says so", () => {
    const { scope, details } = play();
    expect(scope.rounds).toMatchObject({
      0: { bpm: 60, beat: 1 },
      1: { bpm: 120, beat: 0.5 },
    });
    // The first answer lands where it was laid out: a bar after the call, at 60 BPM.
    expect(scope.melodies[0][0].time).toBe(15);
    expect(scope.melodies[1][0].time).toBe(20.5);
    expect(details).toContain("Bar 1 of 1 · 120 BPM next");
    expect(details.at(-1)).toBe("Bar 1 of 1");
  });
});

describe("Trade Fours: the band's chords while you play the notes", () => {
  it("are the starting note's own I, I, ii, V, spelled in its key", () => {
    const chords = (start: string) =>
      runScript(
        `${cutScript("trade-fours.html", "const NOTES_CHORDS =")}
         ${cutScript("trade-fours.html", "const bandChords =")} return bandChords();`,
        {
          notesMode: () => true,
          startNote: () => start,
          lab: { theory: { Note: Pitch }, patterns: { transposeChord } },
        },
      ).join(" ");
    expect(chords("C4")).toBe("Cmaj7 Cmaj7 Dm7 G7");
    expect(chords("B3")).toBe("Bmaj7 Bmaj7 C#m7 F#7");
    expect(chords("E4")).toBe("Emaj7 Emaj7 F#m7 B7");
    expect(chords("Bb3")).toBe("Bbmaj7 Bbmaj7 Cm7 F7");
    expect(chords("Ab3")).toBe("Abmaj7 Abmaj7 Bbm7 Eb7");
  });
});

it("a setting changed before the saved ones came stays, and the others are not replaced by the defaults", () => {
  const fields: Record<string, { value: string }> = {};
  for (const id of ["mode", "bars", "level", "groove", "input", "startNote"])
    fields[id] = { value: "" };
  const values = {
    mode: "echo",
    bars: "1",
    level: "1",
    groove: "swing",
    input: "tap",
    startNote: "C",
    bpm: 70,
  };
  for (const [id, value] of Object.entries(values))
    if (fields[id]) fields[id].value = String(value);
  const saves: object[] = [];
  let arrive = (_: unknown) => {};
  const persist = runScript(
    `${["const options =", "let early =", "function persist(", "const opened =", "lab.load().then("].map((head) => cutScript("trade-fours.html", head)).join("\n")} return persist;`,
    {
      $: (id: string) => fields[id],
      tempo: { value: 70 },
      lab: standIn({
        settings: { values, preset: false },
        load: () => ({ then: (run: typeof arrive) => (arrive = run) }),
        save: (data: object) => saves.push(data),
      }),
    },
  ) as () => void;
  fields.level!.value = "3";
  persist();
  expect(saves).toEqual([]);
  arrive({ ...values, mode: "notes", groove: "funk", level: "2" });
  expect(saves).toHaveLength(1);
  expect(saves[0]).toMatchObject({ mode: "notes", groove: "funk", level: "3" });
});
