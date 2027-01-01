import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript } from "../../../../templates/cut-script";

/**
 * lab.clock on the real Tone.js, which clock.test.ts replaces with a stand-in. Only the browser's audio is stood in
 * for here: the test moves the audio time itself, so a press can fall anywhere between two of Tone's updates.
 * Run these again before moving to Tone 15.5, which rewrites its stop and start.
 */
class FakeParam {
  minValue = -3.4e38;
  maxValue = 3.4e38;
  constructor(
    public value = 0,
    public defaultValue = value,
  ) {}
  setValueAtTime(value: number) {
    this.value = value;
    return this;
  }
  cancelScheduledValues() {
    return this;
  }
  linearRampToValueAtTime() {
    return this;
  }
  exponentialRampToValueAtTime() {
    return this;
  }
  setTargetAtTime() {
    return this;
  }
}
class FakeNode {
  numberOfInputs = 1;
  numberOfOutputs = 1;
  channelCount = 2;
  channelCountMode = "max";
  channelInterpretation = "speakers";
  gain = new FakeParam(1);
  offset = new FakeParam(1);
  constructor(public context: unknown) {}
  connect(node: unknown) {
    return node;
  }
  disconnect() {}
  start() {}
  stop() {}
  addEventListener() {}
  removeEventListener() {}
}
class FakeContext {
  length = 1;
  currentTime = 0;
  state = "suspended";
  destination = new FakeNode(this);
  listener = Object.fromEntries(
    ["position", "forward", "up"].flatMap((name) =>
      ["X", "Y", "Z"].map((axis) => [name + axis, new FakeParam()]),
    ),
  );
  constructor(public sampleRate: number) {}
  createGain() {
    return new FakeNode(this);
  }
  createConstantSource() {
    return new FakeNode(this);
  }
  createChannelSplitter() {
    return new FakeNode(this);
  }
  createChannelMerger() {
    return new FakeNode(this);
  }
  createAnalyser() {
    return new FakeNode(this);
  }
  addEventListener() {}
  removeEventListener() {}
}
class FakeOfflineContext extends FakeContext {}

// Tone looks for the browser's audio as it loads, so this comes before the import.
let frames: (() => void)[] = [];
for (const [name, value] of Object.entries({
  window: globalThis,
  self: globalThis,
  AudioParam: FakeParam,
  AudioNode: FakeNode,
  BaseAudioContext: FakeContext,
  OfflineAudioContext: FakeOfflineContext,
  requestAnimationFrame: (frame: () => void) => frames.push(frame),
  cancelAnimationFrame: () => {},
}))
  vi.stubGlobal(name, value);
vi.spyOn(console, "log").mockImplementation(() => {}); // Tone's version line
const Tone = await import("tone");
const { createClock } = await import("./clock");

/** A clock on a fresh Tone, its audio time in blocks of 128 samples, as a browser's moves. */
function setUp(sampleRate = 48_000) {
  const audio = new FakeOfflineContext(sampleRate);
  const context = new Tone.OfflineContext(
    audio as unknown as OfflineAudioContext,
  );
  Tone.setContext(context);
  const block = 128 / sampleRate;
  let blocks = 0;
  const LOOK_AHEAD = 0.1;
  Object.defineProperty(context, "_currentTime", {
    get: () => blocks * block + LOOK_AHEAD,
    set: () => {},
  });
  // What is playing now, without the look-ahead: Tone.immediate().
  Object.defineProperty(audio, "currentTime", { get: () => blocks * block });
  const clicks: number[] = [];
  const clock = createClock(
    {
      unlock: async () => {},
      click: (time: number) => clicks.push(time),
      cancelScheduled: () => {},
    } as unknown as Parameters<typeof createClock>[0],
    () => 0,
  );
  /** Time goes by; Tone doesn't notice yet. */
  const pass = (seconds: number) => {
    blocks += Math.round(seconds / block);
  };
  /** Tone's update, every 50 ms or so, and the screen's. */
  const update = () => {
    context.emit("tick");
    const due = frames;
    frames = [];
    for (const frame of due) frame();
  };
  const play = (seconds: number, every = 0.053) => {
    for (let t = 0; t < seconds; t += every) {
      pass(every);
      update();
    }
  };
  /** Beats still waiting in Tone. */
  const waiting = () =>
    (
      Tone.getTransport() as unknown as {
        _timeline: { _timeline: { time: number }[] };
      }
    )._timeline._timeline.length;
  play(1);
  return { clock, clicks, pass, update, play, waiting };
}

