import { clockShift } from "@practice-lab/sdk/output-time";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InputBroker, explain, keepRunning } from "./input";
import { APP_MIC_SETTING } from "../services/sound/mic-access";

/**
 * The microphone paths of the app's InputBroker, with a fake getUserMedia and Web Audio (vitest runs in
 * Node): a refusal, a microphone unplugged or revoked mid-session, Stop, and closing the tool, plus the
 * recovery after iOS interrupts audio (a call, Siri, the app in the background).
 */

class FakeTrack extends EventTarget {
  stopped = false;
  stop() {
    this.stopped = true;
  }
  getSettings() {
    return { latency: 0.01 };
  }
  /** The system ended the track: unplugged, or permission revoked mid-session. */
  end() {
    this.dispatchEvent(new Event("ended"));
  }
}

class FakeStream {
  track = new FakeTrack();
  getTracks() {
    return [this.track];
  }
  getAudioTracks() {
    return [this.track];
  }
}

class FakeContext extends EventTarget {
  static last: FakeContext | null = null;
  state: string = "running";
  sampleRate = 48_000;
  currentTime = 0;
  resumes = 0;
  closed = false;
  destination = {};
  audioWorklet = { addModule: async () => {} };
  constructor() {
    super();
    FakeContext.last = this;
  }
  async resume() {
    this.resumes += 1;
    this.state = "running";
  }
  async close() {
    this.closed = true;
    this.state = "closed";
  }
  createMediaStreamSource() {
    return { connect: (node: unknown) => node };
  }
  createGain() {
    const gain = { gain: { value: 1 }, connect: (node: unknown) => node };
    return gain;
  }
  /** iOS took the audio away (a call), or gave it back. */
  set(state: string) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}

class FakeWorkletNode {
  port: { onmessage: ((event: MessageEvent) => void) | null } = {
    onmessage: null,
  };
  connect(node: unknown) {
    return node;
  }
}

const domError = (name: string) =>
  Object.assign(new Error(`${name} from the browser`), { name });

let doc: EventTarget & { visibilityState: string };

function stubBrowser(getUserMedia: () => Promise<unknown>) {
  doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia: vi.fn(getUserMedia) },
    permissions: { query: async () => ({ state: "prompt" }) },
  });
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", {
    clearInterval: () => {},
    setInterval: () => 0,
  });
  vi.stubGlobal("AudioContext", FakeContext);
  vi.stubGlobal("AudioWorkletNode", FakeWorkletNode);
}

function broker() {
  const sent: { kind: string; reason?: string }[] = [];
  const changes: [string, boolean][] = [];
  const asking: boolean[] = [];
  const blocked: string[] = [];
  const instance = new InputBroker(
    (event) => sent.push(event as { kind: string }),
    (source, active) => changes.push([source, active]),
    (_source, now) => asking.push(now),
    (source) => blocked.push(source),
  );
  return { instance, sent, changes, asking, blocked };
}

beforeEach(() => {
  FakeContext.last = null;
});
afterEach(() => vi.unstubAllGlobals());

