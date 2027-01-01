import { clockShift } from "@practice-lab/sdk/output-time";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExportFile, LooperState } from "@practice-lab/protocol";
import { LooperRequestSchema } from "@practice-lab/protocol";
import type {
  KeptLoop,
  LoopKeeper,
} from "../../services/recordings/kept-loops";
import { memoryTakeStore } from "../../services/recordings/tool-takes";
import {
  MAKEUP_MAX,
  MAKEUP_TARGET,
} from "../../services/recordings/makeup-gain";
import {
  LooperHost,
  applyMidi,
  encodeWav,
  fitToLoop,
  layerPeaks,
  browserLooperEnv,
  renderMidiBlock,
  renderMidiVoices,
  resampleMono,
  soundThreshold,
  type BufferLike,
  type GainLike,
  type LooperAside,
  type LooperContext,
  type LooperEnv,
  type MidiChange,
  type MidiVoice,
  type SourceLike,
} from "./looper";

/** 1,000 frames a second keeps the arrays small; the loop maths is the same at 48,000. */
const RATE = 1_000;
/** The microphone hears 50 frames late (output, input and this device's measured latency). */
const DELAY = 0.05;
const BASE = 1_000_000;
/**
 * The seam (looper.ts SEAM_S): a take's first 12 ms fade in and the 12 ms heard after its end fade
 * out onto them. 12 frames at this rate; tests of exact samples look after it.
 */
const SEAM = 12;

interface FakeSource extends SourceLike {
  started: { when: number; offset: number } | null;
  stoppedAt: number | null;
  data(): Float32Array;
  output: FakeGain | null;
}
interface FakeGain extends GainLike {
  targets: number[];
  /** Every setTargetAtTime: the value and the context time it heads there from. */
  schedule: { value: number; time: number }[];
  cancelled: number;
}

/**
 * A fake browser: wall-clock ms and the context's clock move together when the test says, sound
 * scheduled at context time t is heard at wall BASE + t * 1000, and the microphone delivers whatever
 * `signal(heardFrame)` says, 50 frames late.
 */
