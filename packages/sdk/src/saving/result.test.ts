import { expect, it } from "vitest";
import { sessionResult } from "./result";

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
