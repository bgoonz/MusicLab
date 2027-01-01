import { beforeEach, expect, it, vi } from "vitest";
import { mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));

interface Result {
  isFinal: boolean;
  0: { transcript: string };
}
interface Listening {
  onresult:
    | ((event: { resultIndex: number; results: Result[] }) => void)
    | null;
  onend: () => void;
}
const { made } = vi.hoisted(() => ({ made: [] as unknown[] }));
vi.mock("../../services/lessons/speech", () => ({
  speechSupported: () => true,
  recognizer: () =>
    class {
      onresult = null;
      constructor() {
        made.push(this);
      }
      start() {}
      abort() {}
    },
}));

import { useTranscriber } from "./useTranscriber";

let said: string[];
let on: boolean;
beforeEach(() => {
  made.length = 0;
  said = [];
  on = true;
  vi.stubGlobal("navigator", { language: "en" });
});
const listen = () =>
  mount(() => useTranscriber(on, (text) => void said.push(text)));
const hear = (transcript: string, isFinal: boolean) =>
  (made[0] as Listening).onresult?.({
    resultIndex: 0,
    results: [{ isFinal, 0: { transcript } }],
  });

it("ending the lesson keeps the words still being recognized, once", () => {
  const transcriber = listen();
  hear("play it again", false);
  expect(said).toEqual([]);
  transcriber.result.finish();
  expect(said).toEqual(["play it again"]);
  // The effect's own cleanup, after the lesson ended.
  on = false;
  transcriber.render();
  expect(said).toEqual(["play it again"]);
});

it("muting or turning the transcript off keeps them too", () => {
  const transcriber = listen();
  hear("one more time", false);
  on = false;
  transcriber.render();
  expect(said).toEqual(["one more time"]);
});

it("doesn't repeat a finished phrase", () => {
  const transcriber = listen();
  hear("and stop", false);
  hear("and stop", true);
  transcriber.result.finish();
  expect(said).toEqual(["and stop"]);
});
