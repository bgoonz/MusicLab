import { describe, expect, it } from "vitest";
import { cutScript, runScript } from "./cut-script";

/** Random Chord Progression: what comes back when it's opened again, and what a count of passes belongs to. */
const cut = (head: string) => cutScript("practice-randomizer.html", head);

const mix = (level = "easy") => ({
  progression: { level, chords: [{}, {}] },
  rhythm: { cells: [], grid: "x..." },
  melody: { notes: [] },
});

describe("Random Chord Progression: opening it again", () => {
  const saved = (roll: unknown) =>
    runScript(`${cut("function savedRoll(roll) {")} return savedRoll(roll);`, {
      roll,
      options: { bars: 2 },
      LEVELS: { easy: {} },
    });
  it("brings back what was on the screen", () => {
    expect(saved(mix())).toEqual(mix());
  });
  it("rolls from the number when nothing whole was saved (before version 9)", () => {
    expect(saved(undefined)).toBeNull();
    expect(saved({ ...mix(), rhythm: null })).toBeNull();
    expect(saved(mix("gone"))).toBeNull();
    const three = { level: "easy", chords: [{}, {}, {}] };
    expect(saved({ ...mix(), progression: three })).toBeNull();
  });
});

describe("Random Chord Progression: rolling", () => {
  const roll = (kind: string, locks: boolean[] = [], fails = false) => {
    const before = mix();
    const done: string[] = [];
    const scope: Record<string, any> = {
      current: before,
      ...{ reps: 5, whole: true, passage: 7, locks },
      lab: { clock: { running: false } },
      activeLocks: () => scope.locks,
      generate: (what: string) => {
        if (fails && what !== "all") throw new Error("nothing fits");
        return what === "rhythm"
          ? { ...before, rhythm: mix().rhythm }
          : mix("hard");
      },
      show: () => done.push("show"),
      persist: () => done.push("persist"),
      report: () => done.push("report"),
    };
    runScript(
      `${cut("const rollName = () =>")} ${cut("function roll(kind) {")} roll("${kind}"); scope.name = rollName();`,
      Object.assign(scope, { scope }),
    );
    return { reps: scope.reps, name: scope.name, done };
  };
  it("names a roll by its number only when the number gives all of it", () => {
    expect(roll("all").name).toBe("Roll 7");
    expect(roll("all", [true, false]).name).toBe("Your own mix");
    expect(roll("rhythm").name).toBe("Your own mix");
    expect(roll("rhythm", [], true).name).toBe("Roll 7"); // it rolled everything after all
  });
  it("counts passes afresh for other chords, and keeps them for the same ones", () => {
    expect(roll("all").reps).toBe(0);
    expect(roll("rhythm").reps).toBe(5);
  });
  it("is not practice yet: nothing is reported", () => {
    expect(roll("all").done).toEqual(["show", "persist"]);
  });
});
