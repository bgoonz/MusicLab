// The controller without a browser: a fake iframe and window, messages delivered by hand.
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FILE_PICK_MAX_BYTES,
  OpenFileEventSchema,
  type OpenFileEvent,
  type Tool,
} from "@practice-lab/protocol";
import {
  SAVE_FAILED_TEXT,
  resetKeepData,
  storageNotice,
} from "../services/account/keep-data";
import {
  ProgressStoreError,
  STORE_FULL_TEXT,
} from "../services/tools/progress";
import {
  READY_AFTER_LOAD_MS,
  START_ERROR_WINDOW_MS,
  SandboxController,
  didNotStartReason,
  type SandboxEvent,
} from "./controller";

it("still passes on lab.result after the tool's output passed the display limit", () => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const listeners: Record<string, (event: unknown) => void> = {};
  const contentWindow = { postMessage: () => {} };
  const iframe = {
    setAttribute: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dataset: {} as Record<string, string>,
    contentWindow,
  };
  vi.stubGlobal("document", { createElement: () => iframe });
  vi.stubGlobal("window", {
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      listeners[type] = fn;
    },
    removeEventListener: () => {},
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
  });
  const events: SandboxEvent[] = [];
  new SandboxController({
    container: { appendChild: () => {} } as unknown as HTMLElement,
    sandboxOrigin: "https://sandbox.example",
    tool: {
      manifest: { id: "t", title: "T", permissions: [] },
      html: "",
    } as unknown as Tool,
    onEvent: (event: SandboxEvent) => events.push(event),
  } as unknown as ConstructorParameters<typeof SandboxController>[0]);
  const send = (data: unknown) =>
    listeners.message!({ source: contentWindow, origin: "null", data });
  // A long session that logs a lot (in bursts under the per-second budget).
  for (let i = 0; i < 1_200; i++) {
    if (i % 200 === 0) now += 2_000;
    send({ type: "console", level: "log", message: `note ${i}` });
  }
  send({ type: "result", result: { summary: "12 of 12 correct" } });
  expect(events.filter((e) => e.kind === "console").length).toBeLessThan(1_000);
  expect(events.at(-1)).toEqual({
    kind: "result",
    result: { summary: "12 of 12 correct" },
  });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A controller on a fake frame and window; `send` delivers a message from the tool. */
function fakeController(
  now: () => number,
  extra: Record<string, unknown> = {},
) {
  vi.spyOn(performance, "now").mockImplementation(now);
  const listeners: Record<string, (event: unknown) => void> = {};
  const posted: unknown[] = [];
  const contentWindow = {
    postMessage: (message: unknown) => posted.push(message),
  };
  const iframe = {
    setAttribute: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    remove: () => {},
    dataset: {} as Record<string, string>,
    contentWindow,
  };
  vi.stubGlobal("document", { createElement: () => iframe });
  vi.stubGlobal("window", {
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      listeners[type] = fn;
    },
    removeEventListener: () => {},
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
  const events: SandboxEvent[] = [];
  const controller = new SandboxController({
    container: { appendChild: () => {} } as unknown as HTMLElement,
    sandboxOrigin: "https://sandbox.example",
    tool: {
      manifest: { id: "t", title: "T", permissions: [] },
      html: "",
    } as unknown as Tool,
    onEvent: (event: SandboxEvent) => events.push(event),
    ...extra,
  } as unknown as ConstructorParameters<typeof SandboxController>[0]);
  const send = (data: unknown) =>
    listeners.message!({ source: contentWindow, origin: "null", data });
  return { events, send, posted, controller, iframe };
}

const cleanUp = () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
};

