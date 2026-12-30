import { describe, expect, it } from "vitest";
import { followsHarmony, type BrokenRule } from "./harmony-rules";
import {
  randomizer,
  RANDOMIZER_KEYS,
  type RandomizerLevel,
  type RandomizerMode,
} from "../theory/randomizer";

const LEVELS: RandomizerLevel[] = ["simple", "diatonic", "sevenths", "color"];
const MODES: RandomizerMode[] = ["major", "minor"];
const BARS = [2, 3, 4, 5, 6, 8, 12, 16];

/** Every rule broken over 500 rolls of one level and mode (keys and lengths vary with the seed). */
function brokenOver500(level: RandomizerLevel, mode: RandomizerMode) {
  const found: (BrokenRule & { roll: string })[] = [];
  let outside = 0;
  for (let seed = 1; seed <= 500; seed++) {
    const key = RANDOMIZER_KEYS[mode][seed % RANDOMIZER_KEYS[mode].length]!;
    const bars = BARS[seed % BARS.length]!;
    const roll = randomizer
      .seeded(`${level}-${mode}-${seed}`)
      .progression({ key, mode, level, bars });
    outside += roll.chords.filter(
      (chord) =>
        chord.function === "secondary" || chord.function === "borrowed",
    ).length;
    const label = `${key} ${mode} ${level}: ${roll.chords.map((c) => c.numeral).join(" ")}`;
    for (const broken of followsHarmony(roll.chords, { mode, level }))
      found.push({ ...broken, roll: label });
  }
  return { found, outside };
}

const rolls = new Map(
  LEVELS.flatMap((level) =>
    MODES.map((mode) => [`${level} ${mode}`, brokenOver500(level, mode)]),
  ),
);
const rulesBroken = (rule: BrokenRule["rule"]) =>
  [...rolls.values()]
    .flatMap(({ found }) => found)
    .filter((broken) => broken.rule === rule)
    .map((broken) => `${broken.roll} (${broken.message})`);

describe("random progressions follow the rules of harmony, 500 rolls per level and mode", () => {
  it("a secondary dominant always goes to its target, and never ends the progression", () => {
    expect(rulesBroken("secondary-resolves")).toEqual([]);
  });
  it("borrowed iv goes to I or V, ♭VII to I or IV, ♭VI to ♭VII or V, minor's IV to V or i", () => {
    expect(rulesBroken("borrowed-resolves")).toEqual([]);
  });
  it("V goes to I, vi or V7 (V–IV only in the simple level)", () => {
    expect(rulesBroken("dominant-resolves")).toEqual([]);
  });
  it("vii° goes home; ii goes to V or vii°; IV goes to V, I, ii or vii°", () => {
    expect(rulesBroken("leading-tone-resolves")).toEqual([]);
    expect(rulesBroken("predominant-moves")).toEqual([]);
  });
  it("starts on the tonic, and the last chord leads back to it", () => {
    expect(rulesBroken("ends-leading-home")).toEqual([]);
    for (const level of LEVELS)
      for (const mode of MODES) {
        const roll = randomizer
          .seeded(`${level}-${mode}-first`)
          .progression({ mode, level, bars: 8 });
        expect(roll.chords[0]!.degree).toBe(0);
      }
  });
  it("outside chords are spaced: never two side by side, at most one in any four", () => {
    expect(rulesBroken("outside-spacing")).toEqual([]);
  });
  it("no chord twice in a row, and the same root changes quality only as IV–iv–I", () => {
    expect(rulesBroken("no-repeat")).toEqual([]);
    expect(rulesBroken("mixture-order")).toEqual([]);
  });
  it("the color level still steps outside the key", () => {
    expect(rolls.get("color major")!.outside).toBeGreaterThan(100);
    expect(rolls.get("color minor")!.outside).toBeGreaterThan(50);
    for (const level of ["simple", "diatonic", "sevenths"])
      for (const mode of MODES)
        expect(rolls.get(`${level} ${mode}`)!.outside).toBe(0);
  });
});

