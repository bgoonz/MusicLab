import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Chord-Change Minute keeps the 40 most recently practised pairs: its finish() (cut out of the template
 * and run with stand-ins for the page) records a run and trims the saved records.
 */
const source = readFileSync(
  new URL("./chord-change-minute.html", import.meta.url),
  "utf8",
);

/** The text of `function name() { … }`, matched brace for brace. */
function cut(head: string) {
  const start = source.indexOf(head);
  let depth = 0;
  for (let i = source.indexOf("{", start); ; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0)
      return source.slice(start, i + 1);
  }
}

/** Finish a run of `pair` with these saved records, and return the records it keeps. */
function finishRun(records: Record<string, unknown>, pair: string) {
  const element = () => ({ textContent: "", classList: { remove() {} } });
  const finish = new Function(
    "records",
    "pairKey",
    "$",
    "lab",
    "select",
    "results",
    "format",
    "chordName",
    "showBusy",
    "showShapes",
    "preferences",
    "showUndo",
    `let running = true, run = 0, timer = null, count = 12;
    ${cut("function finish()")}
    return finish;`,
  )(
    records,
    () => pair,
    element,
    { clock: { stop() {} }, save() {}, announce() {}, result() {} },
    { seconds: { value: "60" } },
    [],
    () => "1:00",
    () => "C",
    () => {},
    () => {},
    () => ({}),
    () => {},
  ) as () => void;
  finish();
  return records;
}

describe("Chord-Change Minute: saved pairs", () => {
  it("keeps a pair just practised, dropping the one practised longest ago", () => {
    const records: Record<string, unknown> = {};
    for (let i = 0; i < 40; i++) records[`pair ${i}`] = { best: 5, last: [5] };
    // The oldest-added pair is practised again, then a new one: the next oldest goes, not it.
    finishRun(records, "pair 0");
    finishRun(records, "new pair");
    expect(Object.keys(records)).toHaveLength(40);
    expect(records).toHaveProperty("pair 0");
    expect(records).toHaveProperty("new pair");
    expect(records).not.toHaveProperty("pair 1");
  });
});

/** Practice my weakest pair: weakestPair, cut out of the template, picks the saved pair with the lowest best. */
const weakestPair = new Function(
  `${cut("function weakestPair(")}
  return weakestPair;`,
)() as (
  records: Record<string, { best: number; last: number[] }>,
) => { chords: string[]; seconds: string; best: number } | null;

describe("Chord-Change Minute: the weakest pair", () => {
  it("waits for two pairs with a best", () => {
    expect(weakestPair({})).toBeNull();
    expect(
      weakestPair({ "C ↔ G · 60 s": { best: 20, last: [20] } }),
    ).toBeNull();
  });
  it("picks the lowest best, with its chords and time", () => {
    expect(
      weakestPair({
        "C ↔ G · 60 s": { best: 20, last: [20] },
        "Am ↔ E · 30 s": { best: 7, last: [7] },
        "Cadd9 ↔ G · 60 s": { best: 12, last: [12] },
      }),
    ).toEqual({ chords: ["Am", "E"], seconds: "30", best: 7 });
  });
});