describe("a tool that throws while starting (E-11)", () => {
  afterEach(cleanUp);

  it("says so once when it throws before it has loaded", () => {
    const { events, send } = fakeController(() => 0);
    send({ type: "error", source: "runtime", message: "x is not defined" });
    send({ type: "error", source: "runtime", message: "y is not defined" });
    send({ type: "loaded" });
    expect(events.filter((e) => e.kind === "start-error")).toEqual([
      { kind: "start-error", message: "x is not defined" },
    ]);
    // The errors themselves still come, for the builder and page help.
    expect(events.filter((e) => e.kind === "error")).toHaveLength(2);
  });

  it("counts a throw in its first seconds, not one later or a rejected promise", () => {
    let now = 0;
    const early = fakeController(() => now);
    early.send({ type: "loaded" });
    now = START_ERROR_WINDOW_MS - 1;
    early.send({ type: "error", source: "promise", message: "fetch failed" });
    expect(early.events.some((e) => e.kind === "start-error")).toBe(false);
    early.send({ type: "error", source: "runtime", message: "boom" });
    expect(early.events.some((e) => e.kind === "start-error")).toBe(true);
    cleanUp();

    now = 0;
    const late = fakeController(() => now);
    late.send({ type: "loaded" });
    now = START_ERROR_WINDOW_MS + 1;
    late.send({ type: "error", source: "runtime", message: "boom" });
    expect(late.events.some((e) => e.kind === "start-error")).toBe(false);
  });
});

describe("plain words when the tool can't start (E-10)", () => {
  it("never names a server or a command outside development", () => {
    const text = didNotStartReason("https://sandbox.example", false);
    expect(text).toBe(
      "Check your internet connection, then press Restart tool.",
    );
    expect(text).not.toMatch(/npm|sandbox|running/);
    expect(didNotStartReason("http://localhost:5174", true)).toMatch(
      /npm run dev/,
    );
  });
});

describe("samples that didn't load (E-12)", () => {
  afterEach(cleanUp);

  it("passes the notice on once per run", () => {
    const { events, send } = fakeController(() => 0);
    send({ type: "samples-failed" });
    send({ type: "samples-failed" });
    expect(events.filter((e) => e.kind === "samples-failed")).toHaveLength(1);
  });
});

describe("saving (pass 3, C1)", () => {
  afterEach(() => {
    cleanUp();
    resetKeepData();
  });

  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("says once, in plain words, that a full store turned a save away (D-6)", async () => {
    const progress = {
      save: async () => {
        throw new ProgressStoreError(new Error("QuotaExceededError"));
      },
    };
    const { send, posted } = fakeController(() => 0, { progress });
    send({ type: "ready", sdkVersion: "1" });
    send({ type: "request", id: 1, method: "storage.save", params: { a: 1 } });
    send({ type: "request", id: 2, method: "storage.save", params: { a: 2 } });
    await settle();
    expect(posted).toContainEqual(
      expect.objectContaining({
        type: "response",
        id: 1,
        ok: false,
        error: STORE_FULL_TEXT,
      }),
    );
    expect(storageNotice()).toEqual({
      kind: "save-failed",
      text: SAVE_FAILED_TEXT,
    });
  });

  it("keeps the save a closing tool sends as its page is hidden (T-4)", async () => {
    const saved: unknown[] = [];
    const progress = {
      save: async (_id: string, data: unknown) => {
        saved.push(data);
      },
    };
    const { send, controller } = fakeController(() => 0, { progress });
    send({ type: "ready", sdkVersion: "1" });
    controller.dispose();
    send({
      type: "request",
      id: 9,
      method: "storage.save",
      params: { bpm: 132 },
    });
    await settle();
    expect(saved).toEqual([{ bpm: 132 }]);
  });

  it("drops that save on a reset, which has just forgotten it, also when closed once more", async () => {
    const saved: unknown[] = [];
    const progress = {
      save: async (_id: string, data: unknown) => {
        saved.push(data);
      },
    };
    const { send, controller } = fakeController(() => 0, { progress });
    // The page hears nothing from a controller that stopped listening.
    const heard = vi.spyOn(window, "addEventListener");
    send({ type: "ready", sdkVersion: "1" });
    heard.mockClear();
    controller.dispose({ lastSave: false });
    controller.dispose();
    expect(heard).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
  });

  it("keeps that save when the page took the frame out before closing the tool", async () => {
    const saved: unknown[] = [];
    const progress = {
      save: async (_id: string, data: unknown) => {
        saved.push(data);
      },
    };
    const { send, iframe } = fakeController(() => 0, { progress });
    send({ type: "ready", sdkVersion: "1" });
    // A route change removes the frame first: it has no window any more, but its message comes.
    (iframe as { contentWindow: unknown }).contentWindow = null;
    send({
      type: "request",
      id: 3,
      method: "storage.save",
      params: { a4: 446 },
    });
    send({ type: "request", id: 4, method: "storage.load" });
    await settle();
    expect(saved).toEqual([{ a4: 446 }]);
  });
});