type Rig = ReturnType<typeof setUp>;

/** Every beat the clock calls for, as [bar, beat], with the count-in as bar -1. */
function beatsOf({ clock }: Rig) {
  const heard: { time: number; bar: number; beat: number }[] = [];
  clock.onBeat(
    ({ time, bar, beat, countingIn }) =>
      heard.push({ time, bar: countingIn ? -1 : bar, beat }),
    { duringCountIn: true },
  );
  return heard;
}

/** How far apart the beats are, in beats: all 1 when none is missing or doubled. */
const gaps = (heard: { time: number }[], bpm: number) =>
  heard
    .slice(1)
    .map(({ time }, i) => Math.round((time - heard[i]!.time) * bpm * 10) / 600);
const ones = (count: number) => Array<number>(count).fill(1);

describe("lab.clock on the real Tone: a quick stop and start", () => {
  it("a stop before play has begun leaves no beat behind to sound twice later", async () => {
    const rig = setUp();
    const { clock, pass, play, waiting } = rig;
    const heard = beatsOf(rig);
    clock.bpm = 185;
    await clock.start();
    play(2.7);
    clock.stop();
    play(0.5);
    const idle = waiting();
    // Start, and Stop again within the 0.05 s before play begins, at every distance from Tone's next update.
    for (let i = 0; i < 40; i++) {
      pass(0.02);
      await clock.start();
      pass(0.03);
      clock.stop();
      play(0.3, 0.05 + (i % 7) / 400);
      expect(waiting()).toBe(idle);
    }
    for (let take = 0; take < 3; take++) {
      heard.length = 0;
      await clock.start({ countIn: 1 });
      play(5);
      clock.stop();
      expect(gaps(heard, 185)).toEqual(ones(heard.length - 1));
      expect(heard.length).toBeGreaterThan(14);
      play(0.2);
    }
  });

  it("a stop just as a beat falls due takes no beat from the next take, the first one included", async () => {
    const rig = setUp();
    const { clock, clicks, pass, update, play, waiting } = rig;
    const heard = beatsOf(rig);
    clock.bpm = 185;
    const beat = 60 / 185;
    const idle = waiting();
    for (const due of [0, beat, 2 * beat]) {
      // The beat falls due in the time Tone hasn't worked through yet when Stop comes.
      await clock.start({ countIn: 1 });
      pass(0.05 + due - 0.01);
      update();
      pass(0.02);
      clock.stop();
      heard.length = clicks.length = 0;
      await clock.start({ countIn: 1 });
      // The next update comes late enough to hold both the leftover and the new beat 1.
      pass(0.06);
      update();
      play(3);
      clock.stop();
      expect(heard.slice(0, 5).map(({ bar, beat }) => [bar, beat])).toEqual([
        [-1, 0],
        [-1, 1],
        [-1, 2],
        [-1, 3],
        [0, 0],
      ]);
      expect(gaps(heard, 185)).toEqual(ones(heard.length - 1));
      expect(clicks).toHaveLength(4);
      play(0.3);
      expect(waiting()).toBe(idle);
    }
  });

  it("nothing comes after Stop, and the next take keeps its own tempo", async () => {
    const rig = setUp();
    const { clock, clicks, pass, play } = rig;
    const heard = beatsOf(rig);
    for (const [i, bpm] of [60, 185, 90, 240, 137, 70].entries()) {
      clock.bpm = bpm;
      heard.length = 0;
      await clock.start({ countIn: 1 });
      play(1.1 + i / 9);
      pass(0.013 * i);
      clock.stop();
      const [beats, counted] = [heard.length, clicks.length];
      expect(gaps(heard, bpm)).toEqual(ones(beats - 1));
      pass(0.03);
      play(1);
      expect(heard).toHaveLength(beats);
      expect(clicks).toHaveLength(counted);
    }
  });

  it("no callback runs during Stop, though beats fell due that Tone hadn't handed out yet", async () => {
    for (const due of [0, 1, 6]) {
      const rig = setUp();
      const { clock, clicks, pass, update, play } = rig;
      clock.bpm = 240;
      const calls = { beat: 0, bar: 0, sixteenth: 0, screen: 0 };
      clock.onBeat(
        ({ ui }) => {
          calls.beat++;
          ui(() => void calls.screen++);
        },
        { duringCountIn: true },
      );
      clock.every("1m", () => void calls.bar++, { duringCountIn: true });
      clock.every("16n", () => void calls.sixteenth++, { duringCountIn: true });
      await clock.start({ countIn: 1 });
      pass(0.05 + (due * 60) / 240 - 0.01);
      update();
      const before = JSON.stringify([calls, clicks.length]);
      pass(0.2); // the page is held up: a beat and several sixteenths fall due unseen
      clock.stop();
      expect(JSON.stringify([calls, clicks.length])).toBe(before);
      play(1);
      expect(JSON.stringify([calls, clicks.length])).toBe(before);
    }
  });

  it("a range played a set number of times stops while the tab is hidden, where the screen never updates", async () => {
    const rig = setUp();
    const { clock, play } = rig;
    const heard = beatsOf(rig);
    let stops = 0;
    clock.on("stop", () => void stops++);
    clock.bpm = 120;
    vi.stubGlobal("requestAnimationFrame", () => 0);
    try {
      clock.setRange({ from: 2, bars: 1, repeat: 2 });
      await clock.start();
      play(3.9);
      expect(clock.running).toBe(true);
      play(0.4);
      expect(clock.running).toBe(false);
      expect(stops).toBe(1);
      expect(heard).toHaveLength(8);
      // Stop just before the end calls the end off, so it can't stop the next take.
      await clock.start();
      play(4);
      clock.stop();
      await clock.start();
      play(1);
      expect(clock.running).toBe(true);
    } finally {
      vi.stubGlobal("requestAnimationFrame", (frame: () => void) =>
        frames.push(frame),
      );
    }
  });

  it("a range still ends when it is paused and resumed in its last moments", async () => {
    // The bar ends at 2.05 s, and that is handed over up to 0.1 s before.
    for (let at = 1.88; at < 2.05; at += 0.02) {
      const { clock, play } = setUp();
      clock.bpm = 120;
      clock.setRange({ from: 0, bars: 1, repeat: 1 });
      await clock.start();
      play(at);
      clock.pause();
      play(0.5);
      await clock.start();
      play(3);
      expect(clock.running, `paused at ${at.toFixed(2)}`).toBe(false);
    }
  });

  it("Tone still has the private part Stop relies on (if this fails, Tone was upgraded: see dropWaitingTicks)", () => {
    const rig = setUp();
    const ticker = (
      Tone.getTransport() as unknown as { _clock: { _lastUpdate: unknown } }
    )._clock;
    const before = ticker._lastUpdate;
    expect(before).toBeTypeOf("number");
    rig.play(0.2);
    expect(ticker._lastUpdate).toBeGreaterThan(before as number);
  });

  it("Stop still stops, without an error, when Tone lacks that part", async () => {
    const rig = setUp();
    const { clock, clicks, play } = rig;
    const heard = beatsOf(rig);
    let stops = 0;
    clock.on("stop", () => void stops++);
    await clock.start({ countIn: 1 });
    play(1);
    const transport = Tone.getTransport() as unknown as { _clock: object };
    const real = transport._clock;
    // The same clock, with that one part gone.
    transport._clock = new Proxy(real, {
      get: (target, key) =>
        key === "_lastUpdate"
          ? undefined
          : (Reflect.get(target, key, target) as unknown),
    });
    clock.stop();
    transport._clock = real;
    const counts = [heard.length, clicks.length];
    expect(clock.running).toBe(false);
    expect(stops).toBe(1);
    expect(Tone.getTransport().state).toBe("stopped");
    play(2);
    expect([heard.length, clicks.length]).toEqual(counts);
  });

  it("after ten minutes asleep, Stop works through none of the old beats, and the next take is whole", async () => {
    const rig = setUp();
    const { clock, clicks, pass, play } = rig;
    clock.bpm = 240;
    const heard = beatsOf(rig);
    for (let i = 0; i < 5; i++)
      clock.every("32n", () => {}, { duringCountIn: true });
    await clock.start();
    play(1);
    const beats = heard.length;
    const { _clock: ticker } = Tone.getTransport() as unknown as {
      _clock: { callback(time: number, ticks: number): void };
    };
    const ticks = vi.spyOn(ticker, "callback");
    pass(600);
    clock.stop();
    play(1);
    expect(ticks).not.toHaveBeenCalled();
    expect(heard).toHaveLength(beats);
    expect(clicks).toHaveLength(0);
    heard.length = 0;
    await clock.start({ countIn: 1 });
    play(3);
    clock.stop();
    expect(heard[0]).toMatchObject({ bar: -1, beat: 0 });
    expect(gaps(heard, 240)).toEqual(ones(heard.length - 1));
  });

  it("a stop from inside a beat's own callback stops there, and the next take is whole", async () => {
    const rig = setUp();
    const { clock, play } = rig;
    const heard = beatsOf(rig);
    clock.bpm = 200;
    let stopAt = 1;
    clock.onBeat(({ bar }) => {
      if (bar === stopAt) clock.stop();
    });
    await clock.start();
    play(3);
    expect(heard).toHaveLength(5);
    stopAt = 3;
    heard.length = 0;
    await clock.start();
    play(5);
    expect(heard).toHaveLength(13);
    expect(gaps(heard, 200)).toEqual(ones(12));
  });
});

