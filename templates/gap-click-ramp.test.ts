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