describe("a sandbox page that loaded but never said ready (mixed sandbox rollout, 16 Dec)", () => {
  afterEach(cleanUp);

  /** A controller whose frame's load event and timers are run by hand. */
  function startingController(extra: Record<string, unknown> = {}) {
    const clock = { now: 0 };
    vi.spyOn(performance, "now").mockImplementation(() => clock.now);
    const page = {
      createElement: () => iframe,
      visibilityState: "visible",
    };
    const messages: Record<string, (event: unknown) => void> = {};
    let onLoad: () => void = () => {};
    const timers = new Map<number, { fn: () => void; ms: number }>();
    let nextTimer = 1;
    const srcs: string[] = [];
    const contentWindow = { postMessage: () => {} };
    const iframe = {
      setAttribute: () => {},
      addEventListener: (type: string, fn: () => void) => {
        if (type === "load") onLoad = fn;
      },
      removeEventListener: () => {},
      remove: () => {},
      dataset: {} as Record<string, string>,
      contentWindow,
      set src(value: string) {
        srcs.push(value);
      },
    };
    vi.stubGlobal("document", page);
    vi.stubGlobal("window", {
      addEventListener: (type: string, fn: (event: unknown) => void) => {
        messages[type] = fn;
      },
      removeEventListener: () => {},
      setTimeout: (fn: () => void, ms: number) => {
        timers.set(nextTimer, { fn, ms });
        return nextTimer++;
      },
      clearTimeout: (id: number) => timers.delete(id),
      setInterval: () => 0,
      clearInterval: () => {},
    });
    const events: SandboxEvent[] = [];
    new SandboxController({
      container: { appendChild: () => {} } as unknown as HTMLElement,
      sandboxOrigin: "https://sandbox.example",
      tool: {
        manifest: { id: "t", title: "T", permissions: [] },
        html: "",
      } as unknown as Tool,
      onEvent: (event: SandboxEvent) => events.push(event),
      ...extra,
    } as unknown as ConstructorParameters<typeof SandboxController>[0]);
    /** Runs every pending timer of exactly this length. */
    const elapse = (ms: number) => {
      for (const [id, timer] of [...timers])
        if (timer.ms === ms) {
          timers.delete(id);
          timer.fn();
        }
    };
    const statuses = () =>
      events.flatMap((e) => (e.kind === "status" ? [e.status] : []));
    const send = (data: unknown) =>
      messages.message!({ source: contentWindow, origin: "null", data });
    /** The app goes out of sight, or comes back. */
    const show = (visible: boolean) => {
      page.visibilityState = visible ? "visible" : "hidden";
      messages.visibilitychange!({});
    };
    return {
      onLoad: () => onLoad(),
      elapse,
      srcs,
      statuses,
      send,
      clock,
      show,
    };
  }

  it("loads the page once more, with a full start limit, before saying the tool couldn't start", () => {
    const frame = startingController();
    expect(frame.srcs).toHaveLength(1);
    frame.onLoad();
    frame.elapse(READY_AFTER_LOAD_MS);
    expect(frame.srcs).toEqual([frame.srcs[0], frame.srcs[0]]);
    expect(frame.statuses()).not.toContain("unavailable");
    // The second load isn't taken for the tool navigating away, and isn't retried again.
    frame.onLoad();
    frame.elapse(READY_AFTER_LOAD_MS);
    expect(frame.srcs).toHaveLength(2);
    expect(frame.statuses()).toEqual([]);
    frame.elapse(15_000);
    expect(frame.statuses()).toEqual(["unavailable"]);
  });

  it("doesn't count the time the app was away while the tool starts", () => {
    const frame = startingController();
    frame.show(false);
    frame.elapse(15_000);
    expect(frame.statuses()).toEqual([]);
    frame.show(true);
    // Suspended without a word: its timer runs long after it was due.
    frame.clock.now = 60_000;
    frame.elapse(15_000);
    expect(frame.statuses()).toEqual([]);
    frame.clock.now = 75_000;
    frame.elapse(15_000);
    expect(frame.statuses()).toEqual(["unavailable"]);
  });

  it("asks for parts of the SDK only for a template's own file, and for all of it the second time", () => {
    const own = startingController();
    expect(own.srcs[0]).not.toContain("#");
    const template = startingController({
      template: "<script>lab.pdf()</script>",
    });
    expect(template.srcs[0]).toMatch(/#parts=pdf$/);
    template.onLoad();
    template.elapse(READY_AFTER_LOAD_MS);
    // An address that differs only after its # would not load the page again.
    expect(template.srcs[1]).toBe(template.srcs[0]!.replace(/#.*/, ""));
  });

  it("leaves a page that said ready alone, and still stops one that navigates", () => {
    const frame = startingController();
    frame.onLoad();
    frame.send({ type: "ready", sdkVersion: "1" });
    frame.elapse(READY_AFTER_LOAD_MS);
    expect(frame.srcs).toHaveLength(1);
    frame.onLoad();
    expect(frame.statuses()).toEqual(["navigated"]);
  });

  it("doesn't load it again where the app falls back to its own copy instead", () => {
    const frame = startingController({ retryStart: false });
    frame.onLoad();
    frame.elapse(READY_AFTER_LOAD_MS);
    expect(frame.srcs).toHaveLength(1);
    frame.elapse(15_000);
    expect(frame.statuses()).toEqual(["unavailable"]);
  });
});

describe("lab.media.offer after a press (Song Studio 2)", () => {
  afterEach(cleanUp);
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  const media = {
    tool: {
      manifest: { id: "t", title: "T", permissions: ["media"] },
      html: "",
    } as unknown as Tool,
  };

  it("says whether the offer came from a press in the tool, and passes open and stop-recording on", async () => {
    const { send, events, iframe } = fakeController(() => 0, media);
    send({ type: "ready", sdkVersion: "1" });
    const offer = (id: number) =>
      send({
        type: "request",
        id,
        method: "media.player",
        params: { action: "show", offer: { open: "saved" } },
      });
    // As the tool loads: no press, so the panel shows as before.
    offer(1);
    await settle();
    expect(events.filter((e) => e.kind === "media-offer")).toEqual([
      {
        kind: "media-offer",
        offer: { open: "saved" },
        mode: "media",
      },
    ]);
    // A press in the tool: focus in its frame, the page activated.
    (
      globalThis.document as unknown as { activeElement: unknown }
    ).activeElement = iframe;
    offer(2);
    await settle();
    expect(events.filter((e) => e.kind === "media-offer").at(-1)).toEqual({
      kind: "media-offer",
      offer: { open: "saved" },
      mode: "media",
      pressed: true,
    });
    send({
      type: "request",
      id: 3,
      method: "media.control",
      params: { action: "stop-recording" },
    });
    await settle();
    expect(events.at(-1)).toEqual({
      kind: "media-control",
      command: { action: "stop-recording" },
    });
  });
});

describe("the output timing a tool measured", () => {
  afterEach(cleanUp);
  const KEY = "practice-lab:output-offsets";
  const measured = {
    type: "output-offset",
    offsetMs: 180,
    spreadMs: 8,
    taps: 8,
    kind: "wired",
  };
  const setup = () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    });
    const fake = fakeController(() => 0);
    const press = (isActive: boolean) => {
      vi.stubGlobal("navigator", { userActivation: { isActive } });
      (
        globalThis.document as unknown as { activeElement: unknown }
      ).activeElement = fake.iframe;
    };
    return { ...fake, kept, press };
  };

  it("is kept for every tool when the musician just tapped in it", () => {
    const { send, kept, press } = setup();
    press(true);
    send(measured);
    expect(kept.get(KEY)).toContain('"offsetMs":180');
  });

  it("isn't when nobody pressed in the tool, or too few taps came", () => {
    const { send, kept, press } = setup();
    // The app itself was pressed (opening the tool), not the tool.
    vi.stubGlobal("navigator", { userActivation: { isActive: true } });
    send(measured);
    press(false);
    send(measured);
    press(true);
    send({ ...measured, taps: 0 });
    send({ ...measured, taps: 4 });
    expect(kept.get(KEY)).toBeUndefined();
  });
});