describe("when an attack was heard", () => {
  afterEach(() => vi.useRealTimers());

  /** The microphone running, both clocks in hand: a frame every 20 ms, with the audio clock `behind` by so many ms. */
  async function listening() {
    vi.useFakeTimers({ toFake: ["performance"] });
    let node!: FakeWorkletNode;
    stubBrowser(async () => new FakeStream());
    vi.stubGlobal(
      "AudioWorkletNode",
      class extends FakeWorkletNode {
        constructor() {
          super();
          node = this;
        }
      },
    );
    const { instance, sent } = broker();
    await instance.start("microphone");
    const context = FakeContext.last!;
    const began = performance.now();
    const audio = () => (performance.now() - began) / 1000;
    const hear = (data: object) =>
      node.port.onmessage!({ data } as MessageEvent);
    const run = (ms: number, behind = 0) => {
      for (let t = 0; t < ms; t += 20) {
        vi.advanceTimersByTime(20);
        context.currentTime = audio() - behind / 1000;
        hear({
          type: "frame",
          time: context.currentTime,
          samples: new Float32Array(8192),
        });
      }
    };
    /** How many ms off an attack heard at `time` (audio clock) is dated when its message is handled now. */
    const dated = (time: number, lost = 0) => {
      hear({ type: "onset", time, level: 0.5 });
      const { at } = sent.at(-1) as unknown as { at: number };
      const real = performance.timeOrigin + began + (time + lost) * 1000 - 10;
      return Math.round(at - clockShift() - real);
    };
    return { context, audio, run, dated };
  }

  it("is the same when the audio clock was held up as it was handled", async () => {
    const { context, audio, run, dated } = await listening();
    run(1000);
    expect(dated(audio() - 0.005)).toBe(0);
    for (const held of [30, 60, 150, 300]) {
      const time = audio() + 0.001;
      vi.advanceTimersByTime(held);
      // The clock hasn't caught up yet.
      expect(dated(time), `held up for ${held} ms`).toBe(0);
      context.currentTime = audio();
      run(200);
      expect(dated(audio())).toBe(0);
    }
  });

  it("keeps a fast run of notes in order, also when one came while the clock was held up", async () => {
    const { context, audio, run, dated } = await listening();
    run(600);
    for (let n = 0; n < 12; n++) {
      const time = audio() + 0.001;
      // Every third note's message is handled before the clock has caught up.
      vi.advanceTimersByTime(40);
      if (n % 3) context.currentTime = audio();
      expect(dated(time), `note ${n}`).toBe(0);
      context.currentTime = audio();
    }
  });

  it("is right from the first, and again soon after the audio clock stopped for good", async () => {
    const { context, audio, run, dated } = await listening();
    context.currentTime = audio();
    expect(dated(audio())).toBe(0);
    run(1000);
    // A little sound lost, and the clock with it: followed within half a second.
    run(400, 80);
    expect(dated(audio() - 0.08, 0.08)).toBe(0);
    // Paused for less than a second, and the context says so: at once.
    context.set("suspended");
    vi.advanceTimersByTime(600);
    context.set("running");
    run(20, 680);
    expect(dated(audio() - 0.68, 0.68)).toBe(0);
    // A sleep nobody told us about: at once too.
    vi.advanceTimersByTime(30_000);
    run(20, 30_680);
    expect(dated(audio() - 30.68, 30.68)).toBe(0);
  });
});

