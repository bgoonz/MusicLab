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