describe("a file from My files, for one of our own tools", () => {
  afterEach(cleanUp);
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  const score = new File(["<score-partwise/>"], "Tune.musicxml");
  const running = () => {
    const fake = fakeController(() => 0);
    const timers: (() => void)[] = [];
    window.setTimeout = ((fn: () => void) =>
      timers.push(fn)) as unknown as typeof window.setTimeout;
    fake.send({ type: "ready", sdkVersion: "1" });
    fake.send({ type: "loaded" });
    timers.length = 0;
    const files = () =>
      fake.posted.filter(
        (message) =>
          (message as { event?: { kind: string } }).event?.kind === "open-file",
      ) as { type: "input"; event: OpenFileEvent }[];
    const answer = (params: unknown) =>
      fake.send({ type: "request", id: 1, method: "file.opened", params });
    return { ...fake, timers, files, answer };
  };

  it("is sent once, and is taken when the tool says so", async () => {
    const { controller, files, answer } = running();
    const took = controller.openFile(score, "file");
    await settle();
    expect(files()).toHaveLength(1);
    const { event } = files()[0]!;
    expect(OpenFileEventSchema.safeParse(event).success).toBe(true);
    expect(event).toMatchObject({ input: "file", name: "Tune.musicxml" });
    expect(new TextDecoder().decode(event.bytes)).toBe("<score-partwise/>");
    // An answer for something else counts for nothing.
    answer({ id: event.id + 1, ok: true });
    answer({ id: event.id, ok: true, more: 1 });
    answer({ id: event.id, ok: true });
    expect(await took).toBe(true);
    await settle();
    expect(files()).toHaveLength(1);
  });

  it("isn't taken when the tool refuses it, or never answers (an older sandbox)", async () => {
    const { controller, files, answer, timers } = running();
    const refused = controller.openFile(score, "file");
    await settle();
    answer({ id: files()[0]!.event.id, ok: false });
    expect(await refused).toBe(false);

    timers.length = 0;
    const silent = controller.openFile(score, "file");
    await settle();
    timers.forEach((fire) => fire());
    expect(await silent).toBe(false);
  });

  it("isn't sent when it is too big, or the tool isn't running", async () => {
    const { controller, files } = running();
    const big = new File(["x"], "Big.musicxml");
    Object.defineProperty(big, "size", { value: FILE_PICK_MAX_BYTES + 1 });
    expect(await controller.openFile(big, "file")).toBe(false);
    controller.dispose();
    expect(await controller.openFile(score, "file")).toBe(false);
    expect(files()).toHaveLength(0);
  });
});