describe("opening the microphone for a tool", () => {
  it("listens, and Stop releases the microphone (the iPhone's mic light goes out)", async () => {
    const stream = new FakeStream();
    stubBrowser(async () => stream);
    const { instance, changes, sent } = broker();
    await instance.start("microphone");
    expect(instance.listening.microphone).toBe(true);
    expect(changes).toEqual([["microphone", true]]);

    instance.stop("microphone");
    expect(stream.track.stopped).toBe(true);
    expect(FakeContext.last?.closed).toBe(true);
    expect(instance.listening.microphone).toBe(false);
    expect(changes.at(-1)).toEqual(["microphone", false]);
    expect(sent.at(-1)).toMatchObject({ kind: "stopped" });
  });

  it("closing the tool (dispose) releases the microphone too", async () => {
    const stream = new FakeStream();
    stubBrowser(async () => stream);
    const { instance } = broker();
    await instance.start("microphone");
    instance.dispose();
    expect(stream.track.stopped).toBe(true);
    expect(instance.listening.microphone).toBe(false);
  });

  it("asks only once when a tool asks twice at the same time", async () => {
    const stream = new FakeStream();
    stubBrowser(async () => stream);
    const { instance } = broker();
    await Promise.all([
      instance.start("microphone"),
      instance.start("microphone"),
    ]);
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("releases the microphone when its sound can't be read (another sample rate)", async () => {
    const stream = new FakeStream();
    stubBrowser(async () => stream);
    vi.stubGlobal(
      "AudioContext",
      class extends FakeContext {
        createMediaStreamSource(): never {
          throw domError("NotSupportedError");
        }
      },
    );
    const { instance } = broker();
    await expect(instance.start("microphone")).rejects.toThrow();
    expect(stream.track.stopped).toBe(true);
    expect(FakeContext.last?.closed).toBe(true);
    expect(instance.listening.microphone).toBe(false);
  });

  it("lets go at once when the tool closed while the phone was still asking", async () => {
    const stream = new FakeStream();
    let answer!: (value: unknown) => void;
    stubBrowser(() => new Promise((resolve) => (answer = resolve)));
    const { instance } = broker();
    const starting = instance.start("microphone");
    instance.dispose();
    answer(stream);
    await expect(starting).rejects.toThrow("Listening was stopped.");
    expect(stream.track.stopped).toBe(true);
    expect(instance.listening.microphone).toBe(false);
  });
});

describe("after the page slept, its own clock behind the tool's", () => {
  it("dates what it hears by the time both agree on, and its own frames by its own", async () => {
    let worklet!: FakeWorkletNode;
    stubBrowser(async () => new FakeStream());
    vi.stubGlobal(
      "AudioWorkletNode",
      class extends FakeWorkletNode {
        constructor() {
          super();
          worklet = this;
        }
      },
    );
    const page = () => performance.timeOrigin + performance.now();
    const now = vi.spyOn(Date, "now").mockImplementation(() => page() + 60_000);
    try {
      const { instance, sent } = broker();
      await instance.start("microphone");
      const frames: number[] = [];
      instance.listenFrames(({ wallClockAt }) => frames.push(wallClockAt));
      const hear = (data: object) =>
        worklet.port.onmessage!({ data } as MessageEvent);
      hear({ type: "onset", time: 0, level: 0.5 });
      const onset = sent.at(-1) as unknown as { kind: string; at: number };
      expect(onset.kind).toBe("onset");
      expect(Math.abs(onset.at - page() - 60_000)).toBeLessThan(200);
      hear({ type: "frame", time: 0, samples: new Float32Array(8192) });
      expect(Math.abs(frames[0]! - page())).toBeLessThan(200);
      instance.dispose();
    } finally {
      now.mockRestore();
      clockShift();
    }
  });
});

describe("a refused microphone", () => {
  it("tells the app (so it can show where to turn it back on) and gives the tool a clear reason", async () => {
    stubBrowser(async () => {
      throw domError("NotAllowedError");
    });
    const { instance, blocked, changes, asking } = broker();
    await expect(instance.start("microphone")).rejects.toThrow(
      /Microphone access was blocked|doesn't have permission/,
    );
    expect(blocked).toEqual(["microphone"]);
    expect(changes).toEqual([]);
    // The "why we ask" note is gone once the prompt is answered.
    expect(asking.at(-1)).toBe(false);
    expect(instance.listening.microphone).toBe(false);
  });

  it("doesn't call a busy microphone a refusal", async () => {
    stubBrowser(async () => {
      throw domError("NotReadableError");
    });
    const { instance, blocked } = broker();
    await expect(instance.start("microphone")).rejects.toThrow(/in use/);
    expect(blocked).toEqual([]);
  });

  it("can try again after the musician changes the setting", async () => {
    const stream = new FakeStream();
    let allowed = false;
    stubBrowser(async () => {
      if (!allowed) throw domError("NotAllowedError");
      return stream;
    });
    const { instance } = broker();
    await expect(instance.start("microphone")).rejects.toThrow();
    allowed = true;
    await instance.start("microphone");
    expect(instance.listening.microphone).toBe(true);
  });
});

describe("telling the app a microphone couldn't open (the day's counts)", () => {
  function reporting() {
    const failed: string[] = [];
    const blocked: string[] = [];
    const instance = new InputBroker(
      () => {},
      () => {},
      () => {},
      (source) => blocked.push(source),
      (source) => failed.push(source),
    );
    return { instance, failed, blocked };
  }

  it("a busy microphone is a failure; a refused one is only a refusal", async () => {
    stubBrowser(async () => {
      throw domError("NotReadableError");
    });
    const busy = reporting();
    await expect(busy.instance.start("microphone")).rejects.toThrow();
    expect([busy.failed, busy.blocked]).toEqual([["microphone"], []]);

    stubBrowser(async () => {
      throw domError("NotAllowedError");
    });
    const refused = reporting();
    await expect(refused.instance.start("microphone")).rejects.toThrow();
    expect([refused.failed, refused.blocked]).toEqual([[], ["microphone"]]);
  });

  it("a browser with no microphone to ask for is a failure", async () => {
    stubBrowser(async () => new FakeStream());
    vi.stubGlobal("navigator", {});
    const { instance, failed } = reporting();
    await expect(instance.start("microphone")).rejects.toThrow();
    expect(failed).toEqual(["microphone"]);
  });

  it("nothing when it opens, or when the musician had already moved on", async () => {
    stubBrowser(async () => new FakeStream());
    const opened = reporting();
    await opened.instance.start("microphone");
    let refuse!: (error: unknown) => void;
    stubBrowser(() => new Promise((_resolve, reject) => (refuse = reject)));
    const gone = reporting();
    const starting = gone.instance.start("microphone");
    gone.instance.dispose();
    refuse(domError("NotReadableError"));
    await expect(starting).rejects.toThrow();
    expect([...opened.failed, ...gone.failed]).toEqual([]);
  });
});

describe("the microphone going away mid-session", () => {
  it("stops listening and says why when the track ends (unplugged, or permission revoked)", async () => {
    const stream = new FakeStream();
    stubBrowser(async () => stream);
    const { instance, sent, changes } = broker();
    await instance.start("microphone");
    stream.track.end();
    expect(instance.listening.microphone).toBe(false);
    expect(sent.at(-1)).toEqual({
      kind: "stopped",
      source: "microphone",
      reason: "The microphone was disconnected.",
    });
    expect(changes.at(-1)).toEqual(["microphone", false]);
    expect(FakeContext.last?.closed).toBe(true);
  });

  it("resumes the audio after a phone call or Siri interrupted it", async () => {
    const stream = new FakeStream();
    stubBrowser(async () => stream);
    const { instance } = broker();
    await instance.start("microphone");
    const context = FakeContext.last!;
    const before = context.resumes;
    context.set("interrupted");
    expect(context.resumes).toBe(before + 1);
    expect(context.state).toBe("running");
  });

  it("waits for the app to come back to the front before resuming", async () => {
    const stream = new FakeStream();
    stubBrowser(async () => stream);
    const { instance } = broker();
    await instance.start("microphone");
    const context = FakeContext.last!;
    const before = context.resumes;
    doc.visibilityState = "hidden";
    context.set("suspended");
    expect(context.resumes).toBe(before);
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(context.resumes).toBe(before + 1);
  });

  it("stops watching once the tool stops listening", async () => {
    const stream = new FakeStream();
    stubBrowser(async () => stream);
    const { instance } = broker();
    await instance.start("microphone");
    const context = FakeContext.last!;
    instance.stop("microphone");
    const before = context.resumes;
    context.state = "suspended";
    doc.dispatchEvent(new Event("visibilitychange"));
    stream.track.dispatchEvent(new Event("unmute"));
    expect(context.resumes).toBe(before);
  });
});

describe("keepRunning", () => {
  const setup = (state: string) => {
    const context = Object.assign(new EventTarget(), {
      state,
      resume: vi.fn(async () => {}),
    });
    const track = new EventTarget();
    const page = Object.assign(new EventTarget(), {
      visibilityState: "visible" as DocumentVisibilityState,
    });
    const release = keepRunning(
      context as unknown as Parameters<typeof keepRunning>[0],
      track,
      page,
    );
    return { context, track, page, release };
  };

  it("resumes when the track is unmuted after an interruption", () => {
    const { context, track } = setup("suspended");
    track.dispatchEvent(new Event("unmute"));
    expect(context.resume).toHaveBeenCalledTimes(1);
  });

  it("leaves a running or closed context alone", () => {
    for (const state of ["running", "closed"]) {
      const { context, track, page } = setup(state);
      track.dispatchEvent(new Event("unmute"));
      page.dispatchEvent(new Event("visibilitychange"));
      context.dispatchEvent(new Event("statechange"));
      expect(context.resume, state).not.toHaveBeenCalled();
    }
  });

  it("never throws when resume is refused", async () => {
    const { context, track } = setup("interrupted");
    context.resume.mockRejectedValueOnce(new Error("not now"));
    expect(() => track.dispatchEvent(new Event("unmute"))).not.toThrow();
  });

  it("removes every listener on release", () => {
    const { context, track, page, release } = setup("suspended");
    release();
    track.dispatchEvent(new Event("unmute"));
    page.dispatchEvent(new Event("visibilitychange"));
    context.dispatchEvent(new Event("statechange"));
    expect(context.resume).not.toHaveBeenCalled();
  });
});

describe("the error a tool sees", () => {
  it("points the app's musicians to the phone's Settings", () => {
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => {} } });
    expect(explain(domError("NotAllowedError"), true).message).toContain(
      APP_MIC_SETTING,
    );
    expect(explain(domError("NotAllowedError"), false).message).toMatch(
      /site settings/,
    );
  });

  it("marks a refused microphone, which the app already explains, so the tool can say less (T-16)", () => {
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => {} } });
    expect(explain(domError("NotAllowedError"), false).code).toBe(
      "mic-blocked",
    );
    expect(explain(domError("NotFoundError"), false).code).toBeUndefined();
  });

  it("says the device can't record when there's no getUserMedia at all", () => {
    vi.stubGlobal("navigator", {});
    expect(explain(new Error("x"), true).message).toMatch(
      /This version of iOS can't give Practice Lab the microphone/,
    );
    expect(explain(new Error("x"), false).message).toMatch(/Safari/);
  });

  it("keeps an unknown error's words, and says what to do", () => {
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => {} } });
    const text = explain(new Error("Something odd"), true).message;
    expect(text).toContain("(Something odd)");
    expect(text).toMatch(/try again/);
  });

  it("explains the playback-only refusal the Looper hit on 1.0 (3)", () => {
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => {} } });
    const refusal = Object.assign(
      new Error("AudioSession category is not compatible with audio capture."),
      { name: "InvalidStateError" },
    );
    expect(explain(refusal, true).message).toMatch(/playback only/);
  });
});