describe("locks", () => {
  it("locked chords are kept, and the chords around them follow the rules", () => {
    const cases: { locked: (string | null)[]; level: RandomizerLevel }[] = [
      { locked: [null, "ii", null, null, null], level: "diatonic" },
      { locked: [null, null, "vi", null], level: "color" },
      { locked: [null, "vii°", null, null], level: "diatonic" },
      { locked: [null, null, null, "IV"], level: "color" },
      {
        locked: [null, "iii", null, null, null, "vi", null, null],
        level: "color",
      },
    ];
    for (const { locked, level } of cases)
      for (let seed = 1; seed <= 100; seed++) {
        const roll = randomizer.seeded(seed).progression({
          key: "C",
          level,
          bars: locked.length,
          locked,
        });
        locked.forEach((numeral, i) => {
          if (numeral) expect(roll.chords[i]!.numeral).toBe(numeral);
        });
        expect(
          followsHarmony(roll.chords, { mode: "major", level, locked }),
          roll.chords.map((c) => c.numeral).join(" "),
        ).toEqual([]);
      }
  });

  it("when locks leave no way to follow a rule, one rule gives way, beside the lock", () => {
    // I, ii (locked), then two chords: ii must go to V or vii°, which must resolve, and the last must
    // lead home. No two chords do all that, so the roll breaks the fewest rules it can: one.
    for (let seed = 1; seed <= 100; seed++) {
      const locked = [null, "ii", null, null];
      const roll = randomizer
        .seeded(seed)
        .progression({ key: "C", level: "diatonic", bars: 4, locked });
      expect(roll.chords[1]!.numeral).toBe("ii");
      const broken = followsHarmony(roll.chords, {
        mode: "major",
        level: "diatonic",
        locked,
      });
      expect(broken.length).toBeLessThanOrEqual(1);
    }
  });

  it("a rule gives way only where locked chords meet", () => {
    // V locked before a locked ii breaks "V goes to I, vi or V7", but nothing can change there.
    const roll = randomizer.seeded(1).progression({
      key: "C",
      level: "diatonic",
      bars: 4,
      locked: [null, "V", "ii", null],
    });
    expect(roll.chords.map((c) => c.numeral).slice(1, 3)).toEqual(["V", "ii"]);
    expect(
      followsHarmony(roll.chords, {
        mode: "major",
        level: "diatonic",
        locked: [null, "V", "ii", null],
      }),
    ).toEqual([]);
    expect(
      followsHarmony(roll.chords, { mode: "major", level: "diatonic" }).map(
        (broken) => broken.rule,
      ),
    ).toContain("dominant-resolves");
  });
});

describe("followsHarmony", () => {
  const chord = (
    numeral: string,
    symbol: string,
    fn: "tonic" | "predominant" | "dominant" | "secondary" | "borrowed",
    degree: number | null,
  ) => ({ numeral, symbol, function: fn, degree });
  const I = chord("I", "C", "tonic", 0);
  const ii = chord("ii", "Dm", "predominant", 1);
  const IV = chord("IV", "F", "predominant", 3);
  const V = chord("V", "G", "dominant", 4);
  const vi = chord("vi", "Am", "tonic", 5);
  const iv = chord("iv", "Fm", "borrowed", 3);
  const bVII = chord("bVII", "Bb", "borrowed", null);
  const V7ofii = chord("V7/ii", "A7", "secondary", null);
  const rules = (chords: ReturnType<typeof chord>[], level = "color") =>
    followsHarmony(chords, {
      mode: "major",
      level: level as RandomizerLevel,
    }).map((broken) => broken.rule);

  it("passes common progressions", () => {
    expect(rules([I, vi, ii, V])).toEqual([]);
    expect(rules([I, V7ofii, ii, V])).toEqual([]);
    expect(rules([I, IV, iv, I, V])).toEqual([]);
    expect(rules([I, bVII, IV])).toEqual([]);
    expect(rules([I, V, IV], "simple")).toEqual([]);
  });

  it("catches each kind of wrong turn", () => {
    expect(rules([I, V7ofii, IV, V])).toContain("secondary-resolves");
    expect(rules([I, ii, V7ofii])).toContain("secondary-resolves");
    expect(rules([I, iv, vi, V])).toContain("borrowed-resolves");
    expect(rules([I, bVII, V])).toContain("borrowed-resolves");
    expect(rules([I, V, ii, V])).toContain("dominant-resolves");
    expect(rules([I, V, IV], "diatonic")).toContain("dominant-resolves");
    expect(rules([I, ii, IV, V])).toContain("predominant-moves");
    expect(rules([I, IV, vi, V])).toContain("predominant-moves");
    expect(rules([I, V, I])).toContain("ends-leading-home");
    expect(rules([I, iv, bVII, I, V])).toContain("outside-spacing");
    expect(rules([I, V, V])).toContain("no-repeat");
    expect(rules([I, IV, iv, V])).toContain("mixture-order");
  });
});