describe("lab.clock on the real Tone: every beat still comes, once", () => {
  it("over long takes, at both sample rates and many tempos and start times", async () => {
    for (const sampleRate of [44_100, 48_000])
      for (const bpm of [40, 60, 70, 95, 120, 137, 185, 240]) {
        const rig = setUp(sampleRate);
        const heard = beatsOf(rig);
        rig.clock.bpm = bpm;
        for (const late of [0.007, 0.031]) {
          rig.pass(late);
          heard.length = 0;
          await rig.clock.start();
          rig.play((40 * 60) / bpm);
          rig.clock.stop();
          expect(heard.length).toBeGreaterThanOrEqual(40);
          expect(gaps(heard, bpm)).toEqual(ones(heard.length - 1));
        }
      }
  });

  it("callbacks that share a tick each run: two alike, a triplet against sixteenths, and a canon's two voices", async () => {
    const rig = setUp();
    const { clock, play } = rig;
    clock.bpm = 240; // the fastest, with the smallest subdivisions
    const count = { a: 0, b: 0, triplet: 0, sixteenth: 0, smallest: 0 };
    const same = () => void count.a++;
    clock.onBeat(same);
    clock.onBeat(same);
    clock.onBeat(() => void count.b++);
    clock.every("8t", () => void count.triplet++);
    clock.every("16n", () => void count.sixteenth++);
    clock.every("32n", () => void count.smallest++);
    clock.setRange({ from: 0, bars: 4, repeat: 1 });
    await clock.start();
    play(6);
    expect(clock.running).toBe(false);
    expect(count).toEqual({
      a: 32,
      b: 16,
      triplet: 48,
      sixteenth: 64,
      smallest: 128,
    });
  });

  it("a range set while paused is the one that plays next, from its start", async () => {
    const rig = setUp();
    const { clock, play } = rig;
    const heard = beatsOf(rig);
    clock.bpm = 120;
    clock.setRange({ from: 0, bars: 1 });
    await clock.start();
    play(1.2);
    clock.pause();
    play(0.3);
    heard.length = 0;
    clock.setRange({ from: 4, bars: 1 });
    await clock.start();
    play(2.3);
    clock.stop();
    expect(heard.slice(0, 5).map(({ bar, beat }) => [bar, beat])).toEqual([
      [4, 0],
      [4, 1],
      [4, 2],
      [4, 3],
      [4, 0],
    ]);
  });

  it("a loop, a jump back, a tempo change, swing and a pause keep their beats", async () => {
    const rig = setUp();
    const { clock, play } = rig;
    const heard = beatsOf(rig);
    clock.bpm = 180;
    // A one-bar loop: the same bar comes round again.
    clock.setRange({ from: 2, bars: 1, repeat: 3 });
    await clock.start();
    play(5);
    expect(heard.map(({ bar, beat }) => [bar, beat])).toEqual(
      [0, 1, 2].flatMap(() => [0, 1, 2, 3].map((beat) => [2, beat])),
    );
    // A jump back to the same bar while it plays.
    heard.length = 0;
    clock.setRange(null);
    await clock.start();
    play(1);
    clock.setRange({ from: 0 }, { countIn: 0 });
    await new Promise((resolve) => setTimeout(resolve)); // the jump starts once audio is ready
    play(1);
    clock.stop();
    expect(
      heard.filter(({ bar, beat }) => bar === 0 && beat === 0),
    ).toHaveLength(2);
    // The tempo changes on a beat.
    clock.setRange(null);
    heard.length = 0;
    const cancel = clock.onBeat(({ bar, beat, time }) => {
      if (bar === 1 && beat === 0) clock.setBpm(90, time);
    });
    await clock.start();
    play(6);
    clock.stop();
    cancel();
    expect(gaps(heard.slice(0, 5), 180)).toEqual(ones(4));
    expect(gaps(heard.slice(4), 90)).toEqual(ones(heard.length - 5));
    // Swing moves the off-beats, and drops none.
    clock.bpm = 200;
    clock.swing = 0.6;
    let eighths = 0;
    const stop = clock.every("8n", () => void eighths++);
    clock.setRange({ from: 0, bars: 4, repeat: 1 });
    await clock.start();
    play(6);
    stop();
    expect(eighths).toBe(32);
    // Pause and go on.
    clock.swing = 0;
    clock.setRange(null);
    heard.length = 0;
    await clock.start();
    play(1.4);
    clock.pause();
    play(0.4);
    await clock.start();
    play(2);
    clock.stop();
    const order = heard.map(({ bar, beat }) => bar * 4 + beat);
    expect(order).toEqual(order.map((_, i) => i));
  });

  it("a map of time signatures alone leaves the tempo to the player", async () => {
    const { clock, play } = setUp();
    clock.bpm = 100;
    clock.setTempoMap([
      { bar: 0, meter: [4, 4] },
      { bar: 2, meter: [3, 4] },
    ]);
    await clock.start();
    play(1);
    clock.bpm = 140;
    play(6); // over the change of meter
    expect(clock.bpm).toBeCloseTo(140, 3);
    clock.stop();
    expect(clock.bpm).toBeCloseTo(140, 3);
  });

  it("a tempo map set while playing gives the tempo back on Stop", async () => {
    const { clock, play } = setUp();
    clock.bpm = 100;
    await clock.start();
    play(1);
    clock.setTempoMap([{ bar: 1, bpm: 60 }]);
    play(4);
    expect(clock.bpm).toBeCloseTo(60, 3);
    clock.stop();
    expect(clock.bpm).toBeCloseTo(100, 3);
  });
});

