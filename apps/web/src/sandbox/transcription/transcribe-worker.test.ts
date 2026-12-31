import { afterEach, expect, it, vi } from "vitest";
import type { TranscribeAnswer, TranscribeJob } from "./transcribe-worker";

/** Each song waits until the test says how the model did with it. */
const songs: { resolve(): void; reject(error: Error): void }[] = [];
vi.mock("@spotify/basic-pitch", () => ({
  BasicPitch: class {
    evaluateModel = () =>
      new Promise<void>((resolve, reject) => songs.push({ resolve, reject }));
  },
}));

afterEach(() => vi.unstubAllGlobals());

const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

it("goes on to a song already waiting when the model fails out of reach, and fails only the one it heard", async () => {
  const answers: TranscribeAnswer[] = [];
  const page = {
    failed: (_: unknown) => {},
    onmessage: (_: { data: TranscribeJob }) => {},
    addEventListener: (_: string, heard: (event: unknown) => void) =>
      (page.failed = heard),
    postMessage: (answer: TranscribeAnswer) => answers.push(answer),
  };
  vi.stubGlobal("self", page);
  await import("./transcribe-worker");
  const job = (id: number) =>
    page.onmessage({
      data: { id, modelUrl: "", samples: new Float32Array(22_050) },
    });
  job(1);
  job(2);
  job(3);
  await settled();
  expect(songs).toHaveLength(1);
  // TensorFlow rejects promises nothing awaits; the first song's own never settles.
  page.failed({ reason: new Error("no memory") });
  page.failed({ reason: new Error("no memory") });
  await settled();
  expect(answers).toEqual([{ id: 1, error: "no memory" }]);
  expect(songs).toHaveLength(2);
  songs[1]!.resolve();
  await settled();
  expect(answers[1]).toMatchObject({ id: 2, notes: [] });
  // A job that failed in the usual way lets the next one go too.
  songs[2]!.reject(new Error("bad song"));
  await settled();
  expect(answers[2]).toEqual({ id: 3, error: "bad song" });
});
