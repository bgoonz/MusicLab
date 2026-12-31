import { expect, it } from "vitest";
import { createReport, sessionResult } from "./result";

const names = (n: number) => Array.from({ length: n }, (_, i) => `item ${i}`);

it("keeps the first 30 missed items and the newest 60 right ones of a long session", () => {
  const sent = sessionResult({
    attempts: 200,
    missed: names(41),
    correctItems: names(75),
  });
  expect(sent.attempts).toBe(200);
  expect(sent.missed).toEqual(names(30));
  expect(sent.correctItems).toEqual(names(75).slice(-60));
});

it("still says what is wrong with a report", () => {
  expect(() => sessionResult({ attempts: -1 })).toThrow(/lab\.result/);
  expect(() => sessionResult({ missed: "C" as never })).toThrow(/lab\.result/);
  expect(() => sessionResult(null as never)).toThrow(/lab\.result/);
  expect(sessionResult({ summary: "Two rounds" })).toEqual({
    summary: "Two rounds",
  });
});

it("keeps what the modes before this one reported, and still replaces a mode's own report", () => {
  const sent: object[] = [];
  const report = createReport((result) => sent.push(result));
  const [notes, intervals, again] = [{}, {}, {}];
  report({ attempts: 19, correct: 14, missed: ["C4"] }, { part: notes });
  report({ attempts: 20, correct: 14, missed: ["E4", "C4"] }, { part: notes });
  report({ attempts: 1, correct: 1 }, { part: intervals });
  expect(sent.at(-1)).toEqual({
    attempts: 21,
    correct: 15,
    missed: ["E4", "C4"],
  });
  report({ attempts: 2, correct: 1 }, { part: intervals });
  report({ attempts: 1, correct: 0 }, { part: again });
  expect(sent.at(-1)).toMatchObject({ attempts: 23, correct: 15 });
});

it("a tool without modes replaces its report each time", () => {
  const sent: object[] = [];
  const report = createReport((result) => sent.push(result));
  report({ attempts: 1 });
  report({ attempts: 2 });
  expect(sent).toEqual([{ attempts: 1 }, { attempts: 2 }]);
});
