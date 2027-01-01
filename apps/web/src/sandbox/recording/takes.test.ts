import { clockShift } from "@practice-lab/sdk/output-time";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepDataOnDevice } from "../../services/account/keep-data";

vi.mock("../../services/account/keep-data", () => ({
  keepDataOnDevice: vi.fn(async () => true),
}));
import { MAKEUP_TARGET } from "../../services/recordings/makeup-gain";
import { TAKES_LIMITS, type TakesState } from "@practice-lab/protocol";
import {
  memoryTakeStore,
  takesChanged,
  type StoredTake,
} from "../../services/recordings/tool-takes";
import {
  TakeHost,
  browserTakeEnv,
  trimPeaks,
  type AudioLike,
  type MediaRecorderLike,
  type TakeEnv,
} from "./takes";

/** A fake browser: time moves only when the test says, the microphone and recorder are stand-ins. */
function fakeEnv(options: { refuseMic?: boolean; heardDelay?: number } = {}) {
  let now = 1_000_000;
  const timers = new Map<
    number,
    { at: number; fn: () => void; every?: number }
  >();
  let nextTimer = 1;
  const tracks: { stopped: boolean }[] = [];
  const recorders: (MediaRecorderLike & { chunk(bytes: number): void })[] = [];
  const audios: (AudioLike & { played: number[]; gain: number })[] = [];
  const transcribed: { from?: number; to?: number; offset?: number }[] = [];
  const env: TakeEnv = {
    now: () => now,
    async openInput() {
      if (options.refuseMic)
        throw Object.assign(new Error("Permission denied"), {
          name: "NotAllowedError",
        });
      const track = {
        stopped: false,
        stop() {
          this.stopped = true;
        },
      };
      tracks.push(track);
      return {
        stream: { getTracks: () => [track] } as unknown as MediaStream,
        stop: () => track.stop(),
      };
    },
    createRecorder() {
      const recorder = {
        mimeType: "audio/webm;codecs=opus",
        state: "inactive",
        ondataavailable: null as ((event: { data: Blob }) => void) | null,
        onstop: null as (() => void) | null,
        start() {
          this.state = "recording";
        },
        stop() {
          this.state = "inactive";
          this.ondataavailable?.({ data: new Blob(["end"]) });
          this.onstop?.();
        },
        chunk(bytes: number) {
          this.ondataavailable?.({ data: new Blob([new Uint8Array(bytes)]) });
        },
      };
      recorders.push(recorder);
      return recorder;
    },
    createAudio(gain = 1) {
      const audio = {
        gain,
        src: "",
        currentTime: 0,
        volume: 1,
        paused: true,
        onended: null,
        played: [] as number[],
        async play() {
          this.paused = false;
          this.played.push(this.currentTime);
        },
        pause() {
          this.paused = true;
        },
      };
      audios.push(audio);
      return audio;
    },
    objectUrl: () => "blob:take",
    revokeUrl: () => {},
    peaks: async () => Array.from({ length: 10 }, (_, i) => i / 10),
    async transcribe(
      _blob: Blob,
      options: { from?: number; to?: number; offset?: number },
    ) {
      transcribed.push(options);
      return {
        notes: [{ midi: 60, time: 0.5, duration: 0.25, velocity: 0.7 }],
        seconds: 2,
        truncated: false,
      };
    },
    latencyMs: () => 50,
    heardDelay: async () => options.heardDelay ?? 0,
    setTimeout: (fn, ms) => {
      const id = nextTimer++;
      timers.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeout: (id) => {
      timers.delete(id);
    },
    setInterval: (fn, ms) => {
      const id = nextTimer++;
      timers.set(id, { at: now + ms, fn, every: ms });
      return id;
    },
    clearInterval: (id) => {
      timers.delete(id);
    },
  };
  const advance = (ms: number) => {
    const until = now + ms;
    for (;;) {
      const due = [...timers.entries()]
        .filter(([, t]) => t.at <= until)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      const [id, timer] = due;
      now = timer.at;
      if (timer.every) timer.at += timer.every;
      else timers.delete(id);
      timer.fn();
    }
    now = until;
  };
  return { env, advance, tracks, recorders, audios, transcribed };
}

function setup(
  options: {
    owner?: string;
    fromCommunity?: boolean;
    refuseMic?: boolean;
    /** The headphones' delay in seconds. */
    heardDelay?: number;
    answer?: boolean;
    takes?: StoredTake[];
    onePress?: boolean;
    /** The browser can't store another take. */
    full?: () => boolean;
  } = {},
) {
  const fake = fakeEnv(options);
  const store = memoryTakeStore(options.takes, options.full);
  const states: TakesState[] = [];
  const questions: string[] = [];
  const downloads: string[] = [];
  const notKept: { message: string; save: () => void }[] = [];
  const reference = {
    started: [] as { at: number; time?: number; rate?: number }[],
    stopped: 0,
  };
  const host = new TakeHost({
    owner: options.owner ?? "sing-back",
    ...(options.fromCommunity ? { fromCommunity: () => true } : {}),
    toolTitle: "Sing-Back",
    store,
    env: fake.env,
    confirm: async (prompt) => {
      questions.push(prompt.title);
      return options.answer ?? true;
    },
    download: (name) => downloads.push(name),
    ...(options.onePress !== undefined
      ? { onePress: () => options.onePress! }
      : {}),
    reference: {
      start: (at, time, rate) => {
        reference.started.push({ at, time, rate });
        return { time: time ?? 12, rate: rate ?? 0.75 };
      },
      stop: () => {
        reference.stopped += 1;
      },
    },
    onState: (state) => states.push(state),
    onNotKept: (message, save) => notKept.push({ message, save }),
  });
  return {
    ...fake,
    host,
    store,
    states,
    questions,
    downloads,
    notKept,
    reference,
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function stored(
  id: string,
  owner: string,
  extra: Partial<StoredTake> = {},
): StoredTake {
  return {
    id,
    owner,
    tool: owner,
    name: id,
    note: "",
    createdAt: 1,
    duration: 4,
    startBar: null,
    bpm: null,
    rate: 1,
    refStart: null,
    offset: 0.5,
    mime: "audio/webm",
    bytes: 10,
    blob: new Blob(["x"]),
    peaks: [0.5],
    data: null,
    ...extra,
  };
}

describe("the app's take recorder", () => {
  it("records only after the musician pressed something", async () => {
    const { host } = setup();
    await expect(host.handle({ action: "record" }, false)).rejects.toThrow(
      /button the musician presses/,
    );
  });

  it("records a take that begins after a count-in and keeps it on the device", async () => {
    const { host, advance, recorders, tracks, states, store } = setup();
    const { id, startAt } = (await host.handle(
      { action: "record", startAt: 1_002_000, bpm: 120, startBar: 0 },
      true,
    )) as { id: string; startAt: number };
    expect(startAt).toBe(1_002_000);
    expect(host.state.status).toBe("waiting");
    advance(2_500);
    expect(host.state).toMatchObject({ status: "recording", take: id });
    expect(host.state.time).toBeCloseTo(0.5);
    recorders[0]!.chunk(500);
    advance(3_500);
    const take = await host.stop();
    expect(take).toMatchObject({
      id,
      name: "Take 1",
      startBar: 0,
      bpm: 120,
      mine: true,
      refStart: null,
      rate: 1,
    });
    expect(take!.duration).toBeCloseTo(4);
    expect(tracks[0]!.stopped).toBe(true);
    // The count-in (2 s) and this device's microphone delay (50 ms) are skipped on replay.
    expect((await store.get(id))!.offset).toBeCloseTo(2.05);
    expect(states.at(-1)).toMatchObject({
      status: "idle",
      count: 1,
      finished: { id },
    });
    // Asks the browser to keep the take (D-5: Safari clears it after seven days otherwise).
    expect(vi.mocked(keepDataOnDevice)).toHaveBeenCalled();
  });

  it("says the microphone went away when a take ends by itself, and nothing about an ordinary Stop", async () => {
    const { host, advance, recorders, states } = setup();
    await host.handle({ action: "record" }, true);
    recorders[0]!.chunk(500);
    advance(3_000);
    // The browser stops the recorder: the track it records ended.
    recorders[0]!.stop();
    await vi.waitFor(() => expect(states.at(-1)!.finished).toBeTruthy());
    expect(states.at(-1)!.stopped).toMatch(/microphone went away.*is kept/);

    advance(2_000);
    await host.handle({ action: "record" }, true);
    recorders[1]!.chunk(500);
    advance(3_000);
    await host.stop();
    expect(states.at(-1)!.finished).toBeTruthy();
    expect(states.at(-1)!.stopped).toBeUndefined();
  });

  it("moves a take played along with something back by the headphones' delay, and leaves a free take", async () => {
    const { host, advance, recorders, store } = setup({ heardDelay: 0.2 });
    const offsetOf = async (request: {
      startAt?: number;
      withReference?: true;
    }) => {
      const { id } = (await host.handle(
        { action: "record", ...request },
        true,
      )) as { id: string };
      recorders.at(-1)!.chunk(500);
      advance(3_000);
      await host.stop();
      return (await store.get(id))!.offset;
    };
    expect(await offsetOf({ withReference: true })).toBeCloseTo(0.25);
    expect(await offsetOf({ startAt: 1_004_000 })).toBeCloseTo(1.25);
    expect(await offsetOf({})).toBeCloseTo(0.05);
  });

  it("keeps a take before reading its waveform, so closing the page meanwhile doesn't lose it", async () => {
    const { host, env, advance, recorders, store } = setup();
    let read: (peaks: number[]) => void = () => {};
    env.peaks = () => new Promise((resolve) => (read = resolve));
    const { id } = (await host.handle({ action: "record" }, true)) as {
      id: string;
    };
    recorders[0]!.chunk(500);
    advance(3_000);
    const stopped = host.stop();
    await vi.waitFor(async () => expect(await store.get(id)).toBeTruthy());
    expect((await store.get(id))!.peaks).toEqual([]);
    read([0.5, 0.5]);
    await stopped;
    expect((await store.get(id))!.peaks.length).toBeGreaterThan(0);
  });

  it("leaves a take renamed or deleted while its waveform is read as it is by then", async () => {
    const { host, env, advance, recorders, store } = setup();
    let read: (peaks: number[]) => void = () => {};
    env.peaks = () => new Promise((resolve) => (read = resolve));
    const record = async () => {
      await host.handle({ action: "record" }, true);
      recorders.at(-1)!.chunk(500);
      advance(3_000);
      const done = host.stop();
      await flush();
      return { done, id: (await store.all()).at(-1)!.id };
    };
    const first = await record();
    await host.rename(first.id, "Solo");
    read([0.5]);
    expect(await first.done).toMatchObject({ name: "Solo" });
    expect((await store.get(first.id))!.peaks.length).toBeGreaterThan(0);
    const second = await record();
    await host.remove(second.id);
    read([0.5]);
    expect(await second.done).toBeNull();
    expect((await store.all()).map(({ name }) => name)).toEqual(["Solo"]);
  });

  it("keeps a take the browser can't store in the page, to hear and save", async () => {
    let full = true;
    const { host, advance, recorders, states, downloads, notKept, audios } =
      setup({ full: () => full });
    await host.handle({ action: "record" }, true);
    recorders[0]!.chunk(500);
    advance(3_000);
    const take = await host.stop();
    expect(take).toMatchObject({ name: "Take 1" });
    await flush();
    expect(states.at(-1)).toMatchObject({
      finished: { id: take!.id },
      stopped: expect.stringContaining("Save it before you close"),
    });
    expect(await host.list()).toHaveLength(1);
    expect(host.isHeld(take!.id)).toBe(true);
    await host.playFromApp(take!.id);
    expect(audios).toHaveLength(1);
    expect(notKept[0]!.message).toContain("“Take 1” isn't kept");
    notKept[0]!.save();
    expect(downloads).toEqual(["Take 1.webm"]);
    // Room again: the next change to it stores it.
    full = false;
    await host.rename(take!.id, "Solo");
    expect(host.isHeld(take!.id)).toBe(false);
    expect(await host.list()).toMatchObject([{ name: "Solo" }]);
  });

  it("plays a quiet take louder, as one gain to -6 dBFS, and keeps its file as recorded", async () => {
    const { host, env, advance, recorders, audios, store } = setup();
    // A faint microphone: the loudest moment is -28 dBFS.
    env.peaks = async () => [0.01, 0.04, 0.02];
    const { id } = (await host.handle({ action: "record" }, true)) as {
      id: string;
    };
    advance(500);
    recorders[0]!.chunk(500);
    advance(2_000);
    await host.stop();
    const saved = (await store.get(id))!;
    expect(saved.gain! * 0.0405).toBeLessThanOrEqual(MAKEUP_TARGET + 1e-9);
    expect(saved.gain).toBeCloseTo(MAKEUP_TARGET / 0.0405, 6);
    await host.handle({ action: "play", id }, false);
    expect(audios[0]!.gain).toBe(saved.gain);
    // A take from before this change has no gain, and plays as it was.
    const old = stored("take-old00001", "sing-back");
    expect(old.gain).toBeUndefined();
    const second = setup({ takes: [old] });
    await second.host.handle({ action: "play", id: old.id }, false);
    expect(second.audios[0]!.gain).toBe(1);
  });

  it("plays a take from a point in its music, lined up with the reference", async () => {
    const take = stored("take-aaaa1111", "sing-back", {
      refStart: 10,
      rate: 0.5,
    });
    const { host, audios, reference, advance } = setup({ takes: [take] });
    await host.handle(
      {
        action: "play",
        id: take.id,
        from: 1,
        startAt: 1_000_500,
        withReference: true,
      },
      false,
    );
    expect(reference.started).toEqual([
      { at: 1_000_500, time: 10.5, rate: 0.5 },
    ]);
    expect(audios[0]!.played).toEqual([]);
    advance(500);
    expect(audios[0]!.played).toEqual([1.5]);
    expect(host.state).toMatchObject({ status: "playing", take: take.id });
    await host.handle({ action: "stop" }, false);
    expect(audios[0]!.paused).toBe(true);
    expect(reference.stopped).toBe(1);
    expect(host.state.status).toBe("idle");
  });

  it("records with the reference, keeping where it started and its speed", async () => {
    const { host, reference } = setup();
    await host.handle({ action: "record", withReference: true }, true);
    const take = await host.stop();
    expect(reference.started).toHaveLength(1);
    expect(take).toBeNull(); // too short to keep
    const second = setup();
    await second.host.handle({ action: "record", withReference: true }, true);
    second.advance(1_000);
    expect(await second.host.stop()).toMatchObject({
      refStart: 12,
      rate: 0.75,
    });
  });

  it("lets the microphone go when the browser can't record from it", async () => {
    for (const broken of ["made", "started"]) {
      const { host, env, tracks } = setup();
      const create = env.createRecorder;
      env.createRecorder = (...args) => {
        const fail = (): never => {
          throw new Error("not supported");
        };
        if (broken === "made") return fail();
        return Object.assign(create(...args), { start: fail });
      };
      await expect(host.handle({ action: "record" }, true)).rejects.toThrow();
      expect(tracks.map((track) => track.stopped)).toEqual([true]);
    }
  });

  it("stops the reference once, also when the browser ends the recording itself", async () => {
    const own = setup();
    await own.host.handle({ action: "record", withReference: true }, true);
    own.advance(1_000);
    await own.host.stop();
    expect(own.reference.stopped).toBe(1);

    const ended = setup();
    await ended.host.handle({ action: "record", withReference: true }, true);
    ended.advance(1_000);
    ended.recorders[0]!.stop();
    await flush();
    expect(ended.reference.stopped).toBe(1);
  });

  /** The browser's microphone prompt stays open until `allow` is called. */
  function promptOpen(fake: ReturnType<typeof setup>) {
    const open = fake.env.openInput;
    const presses: (() => void)[] = [];
    fake.env.openInput = async () => {
      await new Promise<void>((resolve) => presses.push(resolve));
      return open();
    };
    return { presses, allow: () => presses.forEach((press) => press()) };
  }

  it("doesn't record when Stop was pressed while the browser asked for the microphone", async () => {
    const fake = setup();
    const prompt = promptOpen(fake);
    const record = fake.host.handle({ action: "record" }, true);
    const outcome = expect(record).rejects.toThrow(/was stopped/);
    await flush();
    expect(await fake.host.stop()).toBeNull();
    prompt.allow();
    await outcome;
    expect(fake.recorders).toHaveLength(0);
    expect(fake.tracks[0]!.stopped).toBe(true);
    // The next take isn't held back by that Stop.
    fake.advance(1_000);
    const again = fake.host.handle({ action: "record" }, true);
    await flush();
    prompt.allow();
    await again;
    expect(fake.recorders).toHaveLength(1);
  });

  it("doesn't listen when Stop was pressed while the browser asked for the microphone", async () => {
    const fake = setup();
    const prompt = promptOpen(fake);
    const listen = fake.host.handle({ action: "listen", seconds: 2 }, true);
    void listen.catch(() => {});
    await flush();
    await fake.host.stop();
    prompt.allow();
    await flush();
    expect(fake.recorders).toHaveLength(0);
    expect(fake.tracks[0]!.stopped).toBe(true);
    await expect(listen).rejects.toThrow(/was stopped/);
  });

  it("opens one microphone when more is asked for while listening waits for the prompt", async () => {
    const fake = setup();
    const prompt = promptOpen(fake);
    const first = fake.host.handle({ action: "listen", seconds: 2 }, true);
    await flush();
    fake.advance(1_000);
    const more = [
      fake.host.handle({ action: "listen", seconds: 2 }, true),
      fake.host.handle({ action: "record" }, true),
    ];
    for (const request of more) void request.catch(() => {});
    await flush();
    expect(prompt.presses).toHaveLength(1);
    for (const request of more) await expect(request).rejects.toThrow();
    prompt.allow();
    await flush();
    fake.advance(2_500);
    expect(await first).toMatchObject({ seconds: 2 });
  });

  it("stops by itself at the time limit and when the take gets too large", async () => {
    const { host, advance, states, recorders } = setup();
    await host.handle({ action: "record", maxSeconds: 2 }, true);
    advance(2_200);
    await flush();
    expect(states.at(-1)).toMatchObject({
      status: "idle",
      stopped: expect.stringContaining("time limit"),
    });
    advance(1_000);
    await host.handle({ action: "record" }, true);
    advance(1_000);
    recorders[1]!.chunk(TAKES_LIMITS.maxBytes);
    await flush();
    expect(states.at(-1)).toMatchObject({
      status: "idle",
      stopped: expect.stringContaining("too large"),
    });
  });

  it("starts one recorder when two requests arrive in the same moment", async () => {
    const { host, recorders, tracks } = setup();
    const both = await Promise.allSettled([
      host.handle({ action: "record" }, true),
      host.handle({ action: "record" }, true),
    ]);
    expect(both.map((result) => result.status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
    const refused = both.find((result) => result.status === "rejected");
    expect(String((refused as PromiseRejectedResult).reason)).toMatch(
      /Already recording/,
    );
    // One recorder and one open microphone, and closing the tool lets go of it.
    expect(recorders).toHaveLength(1);
    expect(tracks).toHaveLength(1);
    host.dispose();
    await flush();
    expect(tracks.every((track) => track.stopped)).toBe(true);
  });

  it("reads its takes again when one was deleted in Saved recordings, until the tool closes", async () => {
    const page = new EventTarget();
    vi.stubGlobal("addEventListener", page.addEventListener.bind(page));
    vi.stubGlobal("removeEventListener", page.removeEventListener.bind(page));
    vi.stubGlobal("dispatchEvent", page.dispatchEvent.bind(page));
    const { host, store, states } = setup({
      takes: [
        stored("take-aaaa1111", "sing-back"),
        stored("take-bbbb2222", "sing-back"),
      ],
    });
    await flush();
    expect(host.state.count).toBe(2);
    await store.delete("take-aaaa1111");
    takesChanged();
    await flush();
    expect(host.state.count).toBe(1);
    host.dispose();
    const told = states.length;
    takesChanged();
    await flush();
    expect(states).toHaveLength(told);
    vi.unstubAllGlobals();
  });

  it("refuses a second recording, starts too close together, and pauses after the microphone is refused", async () => {
    const { host, advance } = setup();
    await host.handle({ action: "record" }, true);
    await expect(host.handle({ action: "record" }, true)).rejects.toThrow(
      /Already recording/,
    );
    await host.stop();
    await expect(host.handle({ action: "record" }, true)).rejects.toThrow(
      /Wait a moment/,
    );
    advance(1_000);
    await expect(
      host.handle(
        {
          action: "record",
          startAt: 1_000_000 + 1_000 + TAKES_LIMITS.maxLeadMs + 10,
        },
        true,
      ),
    ).rejects.toThrow(/within 30 seconds/);

    const refused = setup({ refuseMic: true });
    await expect(
      refused.host.handle({ action: "record" }, true),
    ).rejects.toThrow(/permission|blocked/);
    refused.advance(2_000);
    await expect(
      refused.host.handle({ action: "record" }, true),
    ).rejects.toThrow(/was refused a moment ago/);
  });

  it("doesn't pause after a busy microphone: it can be tried again at once", async () => {
    const { host, env, advance } = setup();
    let busy = true;
    const open = env.openInput;
    env.openInput = async () => {
      if (busy)
        throw Object.assign(new Error("Could not start audio source"), {
          name: "NotReadableError",
        });
      return open();
    };
    await expect(host.handle({ action: "record" }, true)).rejects.toThrow(
      /in use by another app/,
    );
    busy = false;
    // Past the ordinary spacing between starts, well short of the refusal pause.
    advance(1_200);
    await expect(host.handle({ action: "record" }, true)).resolves.toBeTruthy();
  });

  it("refuses to record when the device holds too many takes", async () => {
    const full = Array.from({ length: TAKES_LIMITS.maxCount }, (_, i) =>
      stored(`take-full${String(i).padStart(4, "0")}`, "other"),
    );
    const { host } = setup({ takes: full });
    await expect(host.handle({ action: "record" }, true)).rejects.toThrow(
      /Delete some/,
    );
  });

  it("keeps a new name and new notes that arrive at once", async () => {
    const { host } = setup({ takes: [stored("take-mine0001", "sing-back")] });
    await Promise.all([
      host.handle(
        { action: "rename", id: "take-mine0001", name: "Best" },
        false,
      ),
      host.handle({ action: "note", id: "take-mine0001", note: "Slow" }, false),
    ]);
    expect((await host.list())[0]).toMatchObject({
      name: "Best",
      note: "Slow",
    });
  });

  it("lists this tool's takes, and others' only for tools that aren't from the community", async () => {
    const takes = [
      stored("take-mine0001", "sing-back"),
      stored("take-othr0001", "rhythm-reading"),
    ];
    const own = setup({ takes });
    expect((await own.host.list()).map((t) => t.id)).toEqual(["take-mine0001"]);
    expect((await own.host.list(true)).map((t) => [t.id, t.mine])).toEqual([
      ["take-mine0001", true],
      ["take-othr0001", false],
    ]);
    await expect(
      own.host.handle(
        { action: "rename", id: "take-othr0001", name: "Mine now" },
        false,
      ),
    ).rejects.toThrow(/no take of this tool/);

    const community = setup({ owner: "community:abc", takes });
    expect(await community.host.list(true)).toEqual([]);
    await expect(
      community.host.handle({ action: "play", id: "take-mine0001" }, false),
    ).rejects.toThrow(/no take/);
    await expect(
      community.host.handle({ action: "peaks", id: "take-mine0001" }, false),
    ).rejects.toThrow(/no take/);
  });

  it("keeps a copy of a community tool to its own takes, under its new id (E1)", async () => {
    const takes = [
      stored("take-mine0001", "drone-a1b2c3"),
      stored("take-othr0001", "sing-back"),
    ];
    const { host } = setup({
      owner: "drone-a1b2c3",
      fromCommunity: true,
      takes,
    });
    expect((await host.list(true)).map((t) => t.id)).toEqual(["take-mine0001"]);
    for (const action of [
      "play",
      "peaks",
      "get",
      "transcribe",
      "save",
    ] as const)
      await expect(
        host.handle({ action, id: "take-othr0001" }, true),
      ).rejects.toThrow(/no take/);
  });

  it("saves on one press in the app's own templates, and still asks a tool it didn't write", async () => {
    const take = stored("take-mine0001", "sing-back", { name: "Verse" });
    const own = setup({ takes: [take], onePress: true });
    expect(
      await own.host.handle({ action: "save", id: take.id }, true),
    ).toEqual({ saved: true, name: "Verse.webm" });
    expect(own.questions).toEqual([]);
    expect(own.downloads).toEqual(["Verse.webm"]);
    // No press just now: the app asks, even in its own template.
    await own.host.handle({ action: "save", id: take.id }, false);
    expect(own.questions).toEqual(["Save Verse.webm?"]);

    const other = setup({ takes: [take], onePress: false });
    await other.host.handle({ action: "save", id: take.id }, true);
    expect(other.questions).toEqual(["Save Verse.webm?"]);
  });

  it("asks the musician before a tool deletes or saves a take, and backs off after Cancel", async () => {
    const take = stored("take-mine0001", "sing-back", {
      name: "Verse: take 2",
    });
    const yes = setup({ takes: [take] });
    expect(
      await yes.host.handle({ action: "save", id: take.id }, false),
    ).toEqual({ saved: true, name: "Verse- take 2.webm" });
    expect(yes.downloads).toEqual(["Verse- take 2.webm"]);
    expect(
      await yes.host.handle({ action: "remove", id: take.id }, false),
    ).toBe(true);
    expect(yes.questions).toEqual([
      "Save Verse- take 2.webm?",
      "Delete “Verse: take 2”?",
    ]);
    expect(await yes.store.get(take.id)).toBeUndefined();

    const no = setup({ takes: [take], answer: false });
    expect(await no.host.handle({ action: "remove", id: take.id }, false)).toBe(
      false,
    );
    expect(await no.host.handle({ action: "remove", id: take.id }, false)).toBe(
      false,
    );
    expect(no.questions).toHaveLength(1);
    expect(await no.store.get(take.id)).toBeDefined();
  });

  it("transcribes a take's music, skipping its count-in, and gives back only notes", async () => {
    const take = stored("take-mine0001", "sing-back", { offset: 2 });
    const { host, transcribed } = setup({ takes: [take] });
    const result = await host.handle(
      { action: "transcribe", id: take.id, from: 1, to: 3 },
      false,
    );
    expect(transcribed).toEqual([{ from: 3, to: 5, offset: -2 }]);
    expect(result).toEqual({
      notes: [{ midi: 60, time: 0.5, duration: 0.25, velocity: 0.7 }],
      seconds: 2,
      truncated: false,
    });
    await host.handle({ action: "transcribe", id: take.id }, false);
    expect(transcribed[1]).toEqual({ from: 2, to: undefined, offset: -2 });
  });

  it("keeps a note and the tool's own data with a take", async () => {
    const take = stored("take-mine0001", "sing-back");
    const { host } = setup({ takes: [take] });
    await host.handle(
      { action: "note", id: take.id, note: "flat on the top note" },
      false,
    );
    await host.handle(
      { action: "data", id: take.id, data: { cents: [-12, 4] } },
      false,
    );
    expect(
      await host.handle({ action: "get", id: take.id }, false),
    ).toMatchObject({
      note: "flat on the top note",
      data: { cents: [-12, 4] },
    });
  });

  it("keeps a take in progress when the tool closes", async () => {
    const { host, advance, store } = setup();
    await host.handle({ action: "record" }, true);
    advance(1_500);
    host.dispose();
    await flush();
    expect(await store.all()).toHaveLength(1);
  });

  it("listens only after the musician pressed something", async () => {
    const { host } = setup();
    await expect(
      host.handle({ action: "listen", seconds: 2 }, false),
    ).rejects.toThrow(/button the musician presses/);
  });

  it("listens for a few seconds, gives back the notes heard and keeps nothing", async () => {
    const { host, advance, recorders, tracks, states, store, transcribed } =
      setup();
    const heard = host.handle(
      { action: "listen", seconds: 2 },
      true,
    ) as Promise<{ notes: { midi: number }[] }>;
    await flush();
    expect(host.state).toMatchObject({ status: "recording", take: null });
    recorders[0]!.chunk(300);
    advance(1_000);
    expect(host.state.status).toBe("recording");
    expect(host.state.time).toBeCloseTo(1);
    await expect(host.handle({ action: "record" }, true)).rejects.toThrow(
      /listening/,
    );
    advance(1_100);
    const result = await heard;
    expect(result.notes[0]!.midi).toBe(60);
    // The device latency (50 ms) is skipped, and times are counted from the playing.
    expect(transcribed).toEqual([{ from: 0.05, offset: -0.05 }]);
    expect(tracks[0]!.stopped).toBe(true);
    expect(host.state).toMatchObject({ status: "idle", take: null });
    expect(states.some((state) => state.finished)).toBe(false);
    expect(await store.all()).toEqual([]);
  });

  it("stops listening early on stop and still hears what was played", async () => {
    const { host, advance, recorders, transcribed } = setup();
    const heard = host.listen(10);
    await flush();
    recorders[0]!.chunk(100);
    advance(500);
    expect(await host.stop()).toBeNull();
    await expect(heard).resolves.toMatchObject({ notes: [{ midi: 60 }] });
    expect(transcribed).toHaveLength(1);
    expect(host.state.status).toBe("idle");
  });

  it("doesn't listen when the microphone is refused", async () => {
    const { host } = setup({ refuseMic: true });
    await expect(host.listen(2)).rejects.toThrow(/permission|blocked/);
    expect(host.state.status).toBe("idle");
  });
});

describe("trimPeaks", () => {
  it("drops the count-in and fits the rest into the waveform's slices", () => {
    expect(trimPeaks([0.1, 0.2, 0.9, 0.4], 2, 2)).toEqual([0.9, 0.4]);
    expect(
      trimPeaks(
        Array.from({ length: 800 }, (_, i) => (i === 401 ? 1 : 0.1)),
        0,
        10,
      ),
    ).toHaveLength(TAKES_LIMITS.peaks);
    expect(trimPeaks([], 1, 1)).toEqual([]);
  });
});

describe("after this page slept, its own clock behind the tool's", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clockShift();
  });
  /** The page's performance.now() stood still for a minute. Returns what clockShift() makes of it. */
  function asleep() {
    const behind = () => performance.timeOrigin + performance.now() + 60_000;
    vi.spyOn(Date, "now").mockImplementation(behind);
    const shift = clockShift();
    expect(Math.round(shift / 100)).toBe(600);
    return shift;
  }

  it("a take asked for by the tool's time begins then, and is answered in the tool's time", async () => {
    const shift = asleep();
    const { host, advance } = setup();
    const { startAt } = (await host.handle(
      { action: "record", startAt: 1_002_000 + shift },
      true,
    )) as { startAt: number };
    expect(startAt).toBeCloseTo(1_002_000 + shift, 3);
    expect(host.state.status).toBe("waiting");
    advance(2_500);
    expect(host.state.status).toBe("recording");
    expect(host.state.time).toBeCloseTo(0.5);
  });
});

describe("a quiet take's player while the page's sound wakes up", () => {
  let woken: () => void;
  const started: string[] = [];
  let running: boolean;

  beforeEach(() => {
    started.length = 0;
    running = false;
    vi.stubGlobal(
      "Audio",
      class {
        src = "";
        paused = true;
        async play() {
          this.paused = false;
          started.push(this.src);
        }
        pause() {
          this.paused = true;
        }
      },
    );
    const node = { gain: { value: 1 }, connect: () => node };
    vi.stubGlobal(
      "AudioContext",
      class {
        destination = node;
        get state() {
          return running ? "running" : "suspended";
        }
        resume = () =>
          new Promise<void>((resolve) => {
            woken = () => {
              running = true;
              resolve();
            };
          });
        createGain = () => node;
        createMediaElementSource = () => node;
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const quiet = () => {
    const audio = browserTakeEnv(
      () => 0,
      () => [],
    ).createAudio(4);
    audio.src = "blob:quiet";
    return audio;
  };

  it("doesn't start a take stopped meanwhile, and starts it when Play is pressed again", async () => {
    const audio = quiet();
    const first = audio.play();
    audio.pause();
    woken();
    await first;
    expect(started).toEqual([]);
    running = false;
    const again = audio.play();
    woken();
    await again;
    expect(started).toEqual(["blob:quiet"]);
  });

  it("plays once when Play, Stop and Play come before it wakes", async () => {
    const audio = quiet();
    const first = audio.play();
    audio.pause();
    const again = audio.play();
    woken();
    // The first one's own wait ends after 0.3 s.
    await Promise.all([first, again]);
    expect(started).toEqual(["blob:quiet"]);
  });
});