describe("a MIDI keyboard", () => {
  it("unplugged with keys held (or under the pedal), ends its notes and no other keyboard's", async () => {
    const port = (id: string) => ({
      id,
      type: "input",
      name: id,
      state: "connected",
      onmidimessage: null as null | ((event: unknown) => void),
    });
    const keys = port("Keys");
    const pads = port("Pads");
    const access = {
      inputs: new Map([keys, pads].map((input) => [input.id, input])),
      onstatechange: null as null | ((event: unknown) => void),
    };
    vi.stubGlobal("navigator", { requestMIDIAccess: async () => access });
    const { instance, sent } = broker();
    await instance.start("midi");
    const play = (input: typeof keys, ...data: number[]) =>
      input.onmidimessage!({ data: new Uint8Array(data), timeStamp: 1 });
    const change = (input: typeof keys, state: string) => {
      input.state = state;
      access.onstatechange!({ port: input });
    };
    play(keys, 0x90, 60, 100);
    // The browser says "connected" again once it has opened the port: nothing is forgotten.
    change(keys, "connected");
    play(keys, 0xb2, 64, 127);
    play(keys, 0x92, 64, 100);
    play(keys, 0x82, 64, 0);
    play(pads, 0x90, 36, 100);
    sent.length = 0;
    change(keys, "disconnected");
    expect(sent.slice(0, -1)).toMatchObject([
      { kind: "midi", type: "note-off", midi: 60, channel: 1, input: "Keys" },
      { kind: "midi", type: "note-off", midi: 64, channel: 3, input: "Keys" },
    ]);
    expect(sent.at(-1)).toMatchObject({
      kind: "midi-inputs",
      inputs: ["Pads"],
    });
    // Plugged in again, it plays, with the pedal up.
    change(keys, "connected");
    sent.length = 0;
    play(keys, 0x92, 64, 100);
    play(keys, 0x82, 64, 0);
    expect(sent).toMatchObject([{ type: "note-on" }, { type: "note-off" }]);
  });
});