describe("switching off when the tool has asked too much this second (tuner, 30 Dec)", () => {
  afterEach(cleanUp);
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  /** A tool that has just used up its ten requests with saves; `ask` sends one more and gives the answer. */
  async function busyTool(extra: Record<string, unknown> = {}) {
    const { send, posted, events } = fakeController(() => 0, {
      tool: {
        manifest: {
          id: "t",
          title: "T",
          permissions: [
            "microphone",
            "midi",
            "record",
            "media",
            "audio",
            "video",
            "youtube",
          ],
        },
      } as unknown as Tool,
      progress: { save: async () => {} },
      ...extra,
    });
    send({ type: "ready", sdkVersion: "1" });
    let id = 0;
    const ask = async (method: string, params: unknown) => {
      send({ type: "request", id: ++id, method, params });
      await settle();
      return posted.find(
        (m) =>
          (m as { type: string }).type === "response" &&
          (m as { id: number }).id === id,
      );
    };
    for (let i = 0; i < 10; i++) await ask("storage.save", { i });
    return { ask, events };
  }
  const refused = {
    ok: false,
    error: "Too many requests. Try again in a moment.",
  };

  it("still turns the microphone and MIDI off", async () => {
    const { ask } = await busyTool();
    for (const source of ["microphone", "midi"])
      expect(await ask("input.stop", { source })).toMatchObject({ ok: true });
  });

  it("still ends a take and the looper's recording", async () => {
    const takes = { handle: vi.fn(async () => null), dispose: () => {} };
    const looper = { handle: vi.fn(async () => null), dispose: () => {} };
    const { ask } = await busyTool({ takes, looper });
    expect(await ask("takes", { action: "stop" })).toMatchObject({ ok: true });
    expect(await ask("looper", { action: "stop" })).toMatchObject({ ok: true });
    expect(await ask("looper", { action: "finish" })).toMatchObject({
      ok: true,
    });
    expect(takes.handle).toHaveBeenCalledTimes(1);
    expect(looper.handle).toHaveBeenCalledTimes(2);
  });

  it("still stops a recording in the player, which Song Studio and Video Loop Practice make", async () => {
    const { ask, events } = await busyTool();
    expect(
      await ask("media.control", { action: "stop-recording" }),
    ).toMatchObject({ ok: true });
    expect(events.at(-1)).toEqual({
      kind: "media-control",
      command: { action: "stop-recording" },
    });
  });

  it("still pauses and hides songs and videos", async () => {
    const { ask, events } = await busyTool();
    for (const method of ["media.control", "audio.control", "video.control"]) {
      expect(await ask(method, { action: "pause" })).toMatchObject({
        ok: true,
      });
      expect(events.at(-1)).toMatchObject({ command: { action: "pause" } });
    }
    for (const method of [
      "media.player",
      "audio.player",
      "video.player",
      "youtube.player",
    ])
      expect(await ask(method, { action: "hide" })).toMatchObject({ ok: true });
  });

  it("goes on refusing to play, open and seek", async () => {
    const { ask } = await busyTool();
    for (const method of ["media.control", "audio.control", "video.control"]) {
      expect(await ask(method, { action: "play" })).toMatchObject(refused);
      expect(await ask(method, { action: "seek", time: 3 })).toMatchObject(
        refused,
      );
    }
    for (const method of ["media.player", "audio.player"])
      expect(await ask(method, { action: "show", offer: {} })).toMatchObject(
        refused,
      );
    // An action that belongs to another request opens nothing.
    expect(await ask("media.player", { action: "pause" })).toMatchObject(
      refused,
    );
    expect(await ask("media.control", { action: "hide" })).toMatchObject(
      refused,
    );
  });

  it("goes on refusing everything else, however many stops came between", async () => {
    const takes = { handle: vi.fn(async () => null), dispose: () => {} };
    const { ask } = await busyTool({ takes });
    await ask("input.stop", { source: "microphone" });
    expect(await ask("input.start", { source: "microphone" })).toMatchObject(
      refused,
    );
    expect(await ask("takes", { action: "list" })).toMatchObject(refused);
    expect(await ask("storage.save", { action: "stop" })).toMatchObject(
      refused,
    );
    expect(takes.handle).not.toHaveBeenCalled();
  });
});