describe("a tempo set by hand while a range's plan climbs, with nothing else in the tool", () => {
  async function climb(tempo: { step: number; to?: number }, from = 80) {
    const rig = setUp();
    const { clock } = rig;
    const tempos: number[] = [];
    clock.onBeat(({ bpm, passStart }) => {
      if (passStart) tempos.push(Math.round(bpm));
    });
    clock.bpm = from;
    clock.setRange({ from: 0, bars: 1, tempo });
    await clock.start();
    const passes = (count: number) => {
      while (tempos.length < count) rig.play(0.1);
      rig.play(0.5);
    };
    return { clock, tempos, passes };
  }

  it("goes on from it, up or down, and Stop keeps it", async () => {
    const up = await climb({ step: 5, to: 120 });
    up.passes(3);
    up.clock.bpm = 70;
    up.passes(6);
    expect(up.tempos).toEqual([80, 85, 90, 75, 80, 85]);
    up.clock.stop();
    expect(Math.round(up.clock.bpm)).toBe(70);

    const down = await climb({ step: -10, to: 60 }, 100);
    down.passes(2);
    down.clock.bpm = 80;
    down.passes(5);
    expect(down.tempos).toEqual([100, 90, 70, 60, 60]);
  });

  it("stays at one set past the end, and forgets it at the next Play", async () => {
    const { clock, tempos, passes } = await climb({ step: 5, to: 90 });
    passes(2);
    clock.bpm = 110;
    passes(4);
    clock.stop();
    clock.bpm = 80;
    await clock.start();
    passes(6);
    expect(tempos).toEqual([80, 85, 110, 110, 80, 85]);
  });
});

