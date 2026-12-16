import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "../packages/protocol/src/index";

/**
 * Bryan, 16 December 2026: every tool with a tempo starts at 70 BPM or less. Only first-run defaults:
 * a musician's saved tempo, and the written tempo of a score, chart or recording, stay as they are.
 */
const MAX_START_BPM = 70;

/** BPM settings that are not where a tool starts: how much to speed up by, and where a ramp stops. */
const NOT_A_START = new Set([
  "step", // gap-click-ramp: speed up each cycle by
  "top", // gap-click-ramp: the silent-bars ramp stops here (step defaults to 0)
  "rampTo", // chord-play-along: performance tempo a ramp climbs to
  "trainerStep", // standard-metronome: speed up by
  "trainerTop", // standard-metronome: the trainer stops here
  "spread", // gap-click-ramp: tempo switch, how far apart (checked with "target" below)
]);

/**
 * Held by the template quality session (branch claude/template-quality-improvements-35cb93), which
 * was sent the changes on 16 December. Take a file off this list once that branch is merged.
 */
const PENDING = new Set([
  "chord-play-along.html",
  "gap-click-ramp.html",
  "groove-pads.html",
  "rhythm-reading.html",
  "sight-reading-listen.html",
  "standard-metronome.html",
  "trade-fours.html",
]);

const dirs = [
  { label: "templates", dir: import.meta.dirname },
  {
    label: "AI builder examples",
    dir: join(import.meta.dirname, "../packages/generator/examples"),
  },
];

/** Every starting tempo a tool ships with: manifest defaults and <lab-tempo value>. */
function startingTempos(source: string) {
  const found: { where: string; bpm: number }[] = [];
  const settings = parseToolFile(source).manifest.settings ?? [];
  const defaults = Object.fromEntries(
    settings.map((setting) => [setting.key, setting.default]),
  );
  for (const setting of settings) {
    if (setting.type !== "number" || setting.unit !== "BPM") continue;
    if (NOT_A_START.has(setting.key)) continue;
    const bpm = Number(setting.default);
    if (setting.key === "target" && typeof defaults.spread === "number") {
      // Tempo switch plays target − spread, target and target + spread.
      found.push({
        where: "setting target + spread",
        bpm: bpm + defaults.spread,
      });
    } else found.push({ where: `setting ${setting.key}`, bpm });
  }
  for (const match of source.matchAll(/<lab-tempo\b[^>]*\bvalue="(\d+)"/g))
    found.push({ where: "<lab-tempo value>", bpm: Number(match[1]) });
  return found;
}

describe("default tempo", () => {
  for (const { label, dir } of dirs) {
    const files = readdirSync(dir).filter((file) => file.endsWith(".html"));
    it(`finds the ${label}`, () => {
      expect(files.length).toBeGreaterThan(5);
    });
    for (const file of files) {
      const pending = label === "templates" && PENDING.has(file);
      it.skipIf(pending)(
        `${label}/${file} starts at ${MAX_START_BPM} BPM or less`,
        () => {
          const source = readFileSync(join(dir, file), "utf8");
          const tooFast = startingTempos(source).filter(
            ({ bpm }) => bpm > MAX_START_BPM,
          );
          expect(tooFast).toEqual([]);
        },
      );
    }
  }

  it("still lists only templates that are too fast as pending", () => {
    // Once the template quality branch is merged, this fails until PENDING is emptied.
    for (const file of PENDING) {
      const source = readFileSync(join(import.meta.dirname, file), "utf8");
      expect(
        startingTempos(source).some(({ bpm }) => bpm > MAX_START_BPM),
        file,
      ).toBe(true);
    }
  });
});
