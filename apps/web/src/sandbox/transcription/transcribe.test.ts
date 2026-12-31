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

test("the notes whose attacks are sure arrive beside the other lines, and an older worker's answer still does", async () => {
  const { transcribeSamples } = await import("./transcribe");
  const note = (midi: number) => ({
    midi,
    time: 1,
    duration: 1,
    velocity: 0.5,
  });
  const song = transcribeSamples(second, { lines: true });
  const [worker] = FakeWorker.all;
  const id = worker!.jobs[0]!.id;
  worker!.onmessage?.({
    data: {
      id,
      notes: [note(60), note(64)],
      lines: {
        solo: [],
        melody: [],
        bass: [],
        struck: [note(60)],
      },
    },
  });
  const heard = await song;
  expect(heard.lines?.struck).toEqual([note(60)]);
  const older = transcribeSamples(second, { lines: true });
  const next = FakeWorker.all.at(-1)!;
  next.onmessage?.({
    data: {
      id: next.jobs.at(-1)!.id,
      notes: [note(60)],
      lines: { solo: [], melody: [], bass: [] },
    },
  } as never);
  expect((await older).lines).toEqual({ solo: [], melody: [], bass: [] });
});

test("a passage longer than the app listens to says it was cut", async () => {
  const { transcribeSamples } = await import("./transcribe");
  const heard = async (seconds: number, options = {}) => {
    const answer = transcribeSamples(
      new Float32Array(22_050 * seconds),
      options,
    );
    const worker = FakeWorker.all.at(-1)!;
    worker.answer(worker.jobs.at(-1)!.id);
    const { seconds: listened, truncated } = await answer;
    return { listened, truncated };
  };
  expect(await heard(100)).toEqual({ listened: 90, truncated: true });
  expect(await heard(100, { from: 5, to: 95.0001 })).toEqual({
    listened: 90,
    truncated: false,
  });
  expect(await heard(100, { lines: true })).toEqual({
    listened: 100,
    truncated: false,
  });
});
