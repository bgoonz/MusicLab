import { Interval, Note } from "tonal";
import { describe, expect, it } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";

/** Keyboard Shapes: pieces of its script, run with stand-ins for the page. */
const FILE = "keyboard-shapes.html";

describe("Build it: the right one shown after a mistake", () => {
  /** The keys lit as a hint after pressing `pressed` for `chord`, asked with its root at `root`. */
  const hint = (
    chord: string[],
    root: string,
    asked: string[],
    pressed: string[],
    low = "C4",
  ) => {
    const intervals = chord;
    const lit: string[] = [];
    runScript(`${cutScript(FILE, "function checkChord(")} checkChord();`, {
      Note,
      answered: false,
      selected: new Set(pressed.map((n) => Note.midi(n))),
      current: {
        item: { intervals, semis: intervals.map((i) => Interval.semitones(i)) },
        root,
        rootPc: Note.chroma(root),
        midis: asked.map((n) => Note.midi(n)),
      },
      low: Note.midi(low),
      high: Note.midi("B5"),
      $: () => ({ checked: true }),
      keys: {
        clear: () => {},
        highlight: (midis: number[], mark: string) => {
          if (mark === "hint") lit.push(...midis.map((m) => Note.fromMidi(m)));
        },
      },
    });
    return lit;
  };
  const MAJOR = ["1P", "3M", "5P"];

  it("is the chord asked, when its root isn't on the keyboard under the lowest key pressed", () => {
    // G major in 1st inversion, B D G; C E G pressed. It used to light B D♯ F♯.
    expect(hint(MAJOR, "G", ["B4", "D5", "G5"], ["C4", "E4", "G4"])).toEqual([
      "B4",
      "D5",
      "G5",
    ]);
  });
  it("is in root position near the keys pressed, when that fits", () => {
    expect(hint(MAJOR, "G", ["B4", "D5", "G5"], ["A4", "C5", "E5"])).toEqual([
      "G4",
      "B4",
      "D5",
    ]);
  });
  it("always has the chord's own notes", () => {
    for (const root of [
      "C",
      "Db",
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
    ]) {
      const notes = MAJOR.map((i) => Note.transpose(root, i));
      const third = Note.midi(`${notes[1]}4`)!;
      const above = (pc: string, from: number) =>
        from + ((Note.chroma(pc)! - from + 1200) % 12);
      const fifth = above(notes[2]!, third);
      const asked = [third, fifth, above(root, fifth)].map((m) =>
        Note.fromMidi(m),
      );
      for (const pressed of [
        ["C4", "C#4"],
        ["F4", "F#4"],
        ["A5", "B5"],
      ])
        expect(
          new Set(hint(MAJOR, root, asked, pressed).map((n) => Note.chroma(n))),
          root,
        ).toEqual(new Set(notes.map((n) => Note.chroma(n))));
    }
  });
});

it("a challenge with nothing right names a best of 0", () => {
  const feedback = standIn();
  runScript(`${cutScript(FILE, "function endChallenge(")} endChallenge();`, {
    challenge: { score: 0 },
    bests: {},
    bestKey: () => "chords-name",
    topChallenge: 0,
    $: (id: string) => (id === "feedback" ? feedback : standIn()),
  });
  expect(feedback.textContent).toBe("0 in 60 seconds. Best: 0.");
});

it("a new shape silences the last one before it plays", () => {
  const heard: string[] = [];
  runScript(
    `${cutScript(FILE, "function play(")} play({ item: { kind: "chords" }, midis: [60, 64, 67] });`,
    {
      current: null,
      lab: {
        sound: {
          cancelScheduled: () => heard.push("quiet"),
          sequence: () => heard.push("one by one"),
          notes: () => heard.push("together"),
        },
      },
    },
  );
  expect(heard).toEqual(["quiet", "one by one", "together"]);
});

it("a missed shape comes back only when the chosen set has it", () => {
  const third = { kind: "intervals", label: "major 3rd" };
  const sixth = { kind: "intervals", label: "minor 6th" };
  const pick = (allowed: object[]) =>
    runScript(`${cutScript(FILE, "function pickItem(")} return pickItem();`, {
      allowed: () => allowed,
      REVIEW: [sixth],
      mode: "intervals",
      challenge: false,
      current: null,
      tally: { pick: (pool: object[]) => pool[0] },
      lab: {
        random: { chance: () => true, pick: (from: object[]) => from[0] },
      },
    });
  expect(pick([third, sixth])).toBe(sixth);
  expect(pick([third])).toBe(third); // asked, its extra button would give it away
});