function fakeEnv(signal: (heardFrame: number) => number = () => 0.25) {
  let now = BASE;
  const sources: FakeSource[] = [];
  const gains: FakeGain[] = [];
  const timers = new Map<
    number,
    { at: number; fn: () => void; every: number }
  >();
  let nextTimer = 1;
  let mic: {
    onSamples: (frame: number, samples: Float32Array) => void;
    fed: number;
    open: boolean;
    onEnded?: () => void;
  } | null = null;
  /** The context's state as iOS leaves it, whether resume() works, and the page's visibility. */
  const audio = {
    state: "running",
    resumeWorks: true,
    resumed: 0,
    made: 0,
    silent: false,
    page: null as ((visible: boolean) => void) | null,
    endMic: () => mic?.onEnded?.(),
    /** The host's nudge for a context state change (watchContext). */
    nudge: null as (() => void) | null,
    /** Opening the microphone interrupts the context, as an iPhone's session change can. */
    micInterrupts: false,
  };
  const mics: { open: boolean }[] = [];
  const chosen = {
    deviceId: "",
    channel: 0,
    kind: "mic" as "mic" | "midi",
    systemCancel: false,
    file: null as { samples: Float32Array; sampleRate: number } | null,
  };
  const openCapture = (
    onSamples: (frame: number, samples: Float32Array) => void,
    onEnded?: () => void,
  ) => {
    const state = {
      onEnded,
      onSamples,
      fed: Math.round(context.currentTime * RATE),
      open: true,
    };
    mic = state;
    mics.push(state);
    return {
      delay: DELAY,
      channels: 2,
      stop() {
        state.open = false;
      },
    };
  };
  const context: LooperContext = {
    get currentTime() {
      return (now - BASE) / 1000;
    },
    sampleRate: RATE,
    destination: {},
    get state() {
      return audio.state;
    },
    async resume() {
      audio.resumed += 1;
      if (audio.resumeWorks) audio.state = "running";
    },
    createBuffer(_channels, length, sampleRate): BufferLike {
      const data = new Float32Array(length);
      return {
        length,
        sampleRate,
        copyToChannel: (source: Float32Array) =>
          data.set(source.subarray(0, length)),
        data,
      } as BufferLike & { data: Float32Array };
    },
    createBufferSource() {
      const source: FakeSource = {
        buffer: null,
        loop: false,
        playbackRate: { value: 1 },
        started: null,
        stoppedAt: null,
        output: null,
        connect(node) {
          this.output = node as FakeGain;
          return node;
        },
        disconnect() {},
        start(when, offset = 0) {
          this.started = { when, offset };
        },
        stop(when) {
          this.stoppedAt = when ?? context.currentTime;
        },
        data() {
          return (this.buffer as unknown as { data: Float32Array }).data;
        },
      };
      sources.push(source);
      return source;
    },
    createGain() {
      const gain: FakeGain = {
        gain: {
          value: 1,
          setTargetAtTime(value, time) {
            gain.targets.push(value);
            gain.schedule.push({ value, time });
            gain.gain.value = value;
          },
          cancelScheduledValues() {
            gain.cancelled += 1;
          },
        },
        targets: [],
        schedule: [],
        cancelled: 0,
        connect: (node) => node,
        disconnect() {},
      };
      gains.push(gain);
      return gain;
    },
  };
  const transcribed: { samples: Float32Array; sampleRate: number }[] = [];
  const env: LooperEnv = {
    now: () => now,
    context: async () => {
      audio.made += 1;
      audio.state = "running";
      return context;
    },
    watchContext(_context, nudge) {
      audio.nudge = nudge;
      return () => {
        audio.nudge = null;
      };
    },
    watchPage(onChange) {
      audio.page = onChange;
      return () => {
        audio.page = null;
      };
    },
    contextTime: (_context, ms) => (ms - BASE) / 1000,
    wallTime: (_context, time) => BASE + time * 1000,
    async openMic(_context, onSamples, options) {
      chosen.kind = "mic";
      chosen.deviceId = options?.deviceId ?? "";
      chosen.channel = options?.channel ?? 0;
      chosen.systemCancel = options?.systemCancel === true;
      if (audio.micInterrupts) {
        audio.state = "interrupted";
        audio.nudge?.();
      }
      return openCapture(onSamples, options?.onEnded);
    },
    async listInputs() {
      return {
        permission: "granted" as const,
        devices: [
          { id: "mic-1", label: "Test mic" },
          { id: "iface", label: "Guitar interface" },
        ],
        midi: true,
      };
    },
    async openMidi(_context, onSamples) {
      chosen.kind = "midi";
      return openCapture(onSamples);
    },
    async pickFile() {
      return chosen.file;
    },
    async transcribe(samples, sampleRate) {
      transcribed.push({ samples: samples.slice(), sampleRate });
      return {
        notes: [{ midi: 64, time: 0, duration: 1, velocity: 0.5 }],
        seconds: samples.length / sampleRate,
        truncated: false,
      };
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
  /** Move time on in 10 ms steps, feeding the microphone and running timers. */
  const advance = (ms: number) => {
    const until = now + ms;
    while (now < until) {
      now = Math.min(until, now + 10);
      if (mic?.open && !audio.silent) {
        const to = Math.round(context.currentTime * RATE);
        const samples = new Float32Array(to - mic.fed);
        for (let i = 0; i < samples.length; i++)
          samples[i] = signal(mic.fed + i - DELAY * RATE);
        if (samples.length) mic.onSamples(mic.fed, samples);
        mic.fed = to;
      }
      for (const [id, timer] of [...timers.entries()]) {
        if (!timers.has(id) || timer.at > now) continue;
        timer.at += timer.every;
        timer.fn();
      }
    }
  };
  return {
    env,
    context,
    advance,
    sources,
    gains,
    mics,
    chosen,
    transcribed,
    audio,
    now: () => now,
  };
}

function setup(
  options: {
    signal?: (heardFrame: number) => number;
    save?: boolean;
    keeper?: LoopKeeper;
    /** Handed the call that says the output may have changed. */
    watchOutput?: (changed: () => void) => void;
    outputRoute?: () => Promise<
      | "speaker"
      | "headphones"
      | "unknown"
      | {
          route: "speaker" | "headphones" | "unknown";
          wireless?: boolean;
        }
    >;
  } = {},
) {
  const fake = fakeEnv(options.signal);
  if (options.watchOutput)
    fake.env.watchOutput = (changed) => {
      options.watchOutput!(changed);
      return () => {};
    };
  const takes = memoryTakeStore();
  const states: LooperState[] = [];
  const files: ExportFile[] = [];
  const asides: (LooperAside | null)[] = [];
  const risks: boolean[] = [];
  let takesChanged = 0;
  const host = new LooperHost({
    ...(options.keeper ? { keeper: options.keeper } : {}),
    onAtRisk: (atRisk) => risks.push(atRisk),
    owner: "looper",
    toolTitle: "Looper",
    env: fake.env,
    takes,
    saveFile: async (file) => {
      files.push(file);
      return options.save ?? true;
    },
    onState: (state) => states.push(state),
    onAside: (aside) => asides.push(aside),
    onTakes: () => {
      takesChanged += 1;
    },
    ...(options.outputRoute ? { outputRoute: options.outputRoute } : {}),
  });
  return {
    ...fake,
    host,
    takes,
    states,
    files,
    asides,
    risks,
    takesChanged: () => takesChanged,
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
/** The loop position (frames) a source plays at context time `time`, forwards at normal speed. */
const phase = (source: FakeSource, time: number, frames: number) =>
  Math.round(
    (((time - source.started!.when + source.started!.offset) * RATE) % frames) +
      frames,
  ) % frames;
const playing = (sources: FakeSource[]) =>
  sources.filter((s) => s.started && s.stoppedAt === null);

/** A device that keeps one loop, or can't (`full`). */
function keptOn(device: { loop: KeptLoop | null; full?: boolean }) {
  const saves: (KeptLoop | null)[] = [];
  const keeper: LoopKeeper = {
    load: async () => device.loop,
    save: async (loop) => {
      if (device.full) throw new Error("QuotaExceededError");
      saves.push(loop);
      device.loop = loop;
    },
  };
  return { keeper, saves };
}

describe("the loop kept on the device", () => {
  const record = async (made: ReturnType<typeof setup>) => {
    await made.host.handle(
      { action: "record", bars: 1, bpm: 120, playAfter: false },
      true,
    );
    made.advance(4_000);
    await flush();
    await flush();
  };

  it("is there again, stopped, when the tool opens, and plays", async () => {
    const device: { loop: KeptLoop | null } = { loop: null };
    const first = setup({ signal: () => 0.25, keeper: keptOn(device).keeper });
    await flush();
    await record(first);
    expect(first.host.state.layers).toHaveLength(1);
    // Asked about while it was being recorded, and no longer once it is kept.
    expect(first.risks).toEqual([true, false]);
    first.host.setLayer(first.host.state.layers[0]!.id, { volume: 0.5 });
    await flush();
    first.host.dispose();

    const again = setup({ keeper: keptOn(device).keeper });
    await flush();
    expect(again.host.state).toMatchObject({
      status: "stopped",
      length: first.host.state.length,
      bars: 1,
      bpm: 120,
      layers: [{ volume: 0.5, number: 1 }],
    });
    expect(again.states.at(-1)?.status).toBe("stopped");
    expect(again.risks).toEqual([]);
    await again.host.play();
    expect(again.host.state.status).toBe("playing");
    expect(playing(again.sources)).toHaveLength(1);
    again.host.dispose();
  });

  it("keeps a change made just before the page is left, and nothing of a cleared loop", async () => {
    const device: { loop: KeptLoop | null } = { loop: null };
    const made = setup({ signal: () => 0.25, keeper: keptOn(device).keeper });
    await flush();
    await record(made);
    made.host.setLayer(made.host.state.layers[0]!.id, { muted: true });
    made.host.dispose();
    await flush();
    expect(device.loop?.layers[0]?.muted).toBe(true);

    const again = setup({ keeper: keptOn(device).keeper });
    await flush();
    again.host.clear();
    await flush();
    expect(device.loop).toBeNull();
    again.host.dispose();
  });

  it("waits with the tool's first command until the loop is there", async () => {
    const device: { loop: KeptLoop | null } = { loop: null };
    const made = setup({ signal: () => 0.25, keeper: keptOn(device).keeper });
    await flush();
    await record(made);
    made.host.dispose();
    const again = setup({ keeper: keptOn(device).keeper });
    await again.host.handle({ action: "play" }, true);
    expect(again.host.state.status).toBe("playing");
    again.host.dispose();
  });

  it("asks before leaving when the device has no room, or the tool's loop isn't kept, until it is saved", async () => {
    const full = { loop: null, full: true };
    const made = setup({ signal: () => 0.25, keeper: keptOn(full).keeper });
    await flush();
    await record(made);
    expect(made.risks).toEqual([true]);
    await made.host.save();
    expect(made.risks).toEqual([true, false]);
    made.host.dispose();

    const other = setup({ signal: () => 0.25 });
    await record(other);
    expect(other.risks).toEqual([true]);
    await other.host.keep();
    expect(other.risks).toEqual([true, false]);
    other.host.dispose();
  });

  it("starts empty, and writes nothing over the loop, when the device can't be read", async () => {
    const save = vi.fn(async () => {});
    const made = setup({
      signal: () => 0.25,
      keeper: { load: () => Promise.reject(new Error("blocked")), save },
    });
    await flush();
    await record(made);
    expect(made.host.state.layers).toHaveLength(1);
    expect(made.risks).toEqual([true]);
    made.host.dispose();
    expect(save).not.toHaveBeenCalled();
  });
});

describe("the app's looper", () => {
  it("tells the tool where the sound goes, and hears whether the musician wears headphones", async () => {
    let route: "speaker" | "headphones" | "unknown" = "speaker";
    const lookups: string[] = [];
    const { host, states } = setup({
      signal: () => 0.25,
      outputRoute: async () => {
        lookups.push(route);
        return route;
      },
    });
    await flush();
    expect(states.at(-1)).toMatchObject({ route: "speaker", headphones: null });
    await host.handle({ action: "headphones", on: true }, false);
    expect(states.at(-1)).toMatchObject({ headphones: true });
    // Headphones plugged in later: looked up again when a recording begins.
    route = "headphones";
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    await flush();
    expect(lookups).toEqual(["speaker", "headphones"]);
    expect(host.state.route).toBe("headphones");
    host.dispose();
  });

  it("sees headphones going in or out while nothing records, and waits for the end of a take", async () => {
    let route: "speaker" | "headphones" = "speaker";
    let changed = () => {};
    const { host, advance } = setup({
      signal: () => 0.25,
      outputRoute: async () => route,
      watchOutput: (tell) => {
        changed = tell;
      },
    });
    await flush();
    route = "headphones";
    changed();
    await flush();
    expect(host.state.route).toBe("headphones");
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    await flush();
    route = "speaker";
    changed();
    await flush();
    expect(host.state.route).toBe("headphones");
    advance(3_000);
    await flush();
    expect(host.state.layers).toHaveLength(1);
    expect(host.state.route).toBe("speaker");
    host.dispose();
  });

  it("tells the tool when the headphones are wireless, and says nothing where it can't tell", async () => {
    let output: { route: "headphones" | "unknown"; wireless?: boolean } = {
      route: "headphones",
      wireless: true,
    };
    const { host, states } = setup({ outputRoute: async () => output });
    await flush();
    expect(states.at(-1)).toMatchObject({
      route: "headphones",
      wireless: true,
    });
    // Back to a browser that can't read the name: no answer.
    output = { route: "unknown" };
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    await flush();
    expect(host.state.route).toBe("unknown");
    expect(host.state.wireless).toBeUndefined();
    host.dispose();
  });

  it("says the route is unknown when nobody can tell, and never fails over it", async () => {
    const { host, states } = setup({
      outputRoute: () => Promise.reject(new Error("no")),
    });
    await flush();
    expect(host.state.route ?? "unknown").toBe("unknown");
    expect(states).toEqual([]);
    host.dispose();
  });

  it("makes one AudioContext when two actions start at once", async () => {
    const { env, context, host, chosen } = setup();
    const made: { closed: number }[] = [];
    // Each call makes its own context, created after a pause, as the browser's would be.
    env.context = async () => {
      await Promise.resolve();
      const made1 = {
        ...context,
        closed: 0,
        close: async () => {
          made1.closed++;
        },
      };
      Object.defineProperty(made1, "currentTime", {
        get: () => context.currentTime,
      });
      made.push(made1);
      return made1;
    };
    chosen.file = {
      samples: new Float32Array(RATE * 2).fill(0.2),
      sampleRate: RATE,
    };
    await Promise.all([host.monitor(), host.loadFile()]);
    expect(made).toHaveLength(1);
    host.dispose();
    expect(made[0]!.closed).toBe(1);
  });

  it("transcribes one layer, or the layers that sound, and refuses before there's a loop", async () => {
    const { host, advance, transcribed } = setup({ signal: () => 0.25 });
    await expect(host.handle({ action: "transcribe" }, false)).rejects.toThrow(
      "no loop",
    );
    const { id } = (await host.handle(
      {
        action: "record",
        startAt: BASE + 1_000,
        bars: 1,
        bpm: 120,
        beatsPerBar: 4,
      },
      true,
    )) as { id: string };
    advance(3_300);
    const result = await host.handle({ action: "transcribe", id }, false);
    expect(result).toMatchObject({ notes: [{ midi: 64 }], truncated: false });
    expect(transcribed[0]!.sampleRate).toBe(RATE);
    expect(transcribed[0]!.samples).toHaveLength(2_000);
    await host.handle({ action: "layer", id, muted: true }, false);
    await host.handle({ action: "transcribe" }, false);
    // A muted layer isn't heard, so the mix is silent.
    expect(transcribed[1]!.samples.every((sample) => sample === 0)).toBe(true);
  });

  it("records only after the musician pressed something in the tool", async () => {
    const { host } = setup();
    await expect(
      host.handle({ action: "record", bars: 1, bpm: 120 }, false),
    ).rejects.toThrow(/button the musician presses/);
  });

  it("records a first layer of whole bars, lined up by this device's latency, and loops it on time", async () => {
    // Each heard frame carries its own number, so the layer shows exactly where every sample landed.
    // Loud enough (up to 1) that no make-up gain is added.
    const { host, advance, sources, states, mics } = setup({
      signal: (frame) => (frame - 1_000) / 2_000,
    });
    const started = (await host.handle(
      {
        action: "record",
        startAt: BASE + 1_000,
        bars: 1,
        bpm: 120,
        beatsPerBar: 4,
        trim: false,
      },
      true,
    )) as { id: string; startAt: number };
    expect(started.startAt).toBe(BASE + 1_000);
    expect(host.state.status).toBe("waiting");
    advance(1_500);
    expect(host.state).toMatchObject({
      status: "recording",
      recording: { id: started.id, endsAt: BASE + 3_000 },
    });
    expect(host.state.level).toBeGreaterThan(0);
    // Before the recording ends, a preview is already scheduled to start the loop exactly at its end.
    advance(1_300);
    const preview = sources.at(-1)!;
    expect(preview.started).toEqual({ when: 3, offset: 0 });
    expect(preview.loop).toBe(true);
    // Once every sample is in (50 ms late), the finished layer takes over at the same phase.
    advance(400);
    expect(mics[0]!.open).toBe(false);
    expect(host.state).toMatchObject({
      status: "playing",
      length: 2,
      bars: 1,
      bpm: 120,
      layers: [{ id: started.id, number: 1, muted: false, volume: 1 }],
    });
    expect(states.some((state) => state.finished?.id === started.id)).toBe(
      true,
    );
    const [layer] = playing(sources);
    expect(playing(sources)).toHaveLength(1);
    expect(layer!.data()).toHaveLength(2_000);
    for (const i of [SEAM, SEAM + 1, 999, 1_999])
      expect(layer!.data()[i]).toBeCloseTo(i / 2_000, 6);
    expect(phase(layer!, 5, 2_000)).toBe(0);
    expect(host.state.start).toBe(BASE + 3_000);
    expect(host.state.pass).toBe(0);
  });

  it("overdubs in line with the loop, wrapping round its end, and keeps layers sample-aligned", async () => {
    const { host, advance, sources } = setup({ signal: () => 0.6 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(2_600);
    expect(host.state.status).toBe("playing");
    // Punch in halfway through a pass: the layer is one pass long, from position 1 s round to 1 s.
    const loopStart = host.state.start!;
    await host.handle(
      { action: "record", startAt: loopStart + 1_000, passes: 1 },
      true,
    );
    advance(600);
    expect(host.state.status).toBe("overdubbing");
    advance(2_000);
    expect(host.state.layers).toHaveLength(2);
    expect(host.state.status).toBe("playing");
    const live = playing(sources);
    expect(live).toHaveLength(2);
    const at = 10;
    expect(phase(live[0]!, at, 2_000)).toBe(phase(live[1]!, at, 2_000));
    const overdub =
      live.find((s) => s.output !== live[0]!.output && s !== live[0]) ??
      live[1]!;
    // Every position of the overdub was recorded once. Its ends meet at position 1 s, where the
    // last 12 ms heard are crossfaded into the first (a steady signal adds up to 3 dB there).
    const body = [
      ...overdub.data().subarray(0, 1_000),
      ...overdub.data().subarray(1_000 + SEAM),
    ];
    expect(Math.min(...body)).toBeCloseTo(0.6, 6);
    expect(Math.max(...body)).toBeCloseTo(0.6, 6);
    const seam = overdub.data().subarray(1_000, 1_000 + SEAM);
    expect(Math.min(...seam)).toBeGreaterThan(0.59);
    expect(Math.max(...seam)).toBeLessThan(0.6 * Math.SQRT2 + 1e-6);
  });

  it.each([
    ["the app's own Stop, which knows only what the browser reports", false],
    ["a tool's press, told as the moment it heard", true],
  ])("ends a free loop in step with headphones: %s", async (_who, told) => {
    const { host, env, advance } = setup();
    const { openMic } = env;
    // 200 ms the browser doesn't report: the samples are placed that much earlier.
    env.openMic = async (...args) => {
      const mic = await openMic(...args);
      return { ...mic, delay: mic.delay + 0.2, extra: 0.2 };
    };
    await host.handle(
      {
        action: "record",
        bars: null,
        bpm: 120,
        beatsPerBar: 4,
        quantize: "none",
        trim: false,
        startAt: BASE + 500,
      },
      true,
    );
    advance(2_700);
    host.finish(false, told ? env.now() - 200 : undefined);
    advance(600);
    expect(host.state.length).toBeCloseTo(2, 2);
  });

  it("starts no layer before a loop that is still to begin", async () => {
    const { host, advance, sources, chosen } = setup({ signal: () => 0.4 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(2_600);
    await host.handle({ action: "stop" }, true);
    const at = BASE + 2_600 + 2_000;
    await host.handle({ action: "play", startAt: at }, true);
    // A layer that arrives during the count-in.
    chosen.file = {
      samples: new Float32Array(RATE).fill(0.2),
      sampleRate: RATE,
    };
    await host.loadFile();
    expect(sources.at(-1)!.started).toEqual({
      when: (at - BASE) / 1000,
      offset: 0,
    });
  });

  it("replaces a context that won't wake with one at the same rate", async () => {
    const { host, env, advance, audio } = setup({ signal: () => 0.4 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(2_600);
    await host.handle({ action: "stop" }, true);
    const rates: (number | undefined)[] = [];
    const { context } = env;
    env.context = (rate) => {
      rates.push(rate);
      return context();
    };
    audio.state = "closed";
    await host.handle({ action: "play" }, true);
    expect(rates).toEqual([RATE]);
  });

  it("saves, keeps and transcribes the loop while the sound won't start again, and brings it back at its own rate", async () => {
    const one = setup({ signal: () => 0.4 });
    const { host, env, audio } = one;
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    one.advance(2_600);
    const { samples } = host.mix();
    const rates: (number | undefined)[] = [];
    const { context } = env;
    env.context = async (rate) => {
      rates.push(rate);
      throw new Error("The sound couldn't start. Press the button again.");
    };
    // Back from another app: the old sound is gone, and Safari starts no new one without a press.
    audio.state = "closed";
    audio.page!(false);
    audio.page!(true);
    await flush();
    expect(host.state.layers).toHaveLength(1);
    expect(host.mix()).toEqual({ samples, sampleRate: RATE });
    await host.handle({ action: "save" }, true);
    expect(one.files).toHaveLength(1);
    await host.handle({ action: "transcribe" }, true);
    expect(one.transcribed[0]!.sampleRate).toBe(RATE);
    expect((await host.keep("Mine")).ids).toHaveLength(1);
    expect((await one.takes.all())[0]!.duration).toBe(2);
    env.context = (rate) => {
      rates.push(rate);
      return context();
    };
    await host.handle({ action: "play" }, true);
    expect(host.state).toMatchObject({ status: "playing", length: 2 });
    // The same for a loop that was cleared and can still come back.
    await host.handle({ action: "clear" }, true);
    audio.state = "closed";
    audio.page!(true);
    await flush();
    expect(rates).toEqual([RATE, RATE, RATE]);
    // With nothing left to match, the device's own.
    host.releaseAside(one.asides.at(-1)!);
    audio.state = "closed";
    audio.page!(true);
    await flush();
    expect(rates.at(-1)).toBeUndefined();
  });

  it("closes a free loop on finish, rounded to the beat", async () => {
    const { host, advance } = setup();
    await host.handle(
      { action: "record", bars: null, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(2_150);
    expect(host.state.status).toBe("recording");
    host.finish();
    advance(300);
    expect(host.state).toMatchObject({
      status: "playing",
      length: 2,
      bars: 1,
      layers: [{ number: 1 }],
    });
  });

  it("waits for the musician to play, then begins the first layer just before the first loud sound", async () => {
    // A key's click right after the press (ignored), quiet noise, then playing from heard frame 3 000.
    const signal = (frame: number) =>
      frame >= 3_000 ? 0.2 : frame < 150 ? 0.5 : 0.01;
    const { host, advance } = setup({ signal });
    await host.handle(
      {
        action: "record",
        startOn: "sound",
        bars: null,
        bpm: 120,
        beatsPerBar: 4,
        quantize: "none",
      },
      true,
    );
    advance(2_000);
    expect(host.state).toMatchObject({
      status: "waiting",
      recording: { sound: true, endsAt: null },
    });
    expect(host.state.level).toBeGreaterThan(0);
    advance(1_500);
    expect(host.state.status).toBe("recording");
    expect(host.state.recording!.sound).toBeUndefined();
    advance(2_000);
    host.finish();
    advance(300);
    // From 30 ms before the first loud sample (2 970) to the press of finish (5 500).
    expect(host.state).toMatchObject({
      status: "playing",
      bars: null,
      layers: [{ number: 1 }],
    });
    // As long as from the first loud sample to the press: the 30 ms before it aren't added to every pass.
    expect(host.state.length).toBeCloseTo(2.5, 2);
  });

  it("records again after the app was in the background and iOS stopped the sound (1.0 (4))", async () => {
    const { host, advance, audio, states } = setup({ signal: () => 0.6 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(2_600);
    expect(host.state.layers).toHaveLength(1);
    // To another app and back: WebKit leaves the context "interrupted".
    audio.page!(false);
    audio.state = "interrupted";
    audio.page!(true);
    await Promise.resolve();
    expect(audio.resumed).toBe(1);
    expect(audio.state).toBe("running");
    advance(100);
    await host.handle({ action: "record", passes: 1 }, true);
    advance(600);
    expect(host.state.status).toBe("overdubbing");
    advance(2_500);
    expect(host.state.layers).toHaveLength(2);
    expect(audio.made).toBe(1);
    // Going to the background mid-recording ends that layer and says why.
    await host.handle({ action: "record", passes: 1 }, true);
    advance(300);
    audio.page!(false);
    expect(host.state.status).not.toBe("overdubbing");
    expect(states.at(-1)?.stopped).toMatch(/went to the background/);
    expect(host.state.layers).toHaveLength(2);
  });

  it("goes on recording behind another tab on a computer", async () => {
    const { host, env, advance, audio } = setup({ signal: () => 0.6 });
    env.recordsHidden = true;
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(1_000);
    audio.page!(false);
    expect(host.state.status).toBe("recording");
    advance(1_600);
    expect(host.state.layers).toHaveLength(1);
  });

  it("records an overdub of `passes: null` until finish, past the 8-pass limit (bug hunt H)", async () => {
    const { host, advance } = setup({ signal: () => 0.6 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(2_600);
    expect(
      LooperRequestSchema.safeParse({ action: "record", passes: null }).success,
    ).toBe(true);
    await host.handle({ action: "record", passes: null }, true);
    advance(600);
    expect(host.state.status).toBe("overdubbing");
    expect(host.state.recording?.endsAt).toBeNull();
    // A 2 s loop: 10 passes later (the old "until I press again" stopped at 8) it is still recording.
    for (let i = 0; i < 20; i++) advance(1_000);
    expect(host.state.status).toBe("overdubbing");
    await host.handle({ action: "finish" }, true);
    advance(1_000);
    expect(host.state.status).toBe("playing");
    expect(host.state.layers).toHaveLength(2);
  });

  it("makes a new context when the stopped one won't start, and keeps the loop playing", async () => {
    const { host, advance, audio } = setup({ signal: () => 0.6 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(2_600);
    audio.state = "suspended";
    audio.resumeWorks = false;
    await host.handle({ action: "record", passes: 1 }, true);
    expect(audio.resumed).toBe(1);
    expect(audio.made).toBe(2);
    advance(600);
    expect(host.state.status).toBe("overdubbing");
    advance(2_500);
    expect(host.state).toMatchObject({ status: "playing" });
    expect(host.state.layers).toHaveLength(2);
  });

  it("resumes the loop's context when the overdub's microphone stops it (1.0 (6): the loop went silent)", async () => {
    const { host, advance, audio, sources } = setup({ signal: () => 0.6 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(2_600);
    expect(host.state.status).toBe("playing");
    // iOS interrupts the context when the microphone opens, and a first resume doesn't take.
    audio.micInterrupts = true;
    audio.resumeWorks = false;
    const resumedBefore = audio.resumed;
    await host.handle({ action: "record", passes: 1 }, true);
    expect(audio.state).toBe("interrupted");
    expect(audio.resumed).toBeGreaterThan(resumedBefore);
    // The session settles: the retry resumes it, and the loop plays on under the overdub.
    audio.resumeWorks = true;
    advance(1_100);
    expect(audio.state).toBe("running");
    expect(audio.made).toBe(1);
    expect(host.state.status).toBe("overdubbing");
    expect(playing(sources).length).toBeGreaterThanOrEqual(1);
    advance(2_500);
    expect(host.state.layers).toHaveLength(2);
    // A state change on its own (statechange) is resumed too.
    audio.state = "suspended";
    audio.nudge!();
    await Promise.resolve();
    expect(audio.state).toBe("running");
  });

  it("stops a loop begun on sound when the playing stops, rounded to whole bars, the last note's ring no extra bar", async () => {
    // A quiet room, then two bars of playing from heard frame 3 000 (a bar is 2 000 frames at 120),
    // a ring 23 dB under the playing for 0.4 s, then quiet.
    const signal = (frame: number) => {
      const sign = frame % 2 ? 1 : -1;
      if (frame >= 3_000 && frame < 7_000) return 0.3 * sign;
      if (frame >= 7_000 && frame < 7_400) return 0.02 * sign;
      return 0.001 * sign;
    };
    const { host, advance } = setup({ signal });
    await host.handle(
      {
        action: "record",
        startOn: "sound",
        stopOn: "silence",
        silenceSeconds: 1,
        bars: null,
        bpm: 120,
        beatsPerBar: 4,
        quantize: "bar",
        trim: false,
      },
      true,
    );
    advance(3_500);
    expect(host.state.status).toBe("recording");
    advance(3_500);
    // Still playing, and the ring.
    expect(host.state.status).toBe("recording");
    advance(2_000);
    expect(host.state.status).toBe("playing");
    expect(host.state.layers).toHaveLength(1);
    expect(host.state.length).toBeCloseTo(4, 6);
    expect(host.state.bars).toBe(2);
  });

  it("stops a free loop begun on sound after 5 s of quiet, just after the last note, unrounded and not playing", async () => {
    // Quiet, playing from heard frame 2 000 to 4 700, then quiet (a free loop: no tempo to round to).
    const signal = (frame: number) => {
      const sign = frame % 2 ? 1 : -1;
      return frame >= 2_000 && frame < 4_700 ? 0.3 * sign : 0.001 * sign;
    };
    const { host, advance } = setup({ signal });
    await host.handle(
      {
        action: "record",
        startOn: "sound",
        bars: null,
        quantize: "none",
        playAfter: false,
        stopOn: "silence",
        silenceSeconds: 5,
        trim: false,
      },
      true,
    );
    advance(5_000);
    expect(host.state.status).toBe("recording");
    // 4 s of quiet: still recording (it waits for 5).
    advance(3_700);
    expect(host.state.status).toBe("recording");
    advance(1_800);
    // Closed, as when Finish is pressed in Free: stopped, the layer kept.
    expect(host.state.status).toBe("stopped");
    expect(host.state.layers).toHaveLength(1);
    // From the first note (less its 30 ms of pre-roll) to the last loud moment plus 150 ms of ring:
    // not 5 s of quiet, and not rounded to any beat.
    expect(host.state.length).toBeGreaterThan(2.8);
    expect(host.state.length).toBeLessThan(2.95);
  });

  it("silences the quiet either side of a take, keeping its length and place", async () => {
    // A bar of 2 000 frames heard from 1 000: room noise, playing from 1 600 to 2 400, noise again.
    const signal = (frame: number) => {
      const sign = frame % 2 ? 1 : -1;
      return frame >= 1_600 && frame < 2_400 ? 0.5 * sign : 0.004 * sign;
    };
    const { host, advance, states } = setup({ signal });
    await host.handle(
      {
        action: "record",
        startAt: BASE + 1_000,
        bars: 1,
        bpm: 120,
        beatsPerBar: 4,
      },
      true,
    );
    advance(3_600);
    const finished = states.find((state) => state.finished)!.finished!;
    expect(finished.trimmed).toBe(true);
    const layers = host.mix().samples;
    expect(layers.length).toBe(2_000);
    // Before the playing (less 20 ms of pre-roll) and after its ring: silence.
    expect(Math.max(...layers.subarray(0, 570).map(Math.abs))).toBe(0);
    expect(Math.max(...layers.subarray(1_600).map(Math.abs))).toBe(0);
    expect(
      Math.max(...layers.subarray(620, 1_380).map(Math.abs)),
    ).toBeGreaterThan(0.3);
  });

  it("crossfades the end of a take into its start, so the loop comes round with no tick", async () => {
    // A tone that doesn't fit the loop a whole number of times: looped raw, it jumps at the restart.
    const tone = (frame: number) => 0.6 * Math.sin((2 * Math.PI * frame) / 37);
    const { host, advance } = setup({ signal: tone });
    await host.handle(
      {
        action: "record",
        startAt: BASE + 1_000,
        bars: 1,
        bpm: 120,
        beatsPerBar: 4,
        trim: false,
      },
      true,
    );
    advance(3_600);
    expect(host.state.layers).toHaveLength(1);
    const loop = host.mix().samples;
    expect(loop).toHaveLength(2_000);
    let step = 0;
    for (let i = 1; i < loop.length; i++)
      step = Math.max(step, Math.abs(loop[i]! - loop[i - 1]!));
    expect(Math.abs(loop[0]! - loop[loop.length - 1]!)).toBeLessThanOrEqual(
      step * 1.5,
    );
    // Only the first 12 ms are touched: the rest is the take, sample for sample.
    for (let i = SEAM; i < loop.length; i++)
      expect(loop[i]).toBeCloseTo(tone(1_000 + i), 6);
    // And the start really is the end faded into the start, not just a fade in.
    expect(Math.abs(loop[0]! - tone(3_000))).toBeLessThan(0.02);
  });

  it("fades an overdub in and out when a press ends it, and leaves the rest of the layer silent", async () => {
    const { host, advance } = setup({ signal: () => 0.6 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4, trim: false },
      true,
    );
    advance(2_600);
    const top = host.state.start! + 2_000;
    await host.handle(
      { action: "record", startAt: top, passes: 1, trim: false },
      true,
    );
    // Half way through the pass, the press.
    advance(top + 1_000 - (BASE + 2_600));
    expect(host.state.status).toBe("overdubbing");
    host.finish();
    advance(400);
    expect(host.state.layers).toHaveLength(2);
    host.setLayer(host.state.layers[0]!.id, { muted: true });
    const take = host.mix().samples;
    // The take: from the top to the press (1 000 frames), then 12 ms of fade.
    expect(Math.abs(take[0]!)).toBeLessThan(0.6 * 0.05);
    expect(Math.abs(take[1_000 + SEAM - 1]!)).toBeLessThan(0.6 * 0.05);
    expect(take[SEAM]).toBeCloseTo(0.6, 6);
    expect(take[999]).toBeCloseTo(0.6, 6);
    // It dies away after the press: no step down to silence.
    for (let i = 1_000; i < 1_000 + SEAM; i++)
      expect(take[i]!).toBeLessThan(take[i - 1]! + 1e-6);
    expect(Math.max(...take.subarray(1_000 + SEAM).map(Math.abs))).toBe(0);
  });

  it("keeps the middle of a two-pass overdub exact: the fades touch only its ends", async () => {
    const { host, advance, sources } = setup({ signal: () => 0.6 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4, trim: false },
      true,
    );
    advance(2_600);
    const top = host.state.start! + 2_000;
    await host.handle(
      { action: "record", startAt: top, passes: 2, trim: false },
      true,
    );
    advance(top + 4_400 - (BASE + 2_600));
    expect(host.state.layers).toHaveLength(2);
    // The kept overdub is the last source started (the mix would scale two passes down).
    const take = playing(sources).at(-1)!.data();
    expect(take).toHaveLength(2_000);
    for (let i = SEAM; i < take.length; i++)
      expect(take[i]).toBeCloseTo(1.2, 5);
    // The start holds the second pass whole, plus the first pass fading in and the end fading out.
    for (let i = 0; i < SEAM; i++) {
      expect(take[i]!).toBeGreaterThan(1.19);
      expect(take[i]!).toBeLessThan(0.6 + 0.6 * Math.SQRT2 + 1e-6);
    }
  });

  /** A free loop with no tempo, begun at heard frame 1 000 and closed by a press at 3 400 (2.4 s). */
  const freeLoop = async (
    signal: (frame: number) => number,
    options: { trim?: boolean; pressAt?: number } = {},
  ) => {
    const kit = setup({ signal });
    await kit.host.handle(
      {
        action: "record",
        startAt: BASE + 1_000,
        bars: null,
        quantize: "none",
        playAfter: false,
        ...(options.trim === false ? { trim: false } : {}),
      },
      true,
    );
    kit.advance(options.pressAt ?? 3_400);
    expect(kit.host.state.status).toBe("recording");
    kit.host.finish();
    kit.advance(400);
    expect(kit.host.state.status).toBe("stopped");
    return kit;
  };
  const loud = (frame: number) => (frame % 2 ? 0.3 : -0.3);
  const room = (frame: number) => (frame % 2 ? 0.001 : -0.001);

  it("ends a free loop where the playing ends, not at a late press", async () => {
    // Playing for 1.5 s, then quiet until the press at 2.4 s.
    const signal = (frame: number) =>
      frame < 2_500 ? loud(frame) : room(frame);
    const { host, states } = await freeLoop(signal);
    // The last note's end plus 150 ms of ring.
    expect(host.state.length).toBeGreaterThan(1.62);
    expect(host.state.length).toBeLessThan(1.68);
    expect(states.find((state) => state.finished)!.finished!.trimmed).toBe(
      true,
    );
    // With the trim switched off, the loop runs to the press.
    const untrimmed = await freeLoop(signal, { trim: false });
    expect(untrimmed.host.state.length).toBeCloseTo(2.4, 2);
  });

  it("ends a free loop at the playing when the phone's mic hears the tap on the pedal (1.0.1 (37))", async () => {
    // Playing for 1.5 s, quiet, then the finger landing on the screen just before the press: a thump.
    const signal = (frame: number) =>
      frame < 2_500
        ? loud(frame)
        : frame >= 3_330 && frame < 3_370
          ? frame % 2
            ? 0.5
            : -0.5
          : room(frame);
    const { host, states } = await freeLoop(signal);
    expect(host.state.length).toBeGreaterThan(1.62);
    expect(host.state.length).toBeLessThan(1.68);
    expect(states.find((state) => state.finished)!.finished!.trimmed).toBe(
      true,
    );
  });

  it("ends a free loop at the playing in a very quiet room with faint noises in the quiet (1.0.1 (37))", async () => {
    // A near-silent room (-66 dBFS), and every 300 ms a faint knock 42 dB under the playing.
    const still = (frame: number) => (frame % 2 ? 0.0005 : -0.0005);
    const signal = (frame: number) =>
      frame < 2_500
        ? loud(frame)
        : frame % 300 < 20
          ? frame % 2
            ? 0.0025
            : -0.0025
          : still(frame);
    const { host } = await freeLoop(signal);
    expect(host.state.length).toBeGreaterThan(1.62);
    expect(host.state.length).toBeLessThan(1.68);
  });

  it("keeps a note begun after a rest that rings into the press", async () => {
    // Playing, a 0.4 s rest, then a last note held up to the press: nothing cut.
    const signal = (frame: number) =>
      frame < 2_500 || frame >= 2_900 ? loud(frame) : room(frame);
    const { host } = await freeLoop(signal);
    expect(host.state.length).toBeCloseTo(2.4, 2);
  });

  it("ends a free loop where the finger landed (finish `at`), within the last half second", async () => {
    const kit = await freeLoop(loud, { trim: false, pressAt: 3_400 - 1 });
    expect(kit.host.state.length).toBeCloseTo(2.4, 2);
    // The same, finished with the press's own time, 120 ms before the message arrived.
    const pressed = setup({ signal: loud });
    await pressed.host.handle(
      {
        action: "record",
        startAt: BASE + 1_000,
        bars: null,
        quantize: "none",
        playAfter: false,
        trim: false,
      },
      true,
    );
    pressed.advance(3_400);
    await pressed.host.handle(
      { action: "finish", at: pressed.now() - 120 },
      true,
    );
    pressed.advance(400);
    expect(pressed.host.state.length).toBeCloseTo(2.28, 2);
    // A time over half a second old (or still to come) isn't a press just now: it ends now.
    for (const late of [-800, 300]) {
      const other = setup({ signal: loud });
      await other.host.handle(
        {
          action: "record",
          startAt: BASE + 1_000,
          bars: null,
          quantize: "none",
          playAfter: false,
          trim: false,
        },
        true,
      );
      other.advance(3_400);
      await other.host.handle(
        { action: "finish", at: other.now() + late },
        true,
      );
      other.advance(400);
      expect(other.host.state.length).toBeCloseTo(2.4, 2);
    }
  });

  it("leaves a free loop played right up to the press at its length", async () => {
    const { host } = await freeLoop(loud);
    expect(host.state.length).toBeCloseTo(2.4, 2);
  });

  it("drops the quiet before the first note of a free loop begun at the press", async () => {
    // Half a second of quiet after the press, then playing to the end.
    const signal = (frame: number) =>
      frame >= 1_500 ? loud(frame) : room(frame);
    const { host } = await freeLoop(signal);
    const loop = host.mix().samples;
    // From the first note to the press: the 30 ms kept before it come at the loop's end.
    expect(host.state.length).toBeCloseTo(1.9, 2);
    const first = loop.findIndex((value) => Math.abs(value) > 0.1);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThanOrEqual(40);
    // And it is the take, moved whole: every sample after the fade in is the playing (one level,
    // raised by make-up gain), alternating as it was played.
    const body = loop.subarray(60).map(Math.abs);
    expect(Math.min(...body)).toBeCloseTo(Math.max(...body), 5);
    expect(Math.min(...body)).toBeGreaterThan(0.29);
  });

  it("ends a long, steady free loop at the playing too (a short wait before the press)", async () => {
    // Four seconds with no let-up, then 0.3 s before the press: the quiet is under a tenth of the take.
    const signal = (frame: number) =>
      frame < 5_000 ? loud(frame) : room(frame);
    const { host } = await freeLoop(signal, { pressAt: 5_300 });
    expect(host.state.length).toBeGreaterThan(4.12);
    expect(host.state.length).toBeLessThan(4.18);
  });

  it("never shortens a loop rounded to beats or bars", async () => {
    const signal = (frame: number) =>
      frame < 2_500 ? loud(frame) : room(frame);
    const { host, advance } = setup({ signal });
    await host.handle(
      {
        action: "record",
        startAt: BASE + 1_000,
        bars: null,
        bpm: 120,
        beatsPerBar: 4,
        quantize: "bar",
      },
      true,
    );
    advance(3_400);
    host.finish();
    advance(400);
    expect(host.state.length).toBe(2);
    expect(host.state.bars).toBe(1);
  });

  /** The microphone delivers nothing until it has been open for `ms` (as heard): an iPhone's slow start. */
  const lateMic = (kit: ReturnType<typeof setup>, ms: number) => {
    const open = kit.env.openMic.bind(kit.env);
    kit.env.openMic = (context, onSamples, options) => {
      const from = Math.round(context.currentTime * RATE) + DELAY * RATE + ms;
      return open(
        context,
        (frame, samples) => {
          if (frame >= from) onSamples(frame, samples);
        },
        options,
      );
    };
  };

  it("starts a first layer with no count-in when the microphone is really listening, so the first note is kept", async () => {
    const kit = setup({ signal: () => 0.6 });
    lateMic(kit, 300);
    const { host, advance, states } = kit;
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4, trim: false },
      true,
    );
    advance(3_000);
    expect(host.state.layers).toHaveLength(1);
    const loop = host.mix().samples;
    expect(loop).toHaveLength(2_000);
    // Its first 20 ms hold the playing (after the 12 ms fade in), not the time the microphone took.
    expect(Math.max(...loop.subarray(0, 20).map(Math.abs))).toBeGreaterThan(
      0.3,
    );
    expect(Math.min(...loop.subarray(SEAM).map(Math.abs))).toBeGreaterThan(0.3);
    expect(states.find((state) => state.finished)!.finished!.lateSeconds).toBe(
      undefined,
    );
  });

  it("keeps an overdub at its given time when the microphone opens late, and says how late", async () => {
    const kit = setup({ signal: () => 0.6 });
    const { host, advance, states, sources } = kit;
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4, trim: false },
      true,
    );
    advance(2_600);
    lateMic(kit, 300);
    // 100 ms ahead, at loop position 0.6 s.
    const at = kit.now() + 100;
    const position = (at - host.state.start!) % 2_000;
    await host.handle(
      { action: "record", startAt: at, passes: 1, trim: false },
      true,
    );
    advance(2_600);
    expect(host.state.layers).toHaveLength(2);
    const finished = states.find(
      (state) => state.finished?.number === 2,
    )!.finished!;
    expect(finished.lateSeconds).toBeCloseTo(0.2, 1);
    // In its place: silent for the 0.2 s the microphone missed (after the pass's own end, faded out
    // over its first 12 ms), then the playing.
    const take = playing(sources).at(-1)!.data();
    expect(
      Math.max(...take.subarray(position + SEAM, position + 190).map(Math.abs)),
    ).toBe(0);
    expect(take[(position + 260) % 2_000]).toBeCloseTo(0.6, 5);
  });

  it("plays the loop louder while an overdub records (a speaker), then back to its level", async () => {
    const { host, advance, gains, sources } = setup({ signal: () => 0.2 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(2_600);
    const top = host.state.start! + 2 * 2_000;
    const before = sources.length;
    await host.handle(
      { action: "record", startAt: top, passes: 1, louder: 2 },
      true,
    );
    // The louder loop's gains play beside the layers, from the overdub's top, in step with the loop.
    const at = (top - BASE) / 1000;
    const louder = sources
      .slice(before)
      .find((source) => source.started?.when === at)!;
    expect(louder.loop).toBe(true);
    expect(louder.started!.offset).toBeCloseTo(0, 3);
    expect(louder.data()).toHaveLength(2_000);
    // Added to the output's own 1: twice as loud, but held down at the loop's loudest place (-6 dBFS, its
    // seam) so it stays under full level.
    const gain = (i: number) => 1 + louder.data()[i]!;
    expect(gain(1_000)).toBeCloseTo(2, 2);
    expect(gain(0) * 0.5).toBeLessThan(0.91);
    const amount = gains.at(-1)!;
    expect(louder.output).toBe(amount);
    expect(amount.schedule).toEqual([{ value: 1, time: at }]);
    advance(top - BASE - 2_600 + 2_300);
    expect(host.state.layers).toHaveLength(2);
    // Back to the loop's own level, for good.
    expect(amount.schedule.at(-1)!.value).toBe(0);
    expect(louder.stoppedAt).not.toBeNull();
  });

  it("keeps a layer as it sounds until the overdub recording over it is over, then swaps in the cleaned one", async () => {
    const { host, env, advance } = setup({ signal: () => 0.2 });
    const jobs: { reference: Float32Array | null; done: () => void }[] = [];
    env.clean = (job) =>
      new Promise((resolve) => {
        jobs.push({
          reference: job.reference?.slice() ?? null,
          done: () =>
            resolve({ data: job.take.map(() => 0.01), trimmed: false }),
        });
      });
    const level = () => host.state.layers.map((layer) => layer.peak);
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4, trim: false },
      true,
    );
    advance(2_600);
    const top = host.state.start! + 2 * 2_000;
    const overdub = (startAt: number) =>
      host.handle(
        { action: "record", startAt, passes: 1, cancelBleed: true },
        true,
      );
    await overdub(top);
    advance(top - BASE - 2_600 + 2_300);
    expect(host.state.layers).toHaveLength(2);
    // The third begins with the second still being cleaned, and its cleaning ends while it records.
    await overdub(top + 4_000);
    advance(2_700);
    expect(host.state.status).toBe("overdubbing");
    const second = jobs.at(-1)!;
    const before = level()[1]!;
    second.done();
    await flush();
    expect(level()[1]).toBe(before);
    advance(2_000);
    // What is taken out of the third is what was played: the first two as they sounded then.
    expect(host.state.layers).toHaveLength(3);
    const heard = jobs.at(-1)!.reference!;
    expect(heard[1_000]).toBeGreaterThan(before);
    // And now the cleaned second is in.
    expect(level()[1]).toBeCloseTo(0.01, 5);
  });

  it("takes the loop's bleed out of an overdub when it is sure, and says how loud it was", async () => {
    // The first layer is noise heard from 1 000 to 3 000; from 3 000 the loop plays (position 0 at
    // 3 000) and the microphone hears only its echo: 0.3 of it, 2 frames late, and a reflection.
    const noise = (i: number) => {
      const x = Math.sin(i * 12.9898) * 43758.5453;
      return (x - Math.floor(x) - 0.5) * 1.2;
    };
    // The echo is of the loop as it plays (its first 12 ms hold the seam's crossfade), read once
    // the first layer is kept.
    let loop: Float32Array | null = null;
    const signal = (frame: number) => {
      if (frame < 1_000) return 0;
      if (frame < 3_000 || !loop) return noise(frame - 1_000);
      const at = (frame - 3_000) % 2_000;
      return (
        0.3 * loop[(at - 2 + 2_000) % 2_000]! +
        0.1 * loop[(at - 9 + 2_000) % 2_000]!
      );
    };
    const { host, advance, chosen, files, sources } = setup({ signal });
    await host.handle(
      {
        action: "record",
        startAt: BASE + 1_000,
        bars: 1,
        bpm: 120,
        beatsPerBar: 4,
        trim: false,
      },
      true,
    );
    advance(3_600);
    expect(host.state.start).toBe(BASE + 3_000);
    loop = host.mix().samples;
    expect(chosen.systemCancel).toBe(false);
    const top = BASE + 5_000;
    await host.handle(
      {
        action: "record",
        startAt: top,
        passes: 1,
        cancelBleed: true,
        systemCancel: true,
      },
      true,
    );
    // The microphone was asked for the device's own echo cancelling.
    expect(chosen.systemCancel).toBe(true);
    advance(top - BASE - 3_600 + 2_300);
    const [, overdub] = host.state.layers;
    expect(overdub).toBeDefined();
    // All of the take was bleed: about as loud as the take, and taken out.
    expect(overdub!.bleedDb).toBeGreaterThan(-1);
    const cleaned = playing(sources).at(-1)!.data();
    expect(Math.max(...cleaned.subarray(SEAM).map(Math.abs))).toBeLessThan(
      0.03,
    );
    // In the take's first 12 ms the echo of the loop's end is crossfaded onto the echo of its start
    // (the seam), which the fit doesn't model: a little is left there, well under the echo itself.
    expect(overdub!.peak).toBeLessThan(0.15);
    // What it did, for checking: found 2 frames late (2 ms at this rate), cancelled.
    expect(overdub!.bleed).toMatchObject({
      outcome: "cancelled",
      sure: true,
      delayMs: 2,
      systemCancel: true,
    });
    // And the take as recorded, with what the speaker played, can be saved to check offline.
    const saved = (await host.handle(
      { action: "save", check: true },
      true,
    )) as { saved: boolean; name: string };
    expect(saved).toEqual({ saved: true, name: "Overdub check.wav" });
    const wav = files.at(-1)!.bytes;
    // A stereo WAV: two channels.
    expect(new DataView(wav.buffer, wav.byteOffset).getUint16(22, true)).toBe(
      2,
    );
    // Nobody played in it. Deleted again, the loop is as it was before.
    await host.handle({ action: "remove", id: overdub!.id }, true);
    expect(host.mix().samples).toEqual(loop);
  });

  it("keeps the loop silent through an overdub's count-in (not before it), then brings it back at the top", async () => {
    const { host, advance, gains, sources } = setup({ signal: () => 0.6 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(2_600);
    const master = gains[0]!;
    const top = host.state.start! + 2 * 2_000;
    await host.handle(
      {
        action: "record",
        startAt: top,
        passes: 1,
        quietFrom: top - 1_000,
      },
      true,
    );
    const startTime = (top - BASE) / 1000;
    // Down from the count-in's first beat (not the press), back to full at the top (a few ms
    // before, so the downbeat is whole).
    const down = master.schedule.at(-2)!;
    const back = master.schedule.at(-1)!;
    expect(down.value).toBe(0);
    expect(down.time).toBeCloseTo(startTime - 1, 6);
    expect(back.value).toBe(1);
    expect(back.time).toBeCloseTo(startTime - 0.004, 6);
    // The layers keep playing underneath, in time: nothing to restart at the top.
    expect(playing(sources).length).toBeGreaterThanOrEqual(1);
    advance(top - BASE - 2_600 + 2_200);
    expect(host.state.layers).toHaveLength(2);

    // Undone during a count-in: the loop is heard again at once.
    const next = host.state.start! + 4 * 2_000;
    await host.handle(
      {
        action: "record",
        startAt: next,
        passes: 1,
        quietFrom: next - 1_000,
      },
      true,
    );
    expect(master.schedule.at(-2)!.value).toBe(0);
    host.undo();
    expect(master.schedule.at(-1)).toMatchObject({ value: 1 });
    expect(master.schedule.at(-1)!.time).toBeLessThan((next - BASE) / 1000 - 1);

    // Without the option an overdub leaves the loop as it is.
    advance(1_000);
    const count = master.schedule.length;
    await host.handle(
      { action: "record", startAt: host.state.start! + 6 * 2_000, passes: 1 },
      true,
    );
    expect(master.schedule.length).toBe(count);
  });

  it("stops when the first layer closes if asked (playAfter false), then plays on Play", async () => {
    const { host, advance, sources } = setup({ signal: () => 0.6 });
    await host.handle(
      {
        action: "record",
        bars: 1,
        bpm: 120,
        beatsPerBar: 4,
        playAfter: false,
      },
      true,
    );
    advance(2_600);
    expect(host.state.layers).toHaveLength(1);
    expect(host.state.status).toBe("stopped");
    expect(playing(sources)).toHaveLength(0);
    // A free first layer closed by a press stops too.
    host.clear();
    advance(1_000);
    await host.handle({ action: "record", playAfter: false }, true);
    advance(1_500);
    host.finish();
    advance(200);
    expect(host.state.layers).toHaveLength(1);
    expect(host.state.status).toBe("stopped");
    expect(playing(sources)).toHaveLength(0);
    await host.handle({ action: "play" }, true);
    expect(host.state.status).toBe("playing");
  });

  it("plays from a point in the loop (after a pause)", async () => {
    const { host, advance, sources } = setup({ signal: () => 0.6 });
    await host.handle(
      {
        action: "record",
        bars: 1,
        bpm: 120,
        beatsPerBar: 4,
        playAfter: false,
      },
      true,
    );
    advance(2_600);
    await host.handle({ action: "play", from: 1 }, true);
    const source = playing(sources)[0]!;
    expect(source.started!.offset).toBeCloseTo(1, 3);
    advance(100);
    expect(host.state.position).toBeGreaterThan(1);
    expect(host.state.position).toBeLessThan(1.2);
  });

  it("asked late to start with a click, it starts as far in as the click is", async () => {
    const { host, advance, sources, now } = setup({ signal: () => 0.6 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4, playAfter: false },
      true,
    );
    advance(2_600);
    // The message took 160 ms longer than the click waited; the loop itself starts 40 ms from now.
    await host.handle({ action: "play", startAt: now() - 160, from: 1 }, true);
    expect(playing(sources)[0]!.started!.offset).toBeCloseTo(1.2, 3);
    await host.handle({ action: "stop" }, true);
    await host.handle({ action: "play", startAt: now() + 100 }, true);
    expect(playing(sources)[0]!.started!.offset).toBe(0);
  });

  it("tells the tool the place being heard, after the output's delay, so the ring comes round with the loop (1.0.2 (42))", async () => {
    const { host, advance, env } = setup({ signal: () => 0.6 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4, playAfter: false },
      true,
    );
    advance(2_600);
    // AirPods: what plays is heard a quarter of a second later.
    env.heardDelay = () => 0.25;
    await host.handle({ action: "play" }, true);
    advance(1_000);
    // 1 s after Play (less the 40 ms lead), the ear is at 0.71 s of the 2 s loop, not 0.96.
    expect(host.state.position).toBeCloseTo(0.71, 2);
    advance(1_500);
    // Past the end, as heard (2.21 s): round again from the top.
    expect(host.state.position).toBeCloseTo(0.21, 2);
  });

  it("an overdub pressed on a stopped loop starts it at the top; cancelled before it begins, the loop stays stopped", async () => {
    const { host, advance, sources } = setup({ signal: () => 0.6 });
    await host.handle(
      {
        action: "record",
        bars: 1,
        bpm: 120,
        beatsPerBar: 4,
        playAfter: false,
      },
      true,
    );
    advance(2_600);
    expect(host.state.status).toBe("stopped");
    // Counting in for 2 s, then the loop plays from its top while the layer records one pass.
    const at = host.state.start ?? BASE + 2_600 + 2_000;
    await host.handle({ action: "record", startAt: at, passes: 1 }, true);
    expect(host.state.status).toBe("waiting");
    host.undo();
    expect(host.state.status).toBe("stopped");
    expect(playing(sources)).toHaveLength(0);
    expect(host.state.layers).toHaveLength(1);
    advance(1_000);
    const top = BASE + 3_600 + 2_000;
    await host.handle({ action: "record", startAt: top, passes: 1 }, true);
    advance(2_100);
    expect(host.state.status).toBe("overdubbing");
    // It began at the loop's top.
    expect(host.state.position).toBeLessThan(0.2);
    advance(2_100);
    // One pass, then the loop plays on with both layers.
    expect(host.state.layers).toHaveLength(2);
    expect(host.state.status).toBe("playing");
    advance(4_000);
    expect(host.state.layers).toHaveLength(2);
    expect(host.state.status).toBe("playing");
  });

  it("ends a recording when the microphone stops, by its own event or by going quiet, then records again", async () => {
    const { host, advance, audio, states } = setup({ signal: () => 0.6 });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(300);
    audio.endMic();
    expect(host.state.status).toBe("empty");
    expect(states.at(-1)?.stopped).toMatch(/microphone stopped sending/);
    // A track that just stops sending, with no event.
    advance(500);
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(300);
    audio.silent = true;
    advance(3_000);
    expect(host.state.status).toBe("empty");
    expect(
      states.filter((state) =>
        state.stopped?.includes("microphone stopped sending"),
      ),
    ).toHaveLength(2);
    audio.silent = false;
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(2_600);
    expect(host.state.layers).toHaveLength(1);
  });

  it("raises a quiet microphone layer to -6 dBFS, by at most +30 dB, as one gain", async () => {
    const record = async (level: number) => {
      // Steady until the loop's end (heard frame 2 040), so nothing is crossfaded onto its start;
      // the samples are read after the 12 ms fade in.
      const { host, advance, sources } = setup({
        signal: (frame) => (frame < 2_040 ? level : 0),
      });
      await host.handle(
        { action: "record", bars: 1, bpm: 120, beatsPerBar: 4 },
        true,
      );
      advance(2_600);
      expect(host.state.status).toBe("playing");
      return { data: playing(sources)[0]!.data().subarray(SEAM), host };
    };
    // A faint SM57 straight into an interface: about -26 dBFS.
    const quiet = await record(0.05);
    expect(Math.min(...quiet.data)).toBeCloseTo(MAKEUP_TARGET, 5);
    expect(Math.max(...quiet.data)).toBeCloseTo(MAKEUP_TARGET, 5);
    expect(quiet.host.state.layers[0]!.peak).toBeCloseTo(0.501, 3);
    // Near silence comes up by +30 dB and no more, so the room's hiss stays quiet.
    const silent = await record(0.001);
    expect(Math.max(...silent.data)).toBeCloseTo(0.001 * MAKEUP_MAX, 5);
    // Already loud: left as it was.
    const loud = await record(0.8);
    expect(Math.max(...loud.data)).toBeCloseTo(0.8, 5);
  });

  it("tells the tool how loud the input really was (before make-up gain): almost silent, or too loud", async () => {
    const take = async (level: number) => {
      const { host, advance, states } = setup({ signal: () => level });
      await host.handle(
        { action: "record", bars: 1, bpm: 120, beatsPerBar: 4, trim: false },
        true,
      );
      advance(2_600);
      return states.find((state) => state.finished)!.finished!;
    };
    // A take the make-up gain raised by 30 dB: its own level was 0.001.
    const quiet = await take(0.001);
    expect(quiet.inputPeak).toBeCloseTo(0.001, 3);
    expect(quiet.peak).toBeGreaterThan(0.03);
    expect((await take(0.995)).inputPeak).toBeGreaterThanOrEqual(0.98);
    expect((await take(0.4)).inputPeak).toBeCloseTo(0.4, 3);
  });

  it("brings a boosted layer back down when its last moment was louder, never below what was played", async () => {
    // Quiet until just after the preview starts (heard frame ~1 690), then loud to the loop's end
    // (2 040). Read after the 12 ms fade in.
    const { host, advance, sources } = setup({
      signal: (frame) => (frame >= 1_900 && frame < 2_040 ? 0.4 : 0.05),
    });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4, trim: false },
      true,
    );
    advance(2_600);
    expect(host.state.status).toBe("playing");
    const data = playing(sources)[0]!.data().subarray(SEAM);
    expect(Math.max(...data)).toBeLessThanOrEqual(MAKEUP_TARGET + 1e-6);
    expect(Math.min(...data)).toBeGreaterThanOrEqual(0.05);
    // Still one gain for the whole layer: loud and quiet keep their ratio.
    expect(Math.max(...data) / Math.min(...data)).toBeCloseTo(8, 4);
  });

  it("hears a faint input start when the room is quiet", async () => {
    // A dynamic microphone with no preamp: playing at -36 dBFS over a -60 dBFS room.
    const signal = (frame: number) => (frame >= 3_000 ? 0.016 : 0.001);
    const { host, advance } = setup({ signal });
    await host.handle(
      {
        action: "record",
        startOn: "sound",
        bars: null,
        bpm: 120,
        beatsPerBar: 4,
        quantize: "none",
      },
      true,
    );
    advance(2_000);
    expect(host.state.status).toBe("waiting");
    advance(1_500);
    expect(host.state.status).toBe("recording");
    expect(soundThreshold(Infinity)).toBe(0.04);
    expect(soundThreshold(0.001)).toBe(0.01);
    expect(soundThreshold(0.004)).toBeCloseTo(0.024, 6);
    expect(soundThreshold(0.02)).toBe(0.04);
  });

  it("waits for sound before a loop set in bars, gives up after half a minute of quiet, and won't wait in an overdub", async () => {
    const { host, advance, states } = setup({
      signal: (frame) => (frame >= 1_000 ? 0.3 : 0),
    });
    await host.handle(
      { action: "record", startOn: "sound", bars: 1, bpm: 120, beatsPerBar: 4 },
      true,
    );
    advance(3_400);
    expect(host.state).toMatchObject({ status: "playing", length: 2, bars: 1 });
    await expect(
      host.handle({ action: "record", startOn: "sound", passes: 1 }, true),
    ).rejects.toThrow(/first layer/);

    const quiet = setup({ signal: () => 0.001 });
    await quiet.host.handle({ action: "record", startOn: "sound" }, true);
    quiet.advance(31_000);
    expect(quiet.host.state.status).toBe("empty");
    expect(
      quiet.states.some((state) =>
        /Nothing was heard for 30 seconds/.test(state.stopped ?? ""),
      ),
    ).toBe(true);
    expect(quiet.mics[0]!.open).toBe(false);
    expect(states.length).toBeGreaterThan(0);
  });

  it("stops waiting for sound when the musician presses finish first", async () => {
    const { host, advance, states } = setup({ signal: () => 0 });
    await host.handle({ action: "record", startOn: "sound" }, true);
    advance(500);
    host.finish();
    expect(host.state.status).toBe("empty");
    expect(states.at(-1)!.stopped).toMatch(/Nothing was heard yet/);
  });

  it("never records by itself after the phone took the sound, even one still opening its microphone (1.0.2 (42))", async () => {
    // Playing from the start: anything the microphone hears would begin a layer waiting for sound.
    const { host, advance, states } = setup({ signal: () => 0.3 });
    // The interruption lands while the first layer is still getting ready (its state says "empty").
    const pending = host.handle(
      { action: "record", startOn: "sound", stopOn: "silence" },
      true,
    );
    expect(host.state.status).toBe("empty");
    expect(host.interrupt()).toBe(true);
    await expect(pending).rejects.toThrow(/phone needed the sound/);
    advance(3_000);
    expect(host.state).toMatchObject({ status: "empty", layers: [] });

    // Waiting for the first note when it comes: dropped, and playing afterwards starts nothing.
    const quiet = setup({ signal: () => 0 });
    await quiet.host.handle(
      { action: "record", startOn: "sound", stopOn: "silence" },
      true,
    );
    quiet.advance(500);
    expect(quiet.host.state.status).toBe("waiting");
    expect(quiet.host.interrupt()).toBe(true);
    expect(quiet.host.state).toMatchObject({ status: "empty", layers: [] });
    expect(
      quiet.states.some((state) => /phone needed/.test(state.stopped ?? "")),
    ).toBe(true);
    quiet.advance(3_000);
    expect(quiet.host.state.status).toBe("empty");
    expect(quiet.mics.every((mic) => !mic.open)).toBe(true);
    // Nothing going: nothing to say.
    expect(quiet.host.interrupt()).toBe(false);
    expect(states.some((state) => state.status === "recording")).toBe(false);
  });

  describe("keeps a layer that had ended when its last samples never come", () => {
    const loop = {
      action: "record",
      bars: 1,
      bpm: 120,
      beatsPerBar: 4,
    } as const;
    /** A call: the phone takes the sound, and the context's clock and the microphone stand still. */
    const call = (one: ReturnType<typeof setup>) => {
      const at = one.context.currentTime;
      const clock = vi
        .spyOn(one.context, "currentTime", "get")
        .mockReturnValue(at);
      one.audio.silent = true;
      expect(one.host.interrupt()).toBe(true);
      one.advance(3_000);
      clock.mockRestore();
      one.audio.silent = false;
    };

    it("a first layer in bars, cut off by a call: kept with its length and make-up gain, and nothing plays by itself", async () => {
      const one = setup({ signal: () => 0.05 });
      await one.host.handle({ ...loop, trim: false }, true);
      one.advance(1_000);
      call(one);
      expect(one.host.state).toMatchObject({
        status: "stopped",
        length: 2,
        bars: 1,
        bpm: 120,
        layers: [{ number: 1 }],
      });
      expect(one.host.state.layers[0]!.peak).toBeCloseTo(MAKEUP_TARGET, 2);
      expect(one.states.some((state) => state.stopped)).toBe(false);
      expect(one.states.filter((state) => state.finished)).toHaveLength(1);
      one.advance(3_000);
      expect(playing(one.sources)).toHaveLength(0);
      // The end the call made is faded out, not cut: what is there falls to nothing.
      const { samples } = one.host.mix();
      const last = samples.findLastIndex((sample) => sample !== 0);
      expect(last).toBeGreaterThan(900);
      expect(last).toBeLessThan(1_000);
      expect(samples[last]!).toBeLessThan(0.1);
      await one.host.handle({ action: "play" }, true);
      expect(playing(one.sources)).toHaveLength(1);
    });

    it("a free first layer, cut off by a call", async () => {
      const one = setup({ signal: () => 0.6 });
      await one.host.handle({ action: "record", trim: false }, true);
      one.advance(1_500);
      call(one);
      expect(one.host.state).toMatchObject({
        status: "stopped",
        layers: [{ number: 1 }],
      });
      expect(one.host.state.length).toBeGreaterThan(1.3);
      expect(playing(one.sources)).toHaveLength(0);
    });

    it("an overdub, cut off by a call: both layers stay, and the loop stands still", async () => {
      const one = setup({ signal: () => 0.6 });
      await one.host.handle(loop, true);
      one.advance(2_600);
      await one.host.handle({ action: "record", passes: null }, true);
      one.advance(1_000);
      call(one);
      expect(one.host.state).toMatchObject({
        status: "stopped",
        layers: [{ number: 1 }, { number: 2 }],
      });
      expect(playing(one.sources)).toHaveLength(0);
    });

    it.each([
      ["the microphone's track ends", "endMic"],
      ["the app leaves the screen", "hide"],
    ])("Finish, then %s", async (_what, how) => {
      const lose = (one: ReturnType<typeof setup>) =>
        how === "endMic" ? one.audio.endMic() : one.audio.page!(false);
      const one = setup({ signal: () => 0.6 });
      await one.host.handle({ action: "record", trim: false }, true);
      one.advance(1_500);
      one.host.finish();
      lose(one);
      expect(one.host.state.layers).toHaveLength(1);
      expect(one.mics.every((mic) => !mic.open)).toBe(true);
      // An overdub of one pass whose end has been reached needs no press.
      one.advance(100);
      await one.host.handle({ action: "record", passes: 1 }, true);
      const { endsAt } = one.host.state.recording!;
      one.advance(endsAt! + 20 - one.now());
      expect(one.host.state.recording).not.toBeNull();
      lose(one);
      expect(one.host.state.layers).toHaveLength(2);
      // One still being played goes, as before.
      await one.host.handle({ action: "record", passes: null }, true);
      one.advance(500);
      lose(one);
      expect(one.host.state.layers).toHaveLength(2);
      expect(one.states.at(-1)!.stopped).toBeTruthy();
    });

    it("Stop just as the first sound arrives: nothing was captured, so nothing is kept", async () => {
      const one = setup({ signal: () => 0.6 });
      await one.host.handle({ ...loop, startAt: one.now() + 100 }, true);
      one.advance(120);
      one.host.stop();
      one.audio.endMic();
      expect(one.host.state).toMatchObject({ status: "empty", layers: [] });
    });
  });

  it("drops a free loop that was too short", async () => {
    const { host, advance, states } = setup();
    await host.handle({ action: "record" }, true);
    advance(100);
    host.finish();
    expect(host.state.status).toBe("empty");
    expect(states.at(-1)!.stopped).toMatch(/too short/);
  });

  it("mutes, sets volumes, undoes, redoes, deletes and clears", async () => {
    const { host, advance, sources, gains } = setup();
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(2_600);
    await host.handle({ action: "record" }, true);
    advance(2_400);
    const [one, two] = host.state.layers;
    await host.handle({ action: "layer", id: one!.id, muted: true }, false);
    await host.handle({ action: "layer", id: two!.id, volume: 0.5 }, false);
    expect(host.state.layers.map((l) => [l.muted, l.volume])).toEqual([
      [true, 1],
      [false, 0.5],
    ]);
    expect(gains.some((g) => g.targets.includes(0))).toBe(true);
    expect(gains.some((g) => g.targets.includes(0.5))).toBe(true);
    await host.handle({ action: "undo" }, false);
    expect(host.state).toMatchObject({ redo: 1, layers: [{ id: one!.id }] });
    expect(playing(sources)).toHaveLength(1);
    await host.handle({ action: "redo" }, false);
    expect(host.state).toMatchObject({
      redo: 0,
      layers: [{ id: one!.id }, { id: two!.id }],
    });
    expect(playing(sources)).toHaveLength(2);
    await host.handle({ action: "remove", id: one!.id }, false);
    expect(host.state.layers.map((l) => l.id)).toEqual([two!.id]);
    await host.handle({ action: "clear" }, false);
    expect(host.state).toMatchObject({
      status: "empty",
      length: 0,
      layers: [],
      redo: 0,
    });
    expect(playing(sources)).toHaveLength(0);
  });

  it("names layers by what is there: delete layer 2, record again, and the new one is Layer 2 (21 Dec)", async () => {
    const { host, advance } = setup();
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(2_600);
    for (let i = 0; i < 2; i++) {
      await host.handle({ action: "record" }, true);
      advance(2_400);
    }
    expect(host.state.layers.map((l) => l.number)).toEqual([1, 2, 3]);
    const [, two, three] = host.state.layers;
    await host.handle({ action: "remove", id: two!.id }, false);
    expect(host.state.layers.map((l) => [l.id, l.number])).toEqual([
      [host.state.layers[0]!.id, 1],
      [three!.id, 2],
    ]);
    await host.handle({ action: "record" }, true);
    advance(2_400);
    expect(host.state.layers.map((l) => l.number)).toEqual([1, 2, 3]);
    expect(host.state.layers.at(-1)!.id).not.toBe(three!.id);
    // Undo and redo keep the names in order too.
    await host.handle({ action: "undo" }, false);
    expect(host.state.layers.map((l) => l.number)).toEqual([1, 2]);
    await host.handle({ action: "redo" }, false);
    expect(host.state.layers.map((l) => l.number)).toEqual([1, 2, 3]);
  });

  it("clears the loop but keeps its layers, so Undo can bring the sound back", async () => {
    const { host, advance, sources } = setup();
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(2_600);
    await host.handle({ action: "record" }, true);
    advance(2_400);
    const ids = host.state.layers.map((l) => l.id);
    expect(ids).toHaveLength(2);
    const kept = host.clearKeeping();
    expect(kept).toBe(2);
    expect(host.state).toMatchObject({ status: "empty", layers: [] });
    expect(playing(sources)).toHaveLength(0);
    expect(host.restoreCleared(kept)).toBe(true);
    expect(host.state.layers.map((l) => l.id)).toEqual(ids);
    expect(host.state.redo).toBe(0);
    expect(playing(sources)).toHaveLength(2);
    // Once something else has happened to the loop, the old layers are not brought back.
    expect(host.clearKeeping()).toBe(2);
    await host.handle({ action: "clear" }, false);
    expect(host.restoreCleared(2)).toBe(false);
    expect(host.state.layers).toEqual([]);
  });

  it("brings back a stopped loop without starting it, by Undo and by redo", async () => {
    const { host, advance, sources } = setup();
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(2_600);
    await host.handle({ action: "stop" }, true);
    advance(100);
    const before = sources.length;
    expect(host.restoreCleared(host.clearKeeping())).toBe(true);
    host.undo();
    host.redo();
    expect(host.state.layers).toHaveLength(1);
    expect(sources).toHaveLength(before);
    // Undone while it plays, it plays again.
    await host.handle({ action: "play" }, true);
    host.undo();
    host.redo();
    expect(playing(sources)).toHaveLength(1);
  });

  it("starts its sound in the press that asks for a file, before the file is chosen", async () => {
    const { host, env, audio } = setup();
    let made = -1;
    env.pickFile = async () => {
      made = audio.made;
      return null;
    };
    await host.loadFile();
    expect(made).toBe(1);
  });

  it("offers a loop the tool cleared back as it was, until the message goes or the loop changes", async () => {
    const { host, advance, sources, asides } = setup();
    const record = async () => {
      await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
      advance(2_600);
    };
    await record();
    await host.handle({ action: "record" }, true);
    advance(2_400);
    const before = host.state.layers;
    await host.handle({ action: "clear" }, false);
    expect(host.state).toMatchObject({ status: "empty", length: 0, redo: 0 });
    expect(host.restoreAside(asides.at(-1)!)).toBe(true);
    expect(host.state).toMatchObject({
      status: "playing",
      length: 2,
      bpm: 120,
      layers: before,
    });
    expect(playing(sources)).toHaveLength(2);
    // The message went: nothing is left to bring back.
    await host.handle({ action: "clear" }, false);
    const gone = asides.at(-1)!;
    host.releaseAside(gone);
    expect(host.restoreAside(gone)).toBe(false);
    // A new recording: the app hears that the old loop can't come back.
    await record();
    await host.handle({ action: "clear" }, false);
    const old = asides.at(-1)!;
    expect(old).toEqual({ layer: null });
    await record();
    expect(asides.at(-1)).toBeNull();
    expect(host.restoreAside(old)).toBe(false);
    expect(host.state.layers).toHaveLength(1);
  });

  it("puts a layer the tool deleted back in its place", async () => {
    const { host, advance, sources, asides } = setup();
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(2_600);
    await host.handle({ action: "record" }, true);
    advance(2_400);
    const before = host.state.layers;
    await host.handle({ action: "remove", id: before[0]!.id }, false);
    expect(asides.at(-1)).toEqual({ layer: 1 });
    expect(playing(sources)).toHaveLength(1);
    expect(host.restoreAside(asides.at(-1)!)).toBe(true);
    expect(host.state.layers).toEqual(before);
    expect(playing(sources)).toHaveLength(2);
    // The only layer too: the loop's length comes back with it.
    host.undo();
    await host.handle({ action: "remove", id: before[0]!.id }, false);
    expect(host.restoreAside(asides.at(-1)!)).toBe(true);
    expect(host.state).toMatchObject({ length: 2, layers: [before[0]] });
  });

  it("fades a layer out when it stops, rather than cutting it", async () => {
    const { host, advance, sources, context } = setup();
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(2_600);
    const [source] = playing(sources);
    const gain = source!.output!;
    const now = context.currentTime;
    await host.handle({ action: "stop" }, false);
    expect(gain.schedule.at(-1)).toEqual({ value: 0, time: now });
    expect(source!.stoppedAt).toBeGreaterThan(now + 0.01);
    // Played again at its own level, not through the faded one.
    await host.handle({ action: "play" }, false);
    expect(playing(sources)[0]!.output).not.toBe(gain);
  });

  it("Stop while the microphone is still opening records nothing", async () => {
    const { host, env, mics, advance } = setup();
    const { openMic } = env;
    let allow = () => {};
    env.openMic = async (...args) => {
      await new Promise<void>((resolve) => (allow = resolve));
      return openMic(...args);
    };
    const pending = host.handle({ action: "record" }, true);
    const outcome = expect(pending).rejects.toThrow(/stopped/);
    await flush();
    await host.handle({ action: "finish" }, false);
    expect(host.state.status).toBe("empty");
    allow();
    await outcome;
    advance(1_000);
    expect(host.state).toMatchObject({ status: "empty", layers: [] });
    expect(mics.every((mic) => !mic.open)).toBe(true);
  });

  it("Stop while the sound is still waking records nothing", async () => {
    const { host, env, mics } = setup();
    const { context } = env;
    let wake = () => {};
    env.context = async () => {
      await new Promise<void>((resolve) => (wake = resolve));
      return context();
    };
    const pending = host.handle({ action: "record" }, true);
    const outcome = expect(pending).rejects.toThrow(/stopped/);
    await flush();
    await host.handle({ action: "stop" }, false);
    wake();
    await outcome;
    expect(mics).toHaveLength(0);
    expect(host.state.status).toBe("empty");
  });

  it("won't add a file chosen while a recording began", async () => {
    const { host, env, chosen, advance } = setup();
    chosen.file = {
      samples: new Float32Array(RATE).fill(0.4),
      sampleRate: RATE,
    };
    const { pickFile } = env;
    let choose = () => {};
    env.pickFile = async () => {
      await new Promise<void>((resolve) => (choose = resolve));
      return pickFile();
    };
    const file = host.handle({ action: "file" }, true);
    const outcome = expect(file).rejects.toThrow(/Finish the recording/);
    await flush();
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    choose();
    await outcome;
    advance(2_600);
    expect(host.state.layers).toHaveLength(1);
    expect(host.state.length).toBe(2);
  });

  it("cleans a layer that was undone meanwhile, for when it is redone", async () => {
    const { host, env, advance } = setup({ signal: () => 0.2 });
    let done = () => {};
    env.clean = (job) =>
      new Promise((resolve) => {
        done = () =>
          resolve({ data: job.take.map(() => 0.01), trimmed: false });
      });
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(2_600);
    await host.handle({ action: "record", passes: 1, cancelBleed: true }, true);
    advance(4_600);
    expect(host.state.layers).toHaveLength(2);
    host.undo();
    done();
    await flush();
    host.redo();
    expect(host.state.layers[1]!.peak).toBeCloseTo(0.01, 5);
  });

  it("shows the takes it kept before the room ran out", async () => {
    const { host, takes, advance, takesChanged } = setup();
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(2_600);
    const { put } = takes;
    let kept = 0;
    takes.put = async (take) => {
      if (kept++) throw new Error("No room");
      await put(take);
    };
    await expect(
      host.handle({ action: "keep", layers: true }, true),
    ).rejects.toThrow("couldn't keep the loop");
    expect(await takes.all()).toHaveLength(1);
    expect(takesChanged()).toBe(1);
  });

  it("plays at half speed and reversed, and won't overdub that way", async () => {
    const { host, advance, sources } = setup({
      signal: (frame) => (frame - 0) / 10_000,
    });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, trim: false },
      true,
    );
    advance(2_600);
    await host.handle({ action: "playback", speed: 0.5, reverse: true }, false);
    const [source] = playing(sources);
    expect(source!.playbackRate.value).toBe(0.5);
    // The reversed buffer is the layer backwards.
    expect(source!.data()[0]).toBeGreaterThan(source!.data()[1_999]!);
    expect(host.state).toMatchObject({ speed: 0.5, reverse: true });
    await expect(host.handle({ action: "record" }, true)).rejects.toThrow(
      /normal speed/,
    );
    await host.handle({ action: "stop" }, false);
    expect(host.state.status).toBe("stopped");
    expect(playing(sources)).toHaveLength(0);
    await host.handle({ action: "play" }, false);
    expect(host.state.status).toBe("playing");
  });

  it("plays a new loop as it was played, after one at half speed or reversed", async () => {
    const { host, advance, sources, asides } = setup();
    const record = async () => {
      await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
      advance(2_600);
    };
    const slow = { speed: 0.5, reverse: true } as const;
    await record();
    await host.handle({ action: "playback", ...slow }, false);
    await host.handle({ action: "clear" }, false);
    expect(host.state).toMatchObject({ speed: 1, reverse: false });
    // Undo of the Clear brings the loop back as it sounded.
    expect(host.restoreAside(asides.at(-1)!)).toBe(true);
    expect(host.state).toMatchObject(slow);
    // Every layer undone, and nothing recorded after all: Redo sounds as before.
    await host.handle({ action: "undo" }, false);
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    expect(host.state).toMatchObject({ speed: 1, reverse: false });
    await host.handle({ action: "undo" }, false);
    expect(host.state).toMatchObject(slow);
    advance(1_100);
    await record();
    expect(host.state.layers).toHaveLength(1);
    expect(host.state).toMatchObject({ speed: 1, reverse: false });
    expect(playing(sources)[0]!.playbackRate.value).toBe(1);
  });

  it("holds at most eight layers and limits how fast recordings start", async () => {
    const { host, advance } = setup();
    await host.handle({ action: "record", bars: 1, bpm: 240 }, true);
    await expect(host.handle({ action: "record" }, true)).rejects.toThrow(
      /Already recording/,
    );
    advance(1_400);
    for (let i = 1; i < 8; i++) {
      await host.handle({ action: "record" }, true);
      advance(1_300);
    }
    expect(host.state.layers).toHaveLength(8);
    await expect(host.handle({ action: "record" }, true)).rejects.toThrow(
      /8 layers/,
    );
    await host.handle({ action: "undo" }, false);
    await host.handle({ action: "record" }, true);
    await expect(host.handle({ action: "record" }, true)).rejects.toThrow(
      /Already recording|Wait a moment/,
    );
  });

  it("saves the mix as a WAV through the app's question, and keeps it as takes", async () => {
    const { host, advance, files, takes, takesChanged } = setup({
      signal: () => 0.5,
    });
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(2_600);
    const saved = (await host.handle(
      { action: "save", name: "My loop", passes: 2 },
      false,
    )) as { saved: boolean; name: string };
    expect(saved).toEqual({ saved: true, name: "My loop.wav" });
    const bytes = files[0]!.bytes;
    expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe("RIFF");
    expect(
      new DataView(bytes.buffer, bytes.byteOffset).getUint32(24, true),
    ).toBe(RATE);
    expect(bytes.byteLength).toBe(44 + 2 * 2_000 * 2);
    await host.handle({ action: "playback", speed: 0.5 }, false);
    await host.handle({ action: "save" }, false);
    // Half speed is the same samples at half the rate.
    expect(
      new DataView(
        files[1]!.bytes.buffer,
        files[1]!.bytes.byteOffset,
      ).getUint32(24, true),
    ).toBe(RATE / 2);

    await expect(host.handle({ action: "keep" }, false)).rejects.toThrow(
      /button/,
    );
    const kept = (await host.handle(
      { action: "keep", layers: true },
      true,
    )) as { ids: string[] };
    expect(kept.ids).toHaveLength(2);
    const all = await takes.all();
    expect(all.map((t) => t.name)).toEqual(["Loop 1", "Loop 1 · layer 1"]);
    expect(all[0]).toMatchObject({
      owner: "looper",
      mime: "audio/wav",
      duration: 4,
      bpm: 60,
    });
    // The layer as the mix plays it, so the two line up and its tempo is right.
    expect(all[1]).toMatchObject({ duration: 4, bpm: 60 });
    expect(takesChanged()).toBe(1);
  });

  it("keeps the layers of a reversed loop backwards too, as its mix is", async () => {
    const { host, advance, takes } = setup({
      signal: (frame) => frame / 10_000,
    });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, trim: false },
      true,
    );
    advance(2_600);
    await host.handle({ action: "playback", reverse: true }, false);
    await host.handle({ action: "keep", layers: true }, true);
    for (const take of await takes.all()) {
      const wav = new DataView(await take.blob!.arrayBuffer());
      const at = (frame: number) => wav.getInt16(44 + frame * 2, true);
      expect(at(200)).toBeGreaterThan(at(1_800));
    }
  });

  it("records the chosen audio input, and a MIDI keyboard the same way", async () => {
    const { host, advance, chosen } = setup({ signal: () => 0.2 });
    const listed = await host.handle({ action: "sources" }, false);
    expect(listed).toMatchObject({ permission: "granted", midi: true });
    expect(
      (listed as { devices: { id: string }[] }).devices.map(
        (device) => device.id,
      ),
    ).toContain("iface");
    await expect(
      host.handle({ action: "sources", ask: true }, false),
    ).rejects.toThrow(/button/);
    await host.handle(
      {
        action: "input",
        source: "microphone",
        deviceId: "iface",
        label: "Guitar interface",
      },
      false,
    );
    expect(host.state.input).toEqual({
      source: "microphone",
      deviceId: "iface",
      label: "Guitar interface",
      permission: "granted",
      channel: 0,
      channels: 0,
    });
    // One not named is the default microphone.
    await host.handle({ action: "input", source: "microphone" }, false);
    expect(host.state.input).toMatchObject({
      deviceId: "",
      label: "Microphone",
    });
    await host.handle(
      { action: "input", source: "microphone", deviceId: "iface" },
      false,
    );
    await host.handle({ action: "record", bars: 1, bpm: 240 }, true);
    expect(chosen).toMatchObject({ kind: "mic", deviceId: "iface" });
    advance(1_400);
    await host.handle({ action: "input", source: "midi" }, false);
    await host.handle({ action: "record" }, true);
    expect(chosen.kind).toBe("midi");
    advance(1_300);
    expect(host.state.layers).toHaveLength(2);
    expect(host.state.input.source).toBe("midi");
  });

  it("records one input of an audio interface, and checks the input's level before recording", async () => {
    const { host, advance, chosen, mics, states } = setup();
    await host.handle(
      {
        action: "input",
        source: "microphone",
        deviceId: "iface",
        label: "Guitar interface",
        channel: 2,
      },
      false,
    );
    expect(host.state.input).toMatchObject({
      deviceId: "iface",
      channel: 2,
      channels: 0,
    });
    await expect(
      host.handle({ action: "monitor", on: true }, false),
    ).rejects.toThrow(/button the musician presses/);
    await host.handle({ action: "monitor", on: true }, true);
    expect(chosen).toMatchObject({ deviceId: "iface", channel: 2 });
    advance(200);
    expect(host.state).toMatchObject({
      monitoring: true,
      status: "empty",
      input: { channels: 2 },
    });
    expect(host.state.level).toBeGreaterThan(0.5);
    // Recording takes over the microphone the check opened: closing and opening it again would change an
    // iPhone's audio under the count-in. The press that opened it counts for the recording too.
    await host.handle({ action: "record", bars: 1, bpm: 240 }, false);
    expect(mics).toHaveLength(1);
    expect(mics[0]!.open).toBe(true);
    expect(host.state.monitoring).toBe(false);
    expect(chosen.channel).toBe(2);
    advance(1_300);
    expect(host.state.layers).toHaveLength(1);
    // A check stops by itself after a minute, and on monitor(false).
    await host.handle({ action: "monitor", on: true }, true);
    advance(61_000);
    expect(host.state).toMatchObject({ monitoring: false, level: 0 });
    expect(mics.at(-1)!.open).toBe(false);
    await host.handle({ action: "monitor", on: true }, true);
    advance(100);
    await host.handle({ action: "monitor", on: false }, false);
    expect(states.at(-1)!.monitoring).toBe(false);
    expect(mics.at(-1)!.open).toBe(false);
    // Changing the channel ends a check; MIDI can't be checked.
    await host.handle({ action: "monitor", on: true }, true);
    await host.handle(
      { action: "input", source: "microphone", channel: 0 },
      false,
    );
    expect(host.state).toMatchObject({
      monitoring: false,
      input: { channel: 0 },
    });
    await host.handle({ action: "input", source: "midi" }, false);
    await expect(
      host.handle({ action: "monitor", on: true }, true),
    ).rejects.toThrow(/microphone or audio interface/);
  });

  it("checks the input on the press after the sound couldn't start", async () => {
    const { host, env, advance } = setup({ signal: () => 0.4 });
    const { context } = env;
    env.context = async () => {
      throw new Error("The sound couldn't start. Press the button again.");
    };
    const check = () => host.handle({ action: "monitor", on: true }, true);
    await expect(check()).rejects.toThrow(/Press the button again/);
    expect(host.state.monitoring).toBe(false);
    env.context = context;
    await check();
    advance(200);
    expect(host.state.level).toBeGreaterThan(0.5);
  });

  it("opens the microphone anew before the count-in when the check has been on for a while", async () => {
    const { host, advance, mics } = setup({ signal: () => 0.4 });
    await host.handle({ action: "monitor", on: true }, true);
    advance(11_000);
    // The Looper asks for the check again before its count-in, then records.
    await host.handle({ action: "monitor", on: true }, true);
    expect(mics.map((mic) => mic.open)).toEqual([false, true]);
    await host.handle({ action: "record", bars: 1, bpm: 240 }, true);
    expect(mics).toHaveLength(2);
    expect(mics[1]!.open).toBe(true);
  });

  it("opens its own microphone when the check's is old, and closes a waiting one when the recording fails", async () => {
    const { host, advance, mics } = setup({ signal: () => 0.4 });
    await host.handle({ action: "monitor", on: true }, true);
    advance(11_000);
    await expect(
      host.handle({ action: "record", bars: 1, bpm: 240 }, false),
    ).rejects.toThrow(/button the musician presses/);
    await host.handle({ action: "record", bars: 1, bpm: 240 }, true);
    expect(mics.map((mic) => mic.open)).toEqual([false, true]);
    advance(1_300);
    await host.handle({ action: "clear" }, true);
    await host.handle({ action: "monitor", on: true }, true);
    await expect(
      host.handle(
        { action: "record", bars: 32, bpm: 20, beatsPerBar: 16 },
        true,
      ),
    ).rejects.toThrow(/at most/);
    expect(mics.every((mic) => !mic.open)).toBe(true);
    expect(host.state.monitoring).toBe(false);
  });

  it("explains a missing microphone, and pauses only after the musician refuses it", async () => {
    const { host, env, advance } = setup();
    const record = () =>
      host.handle({ action: "record", bars: 1, bpm: 240 }, true);
    env.openMic = async () => {
      throw Object.assign(new Error("Requested device not found"), {
        name: "NotFoundError",
      });
    };
    await expect(record()).rejects.toThrow(/No microphone was found/);
    advance(300);
    await expect(record()).rejects.toThrow(/No microphone was found/);
    env.openMic = async () => {
      throw Object.assign(new Error("Permission denied"), {
        name: "NotAllowedError",
      });
    };
    advance(300);
    await expect(record()).rejects.toThrow(/blocked|permission/);
    advance(300);
    await expect(record()).rejects.toThrow(/was refused a moment ago/);
  });

  it("starts a new loop once every layer is undone or cleared, at its own length", async () => {
    const { host, advance, chosen } = setup();
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(2_600);
    expect(host.state.length).toBe(2);
    host.undo();
    expect(host.state).toMatchObject({ status: "empty", redo: 1 });
    await host.handle({ action: "record", bars: 1, bpm: 240 }, true);
    advance(1_600);
    expect(host.state).toMatchObject({
      status: "playing",
      length: 1,
      bpm: 240,
      redo: 0,
      layers: [{ number: 1 }],
    });
    // Clear loop, then waiting for the first note (which an overdub can't).
    host.clearKeeping();
    await host.handle({ action: "record", startOn: "sound" }, true);
    host.undo();
    // A file sets the length too.
    const tone = new Float32Array(RATE * 3).fill(0.4);
    chosen.file = { samples: tone, sampleRate: RATE };
    await host.handle({ action: "file" }, true);
    expect(host.state).toMatchObject({ length: 3, layers: [{ number: 1 }] });
  });

  it("can still bring an undone layer back, at its length, when the recording after it came to nothing", async () => {
    const { host, env, advance } = setup();
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(2_600);
    const [layer] = host.state.layers;
    host.undo();
    await host.handle({ action: "record", bars: 1, bpm: 240 }, true);
    host.undo();
    expect(host.state).toMatchObject({ status: "empty", redo: 1 });
    advance(300);
    const { openMic } = env;
    env.openMic = async () => {
      throw Object.assign(new Error("Requested device not found"), {
        name: "NotFoundError",
      });
    };
    await expect(
      host.handle({ action: "record", bars: 1, bpm: 240 }, true),
    ).rejects.toThrow(/No microphone was found/);
    env.openMic = openMic;
    host.redo();
    expect(host.state).toMatchObject({
      status: "playing",
      length: 2,
      bpm: 120,
      layers: [{ id: layer!.id }],
    });
  });

  it("keeps a layer brought back while a new first recording was still starting", async () => {
    const { host, advance } = setup();
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(2_600);
    host.undo();
    const pending = host.handle({ action: "record", bars: 1, bpm: 240 }, true);
    host.redo();
    await expect(pending).rejects.toThrow(/loop changed just now/);
    expect(host.state).toMatchObject({
      status: "playing",
      length: 2,
      bpm: 120,
      layers: [{ number: 1 }],
    });
  });

  it("puts a stopped loop back as it was when an overdub's microphone won't open", async () => {
    const { host, env, advance, gains, sources } = setup({
      signal: () => 0.6,
    });
    await host.handle(
      { action: "record", bars: 1, bpm: 120, beatsPerBar: 4, playAfter: false },
      true,
    );
    advance(2_600);
    expect(host.state.status).toBe("stopped");
    env.openMic = async () => {
      throw Object.assign(new Error("Requested device not found"), {
        name: "NotFoundError",
      });
    };
    await expect(
      host.handle({ action: "record", passes: 1, louder: 2 }, true),
    ).rejects.toThrow(/No microphone was found/);
    // Not left playing, nor with the overdub's louder gains on it.
    expect(host.state.status).toBe("stopped");
    expect(playing(sources)).toHaveLength(0);
    expect(gains.at(-1)!.schedule.map(({ value }) => value)).toEqual([1, 0]);
  });

  it("adds an audio file as the loop, then a shorter file as another layer", async () => {
    const { host, chosen, sources } = setup();
    await expect(host.handle({ action: "file" }, false)).rejects.toThrow(
      /button/,
    );
    const tone = new Float32Array(RATE);
    tone.fill(0.4);
    chosen.file = { samples: tone, sampleRate: RATE };
    const added = (await host.handle({ action: "file" }, true)) as {
      id: string;
      trimmed: boolean;
    };
    expect(added).toMatchObject({ trimmed: false });
    expect(host.state).toMatchObject({
      status: "playing",
      length: 1,
      layers: [{ id: added.id }],
    });
    expect(playing(sources)[0]!.data()[0]).toBeCloseTo(0.4, 5);
    const short = new Float32Array(RATE / 2);
    short.fill(0.2);
    chosen.file = { samples: short, sampleRate: RATE };
    await host.handle({ action: "file" }, true);
    const overdub = playing(sources).at(-1)!.data();
    expect(overdub).toHaveLength(RATE);
    expect(overdub[0]).toBeCloseTo(0.2, 5);
    expect(overdub[RATE - 1]).toBe(0);
    chosen.file = null;
    expect(await host.handle({ action: "file" }, true)).toBeNull();
  });

  it("lets go of the microphone and the sound when the tool closes", async () => {
    const { host, advance, mics, sources } = setup();
    await host.handle({ action: "record", bars: 1, bpm: 120 }, true);
    advance(500);
    host.dispose();
    await flush();
    expect(mics[0]!.open).toBe(false);
    expect(playing(sources)).toHaveLength(0);
  });
});

describe("looper helpers", () => {
  it("resamples, fits a file to a loop, and renders a MIDI note", () => {
    expect(resampleMono(new Float32Array([0, 1]), 1, 2, 10)).toHaveLength(4);
    expect(resampleMono(new Float32Array(61), 1, 1, 60)).toHaveLength(60);
    expect(Array.from(fitToLoop(new Float32Array([1, 2]), 4))).toEqual([
      1, 2, 0, 0,
    ]);
    const voices: MidiVoice[] = [];
    applyMidi(voices, "note-on", 69, 1);
    const sounded = renderMidiVoices(voices, 8_000, 200);
    expect(sounded.some((sample) => Math.abs(sample) > 0.05)).toBe(true);
    applyMidi(voices, "note-off", 69, 0);
    renderMidiVoices(voices, 1_000, 5_000);
    expect(voices).toHaveLength(0);
    // Longer than the loop: faded out to the cut, or it ticks on every pass.
    const cut = fitToLoop(new Float32Array(20).fill(1), 10, 4);
    expect(cut[5]).toBe(1);
    expect(cut[9]).toBe(0);
    expect(cut[8]).toBeLessThan(cut[7]!);
  });

  it("draws peaks and writes 16-bit WAV", () => {
    expect(layerPeaks(new Float32Array([0, -0.5, 0.25, 1]), 2)).toEqual([
      0.5, 1,
    ]);
    const wav = encodeWav(new Float32Array([0, 1, -1]), 8_000);
    const view = new DataView(wav.buffer);
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(32767);
    expect(view.getInt16(48, true)).toBe(-32768);
  });
});

describe("the browser's sound for the loop", () => {
  it("gives up on a context that never starts, so the next press makes another", async () => {
    vi.useFakeTimers();
    const closed: string[] = [];
    vi.stubGlobal(
      "AudioContext",
      class {
        state = "suspended";
        resume = () => new Promise<void>(() => {});
        close = async () => void closed.push("closed");
      },
    );
    const made = browserLooperEnv(() => 0).context();
    const failed = expect(made).rejects.toThrow(/Press the button again/);
    await vi.advanceTimersByTimeAsync(5_000);
    await failed;
    expect(closed).toEqual(["closed"]);
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
});

describe("a MIDI keyboard into the loop", () => {
  it("starts and ends each note at its own frame, inside a block", () => {
    const changes: MidiChange[] = [
      { frame: 1_100, type: "note-on", midi: 69, velocity: 1 },
      { frame: 1_300, type: "note-off", midi: 69, velocity: 0 },
      { frame: 2_600, type: "note-on", midi: 69, velocity: 1 },
    ];
    const voices: MidiVoice[] = [];
    const block = renderMidiBlock(voices, changes, 1_000, 1_024, 48_000);
    expect(block).toHaveLength(1_024);
    expect(block.slice(0, 100).every((x) => x === 0)).toBe(true);
    expect(block.slice(101, 300).some((x) => x !== 0)).toBe(true);
    // The next block's note waits for it.
    expect(changes.map((change) => change.frame)).toEqual([2_600]);
    // The same sound as the note played in one piece from its own frame.
    const whole: MidiVoice[] = [];
    applyMidi(whole, "note-on", 69, 1);
    const alone = renderMidiVoices(whole, 48_000, 200);
    expect(block[250]).toBeCloseTo(alone[150]!, 5);
  });

  it("dates a note by when the key moved, and says how late the loop is heard", async () => {
    const key: { onmidimessage?: ((event: unknown) => void) | null } = {};
    let tick = () => {};
    vi.stubGlobal("navigator", {
      requestMIDIAccess: async () => ({ inputs: new Map([["a", key]]) }),
    });
    vi.stubGlobal("window", {
      setInterval: (fn: () => void) => {
        tick = fn;
        return 1;
      },
      clearInterval: () => {},
    });
    const context = {
      currentTime: 1,
      sampleRate: 48_000,
      outputLatency: 0.03,
      baseLatency: 0.01,
    };
    const heard: { frame: number; samples: Float32Array }[] = [];
    const env = browserLooperEnv(
      () => 0,
      undefined,
      async () => 0.12,
    );
    const input = await env.openMidi(
      context as unknown as LooperContext,
      (frame, samples) => heard.push({ frame, samples }),
    );
    expect(input.delay).toBeCloseTo(0.15, 6);
    // The page hears of the key 10 ms after it moved, and the block is made 8 ms later still.
    vi.spyOn(performance, "now").mockReturnValue(5_000);
    context.currentTime = 1.012;
    key.onmidimessage!({
      data: new Uint8Array([0x90, 69, 127]),
      timeStamp: 4_990,
    });
    context.currentTime = 1.02;
    tick();
    input.stop();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    const [block] = heard;
    expect(block!.frame).toBe(48_000);
    // 2 ms into the block: 96 frames.
    const first = block!.samples.findIndex((x) => x !== 0);
    expect(first).toBeGreaterThanOrEqual(96);
    expect(first).toBeLessThan(100);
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

  it("a layer asked for by the tool's time begins then, and the loop's times are the tool's", async () => {
    const shift = asleep();
    const { host, advance } = setup();
    const started = (await host.handle(
      {
        action: "record",
        startAt: BASE + 1_000 + shift,
        bars: 1,
        bpm: 120,
        beatsPerBar: 4,
        trim: false,
      },
      true,
    )) as { startAt: number };
    expect(started.startAt).toBeCloseTo(BASE + 1_000 + shift, 3);
    advance(1_500);
    expect(host.state.status).toBe("recording");
    expect(host.state.recording!.endsAt! - shift).toBeCloseTo(BASE + 3_000, -1);
    advance(2_000);
    expect(host.state.status).toBe("playing");
    // On the loop's own grid, two seconds a pass.
    const start = (host.state.start! - shift - BASE - 1_000) / 2_000;
    expect(start).toBeCloseTo(Math.round(start), 1);
  });
});