describe("the answer on writing instruments apart, late (a slow connection, 31 Dec)", () => {
  afterEach(cleanUp);
  const partsSent = (posted: unknown[]) =>
    posted.filter(
      (m) => (m as { event?: { kind?: string } }).event?.kind === "media-parts",
    ).length;

  it("tells a tool that started without it, once", () => {
    let offered = true;
    const { controller, send, posted } = fakeController(() => 0, {
      transcribeMedia: async () => ({}),
      partsMedia: () => offered,
    });
    controller.sendMediaParts();
    expect(partsSent(posted)).toBe(0); // not started yet: init will say it
    offered = false;
    send({ type: "ready", sdkVersion: "1" });
    controller.sendMediaParts();
    expect(partsSent(posted)).toBe(0); // not offered, or not to this tool
    offered = true;
    controller.sendMediaParts();
    controller.sendMediaParts();
    expect(partsSent(posted)).toBe(1);
  });

  it("says who writes the notes with it, when it isn't MuScriptor alone", () => {
    let offered = false;
    const { controller, send, posted } = fakeController(() => 0, {
      transcribeMedia: async () => ({}),
      partsMedia: () => offered,
      mediaNotesBy: () => "MuScriptor and Dettato",
      mediaPiano: () => true,
    });
    send({ type: "ready", sdkVersion: "1" });
    offered = true;
    controller.sendMediaParts();
    expect(posted).toContainEqual({
      type: "input",
      event: {
        kind: "media-parts",
        notesBy: "MuScriptor and Dettato",
        piano: true,
      },
    });
  });

  it("says nothing more to a tool whose init said it", () => {
    const { controller, send, posted } = fakeController(() => 0, {
      transcribeMedia: async () => ({}),
      partsMedia: () => true,
      mediaPiano: () => true,
    });
    send({ type: "ready", sdkVersion: "1" });
    controller.sendMediaParts();
    expect(posted).toContainEqual(
      expect.objectContaining({ mediaParts: true, mediaPiano: true }),
    );
    expect(partsSent(posted)).toBe(0);
  });
});