describe.each([
  ["Chord Play-Along", "chord-play-along.html"],
  [
    "the builder's example",
    "../packages/generator/examples/chord-play-along.html",
  ],
])("%s: a tempo set by hand while its loop climbs", (_, file) => {
  /** The tool's own handling on a real clock, looping one bar from 80, +5 each time up to 120. */
  async function loop(to = 120) {
    const rig = setUp();
    const { clock } = rig;
    const setByHand = runScript(
      `${["let byHand =", "function setByHand(", "lab.clock.onBeat(({ time, pass, passStart })"].map((head) => cutScript(file, head)).join("\n")}
       const applyLoop = () => {}, settleGroove = () => {}, persist = () => {}, report = () => {};
       const $ = () => ({ checked: true, classList: { remove() {} } });
       let chart = null, grooveMarks = [];
       ${cutScript(file, 'lab.clock.on("stop"')}
       return setByHand;`,
      { lab: { clock }, grooveWaiting: false },
    ) as () => void;
    const tempos: number[] = []; // as the band, listening after it, hears each pass's first beat
    clock.onBeat(({ bpm, passStart }) => {
      if (passStart) tempos.push(Math.round(bpm));
    });
    clock.bpm = 80;
    clock.setRange({ from: 0, bars: 1, tempo: { step: 5, to } });
    await clock.start();
    const set = (bpm: number) => {
      clock.bpm = bpm;
      setByHand();
    };
    /** Plays until `count` passes have begun. */
    const passes = (count: number) => {
      while (tempos.length < count) rig.play(0.1);
      rig.play(0.5);
    };
    return { ...rig, tempos, set, passes };
  }

  it("climbs again from that tempo, and Stop keeps it", async () => {
    const { clock, tempos, set, passes } = await loop();
    passes(3);
    set(70);
    passes(6);
    expect(tempos).toEqual([80, 85, 90, 75, 80, 85]);
    clock.stop();
    expect(Math.round(clock.bpm)).toBe(70);
  });
  it("stops climbing at the top, and stays at a tempo set above it", async () => {
    const { clock, tempos, set, passes } = await loop(90);
    passes(4);
    set(85);
    passes(6);
    set(110);
    passes(8);
    expect(tempos).toEqual([80, 85, 90, 90, 90, 90, 110, 110]);
    clock.stop();
    expect(Math.round(clock.bpm)).toBe(110);
  });
  it("left alone, Stop puts back the tempo Play was pressed at", async () => {
    const { clock, passes } = await loop();
    passes(3);
    clock.stop();
    expect(Math.round(clock.bpm)).toBe(80);
  });
});
