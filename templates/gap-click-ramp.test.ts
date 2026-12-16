import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Timing Trainer, Silent bars: what it saves. Its preferences() is cut out of the template and run with
 * stand-ins for the page.
 */
const source = readFileSync(
  new URL("./gap-click-ramp.html", import.meta.url),
  "utf8",
);
const gaps = source.slice(source.indexOf("function gapsMode("));
const block = /const preferences = \(\) => \(\{[\s\S]*?\n {4}\}\);/.exec(
  gaps,
)![0];

function saved(clock: { running: boolean; bpm: number }, startBpm: number) {
  const value = { value: "1" };
  return new Function(
    "lab",
    "startBpm",
    "$",
    "best",
    "clickSound",
    "on",
    "off",
    "step",
    "upTo",
    "countIn",
    "input",
    "beats",
    `${block}; return preferences();`,
  )(
    { clock },
    startBpm,
    () => value,
    0,
    value,
    value,
    value,
    value,
    value,
    value,
    value,
    { levels: [] },
  ) as { bpm: number };
}

describe("Timing Trainer: saved tempo", () => {
  it("saves the tempo play started at, not where the ramp has reached", () => {
    expect(saved({ running: true, bpm: 130 }, 100).bpm).toBe(100);
  });

  it("saves the tempo shown while stopped", () => {
    expect(saved({ running: false, bpm: 96 }, 100).bpm).toBe(96);
  });
});

describe("Timing Trainer: silent bars at random", () => {
  const randomBlock =
    /\/\* random-silence:start \*\/([\s\S]*?)\/\* random-silence:end \*\//.exec(
      source,
    )![1]!;
  const randomSilentBar = new Function(
    `${randomBlock}; return randomSilentBar;`,
  )() as (
    bar: number,
    run: number,
    share: number,
    random?: () => number,
  ) => boolean;

  it("never silences the first bar, nor a third bar in a row", () => {
    const always = () => 0;
    expect(randomSilentBar(0, 0, 0.5, always)).toBe(false);
    expect(randomSilentBar(1, 0, 0.5, always)).toBe(true);
    expect(randomSilentBar(2, 1, 0.5, always)).toBe(true);
    expect(randomSilentBar(3, 2, 0.5, always)).toBe(false);
  });

  it("silences about the chosen share of bars", () => {
    expect(randomSilentBar(4, 0, 0.25, () => 0.2)).toBe(true);
    expect(randomSilentBar(4, 0, 0.25, () => 0.3)).toBe(false);
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let run = 0,
      silent = 0,
      longest = 0;
    for (let bar = 0; bar < 4000; bar += 1) {
      const quiet = randomSilentBar(bar, run, 0.5, random);
      run = quiet ? run + 1 : 0;
      longest = Math.max(longest, run);
      if (quiet) silent += 1;
    }
    expect(longest).toBe(2);
    // 50% asked; the two-in-a-row cap brings it a little under.
    expect(silent / 4000).toBeGreaterThan(0.35);
    expect(silent / 4000).toBeLessThan(0.5);
  });

  it("allows 30 BPM everywhere the tempo is set", () => {
    expect(source).toContain('<lab-tempo clock min="30"');
    expect(source).toMatch(/"key": "bpm"[^}]*"min": 30/);
    expect(source).toMatch(/"key": "offbeatBpm"[^}]*"min": 30/);
    expect(source).toMatch(/"key": "top"[^}]*"min": 30/);
    expect(source).toContain('<input id="bpm" type="number" min="30"');
  });
});