describe("the musician's preferences as a tool starts", () => {
  afterEach(cleanUp);
  const tool = {
    manifest: {
      id: "t",
      title: "T",
      permissions: [],
      settings: [
        {
          key: "bpm",
          label: "Tempo",
          type: "number",
          min: 40,
          max: 200,
          default: 100,
        },
      ],
    },
    html: "",
  } as unknown as Tool;
  const inits = (posted: unknown[]) =>
    posted.filter((m) => (m as { type: string }).type === "init") as {
      defaults?: { bpm: number };
    }[];

  it("waits for settings still on their way, then starts once with them", async () => {
    let bpm = 100;
    let come = () => {};
    const { send, posted } = fakeController(() => 0, {
      tool,
      defaults: () => ({ bpm }),
      startAfter: () => new Promise<void>((resolve) => (come = resolve)),
    });
    send({ type: "ready", sdkVersion: "1" });
    send({ type: "ready", sdkVersion: "1" });
    await Promise.resolve();
    expect(inits(posted)).toEqual([]);
    bpm = 72;
    come();
    await Promise.resolve();
    await Promise.resolve();
    expect(inits(posted).map((m) => m.defaults?.bpm)).toEqual([72]);
  });

  it("starts at once with nothing to wait for, and never after it was closed", async () => {
    const now = fakeController(() => 0, { tool, startAfter: () => null });
    now.send({ type: "ready", sdkVersion: "1" });
    expect(inits(now.posted)).toHaveLength(1);

    let come = () => {};
    const closed = fakeController(() => 0, {
      tool,
      startAfter: () => new Promise<void>((resolve) => (come = resolve)),
    });
    closed.send({ type: "ready", sdkVersion: "1" });
    closed.controller.dispose();
    come();
    await Promise.resolve();
    await Promise.resolve();
    expect(inits(closed.posted)).toEqual([]);
  });
});
