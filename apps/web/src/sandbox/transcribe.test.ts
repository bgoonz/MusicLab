import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { TranscribeAnswer, TranscribeJob } from "./transcribe-worker";

/** The note model's worker: jobs are kept, and the test answers them. */
class FakeWorker {
  static all: FakeWorker[] = [];
  jobs: TranscribeJob[] = [];
  ended = false;
  onmessage: ((event: { data: TranscribeAnswer }) => void) | null = null;
  onerror: unknown = null;
  constructor() {
    FakeWorker.all.push(this);
  }
  postMessage(job: TranscribeJob) {
    this.jobs.push(job);
  }
  terminate() {
    this.ended = true;
  }
  answer(id: number) {
    this.onmessage?.({
      data: {
        id,
        notes: [{ midi: 60, time: 0, duration: 1, velocity: 0.5 }],
      },
    });
  }
}

beforeEach(() => {
  FakeWorker.all = [];
  vi.resetModules();
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("location", { href: "http://localhost/" });
});
afterEach(() => vi.unstubAllGlobals());

const second = new Float32Array(22_050);

test("opening another song stops the first, so the second doesn't wait behind it", async () => {
  const { transcribeSamples } = await import("./transcribe");
  const first = transcribeSamples(second, { lines: true });
  const stopped = expect(first).rejects.toThrow("Stopped listening.");
  const next = transcribeSamples(second, { lines: true });
  await stopped;
  const [before, now] = FakeWorker.all;
  expect(before?.ended).toBe(true);
  now!.answer(now!.jobs[0]!.id);
  expect((await next).notes).toHaveLength(1);
});

test("a passage someone else is waiting for survives a song being stopped", async () => {
  const { cancelSongTranscription, transcribeSamples } =
    await import("./transcribe");
  const passage = transcribeSamples(second);
  const song = transcribeSamples(second, { lines: true });
  const stopped = expect(song).rejects.toThrow("Stopped listening.");
  cancelSongTranscription();
  await stopped;
  const [worker] = FakeWorker.all;
  expect(worker?.ended).toBe(false);
  worker!.answer(worker!.jobs[0]!.id);
  expect((await passage).notes).toHaveLength(1);
});

test("stopping when no song is being heard does nothing", async () => {
  const { cancelSongTranscription, transcribeSamples } =
    await import("./transcribe");
  const song = transcribeSamples(second, { lines: true });
  const [worker] = FakeWorker.all;
  worker!.answer(worker!.jobs[0]!.id);
  await song;
  cancelSongTranscription();
  expect(worker?.ended).toBe(false);
});
