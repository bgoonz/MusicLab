import { beforeAll, beforeEach, expect, it, vi } from "vitest";

// Just enough of a page for <lab-sheet> without its controls, and a score engine to drive by hand.
class FakeEl extends EventTarget {
  attrs = new Map<string, string>();
  dataset: Record<string, string> = {};
  classList = { add() {}, remove() {} };
  textContent = "";
  hidden = false;
  append() {}
  replaceChildren() {}
  setAttribute(name: string, value: string) {
    this.attrs.set(name, value);
  }
  getAttribute(name: string) {
    return this.attrs.get(name) ?? null;
  }
  hasAttribute(name: string) {
    return this.attrs.has(name);
  }
  toggleAttribute(name: string, on: boolean) {
    if (on) this.attrs.set(name, "");
    else this.attrs.delete(name);
  }
}

const engine = {
  info: null as object | null,
  playing: false,
  waiting: false,
  onStop: () => {},
  /** Lets go of the play() that is loading its sounds. */
  loaded: () => {},
  isMuted: () => false,
  run: 0,
  async load() {
    engine.halt();
    engine.waiting = false;
    engine.info = { bars: 4, parts: ["Piano"], staves: [], bpm: 100 };
    return engine.info;
  },
  asked: {} as object,
  async play(options: object) {
    engine.asked = options;
    engine.halt();
    engine.waiting = false;
    const mine = engine.run;
    await new Promise<void>((done) => (engine.loaded = done));
    if (mine === engine.run) engine.playing = true;
  },
  /** What play() and load() do to the run before: only one that plays is reported. */
  halt() {
    engine.run++;
    const was = engine.playing;
    engine.playing = false;
    if (was) engine.onStop();
  },
  stop() {
    engine.halt();
    if (!engine.waiting) return;
    engine.waiting = false;
    engine.onStop();
  },
  /** The bar a press falls on, and the bars that play. */
  pressed: 0,
  barAt: () => ({ from: engine.pressed, to: engine.pressed }),
  playable: 4,
  seek: vi.fn((bar: number) => bar <= engine.playable),
  markBars: vi.fn(),
  /** Wait mode: two notes to play, 60 then 62. */
  at: 0,
  wait() {
    engine.halt();
    engine.at = 0;
    return (engine.waiting = true);
  },
  played(midi: number) {
    if (midi !== 60 + engine.at * 2) return "wrong";
    if (++engine.at < 2) return "next";
    engine.waiting = false;
    engine.onStop();
    return "end";
  },
};
let press: (event: { type: string; midi: number }) => void;
const note = (midi: number) => press({ type: "note-on", midi });
vi.mock("../../../score/sheet", () => ({
  createSheet: (_view: unknown, options: { onStop: () => void }) => {
    engine.onStop = options.onStop;
    return engine;
  },
  sheetText: async () => "",
}));

type Sheet = FakeEl & {
  playing: boolean;
  goTo(bar: number): void;
  connectedCallback(): void;
  load(xml: string): Promise<unknown>;
  play(): Promise<void>;
  wait(): Promise<boolean>;
  stop(): void;
};
let make: () => Promise<Sheet>;
const elements: (FakeEl & { className?: string })[] = [];
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeEl);
  vi.stubGlobal("File", class {});
  vi.stubGlobal("document", {
    createElement: () => {
      const made = new FakeEl();
      elements.push(made);
      return made;
    },
  });
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
  const { sheet } = await import("./sheet");
  const Element = sheet({
    clock: {},
    sound: { unlock: async () => {}, instruments: [] },
    midi: {
      onNote: (listener: typeof press) => {
        press = listener;
        return () => {};
      },
      start: async () => {},
      inputs: ["Keyboard"],
    },
    view: { onChange: () => () => {} },
  } as never) as unknown as new () => Sheet;
  make = async () => {
    const element = new Element();
    element.connectedCallback();
    await element.load("<score/>");
    return element;
  };
});
beforeEach(() => {
  engine.playing = engine.waiting = false;
});

/** Until the play() is waiting for its sounds. */
const settle = () => new Promise((done) => setTimeout(done, 0));

it("counts as playing while its sounds load, and a Stop then keeps it from ever starting", async () => {
  const score = await make();
  const stops = vi.fn();
  score.addEventListener("stop", stops);
  const started = score.play();
  expect(score.playing).toBe(true);
  await settle();
  expect(score.playing).toBe(true);

  score.stop();
  expect(score.playing).toBe(false);
  expect(score.hasAttribute("playing")).toBe(false);
  expect(stops).toHaveBeenCalledOnce();
  engine.loaded();
  await started;
  expect(score.playing).toBe(false);
});

it("plays once its sounds are there, and says stop once", async () => {
  const score = await make();
  const stops = vi.fn();
  score.addEventListener("stop", stops);
  const started = score.play();
  await settle();
  engine.loaded();
  await started;
  expect(score.playing).toBe(true);
  expect(stops).not.toHaveBeenCalled();
  score.stop();
  expect(score.playing).toBe(false);
  expect(stops).toHaveBeenCalledOnce();
});

it("a newer Play takes over from one still loading", async () => {
  const score = await make();
  const first = score.play();
  await settle();
  const letFirstGo = engine.loaded;
  const second = score.play();
  await settle();
  letFirstGo();
  await first;
  expect(score.playing).toBe(true);
  engine.loaded();
  await second;
  expect(score.playing).toBe(true);
});

it("another score opened while the sounds load is not played", async () => {
  const score = await make();
  const started = score.play();
  await settle();
  await score.load("<other/>");
  engine.loaded();
  await started;
  expect(score.playing).toBe(false);
});

it("is ready to press again when the sounds fail", async () => {
  const score = await make();
  const play = vi
    .spyOn(engine, "play")
    .mockRejectedValueOnce(new Error("no sound"));
  await expect(score.play()).rejects.toThrow("no sound");
  expect(score.playing).toBe(false);
  play.mockRestore();
});

/** A press on the music of the last score made, on this bar. */
function pressBar(bar: number) {
  engine.pressed = bar;
  elements
    .filter((one) => one.className === "lab-sheet-view")
    .at(-1)!
    .dispatchEvent(new Event("click"));
}

it("a press on the music while it is stopped: the next Play starts from that bar", async () => {
  const score = await make();
  pressBar(3);
  expect(engine.markBars).toHaveBeenLastCalledWith({ from: 3, to: 3 });
  const started = score.play();
  await settle();
  expect(engine.asked).toEqual({ from: 3 });
  expect(engine.markBars).toHaveBeenLastCalledWith(null);
  engine.loaded();
  await started;
  score.stop();
});

it("a press on the music while it plays: on from that bar at once, or started again outside the bars that play", async () => {
  const score = await make();
  const started = score.play();
  await settle();
  engine.loaded();
  await started;
  pressBar(2);
  expect(engine.seek).toHaveBeenLastCalledWith(2);
  engine.playable = 1;
  pressBar(3);
  await settle();
  expect(engine.asked).toEqual({ from: 3, countIn: 0 });
  engine.playable = 4;
  engine.loaded();
  await settle();
  score.stop();
});

it("leaves a pressed bar to the tool that asks for it, by tap or by preventing it", async () => {
  engine.seek.mockClear();
  engine.markBars.mockClear();
  const score = await make();
  const bars: unknown[] = [];
  score.addEventListener("bar", (event) => {
    bars.push((event as CustomEvent).detail);
    if (bars.length === 2) event.preventDefault();
  });
  score.setAttribute("tap", "bars");
  pressBar(3);
  score.attrs.delete("tap");
  pressBar(4);
  expect(bars).toEqual([
    { bar: 3, to: 3 },
    { bar: 4, to: 4 },
  ]);
  expect(engine.markBars).not.toHaveBeenCalled();
});

/** The details of the stop events so far. */
function stopsOf(score: Sheet) {
  const details: unknown[] = [];
  score.addEventListener("stop", (event) =>
    details.push((event as CustomEvent).detail),
  );
  return details;
}

it("counts the last note of a wait run too", async () => {
  const score = await make();
  const stops = stopsOf(score);
  await score.wait();
  for (const midi of [60, 61, 62]) note(midi);
  expect(stops).toEqual([{ right: 2, wrong: 1 }]);
});

it("another score opened ends the run that waits", async () => {
  const score = await make();
  const stops = stopsOf(score);
  await score.wait();
  note(60);
  await score.load("<other/>");
  expect(stops).toEqual([{ right: 1, wrong: 0 }]);
  expect(score.playing).toBe(false);
  expect(score.hasAttribute("playing")).toBe(false);
  expect(score.hasAttribute("waiting")).toBe(false);
});

it("Play, or waiting afresh, ends the run that waits with its own count", async () => {
  const score = await make();
  const stops = stopsOf(score);
  await score.wait();
  note(60);
  await score.wait();
  expect(stops).toEqual([{ right: 1, wrong: 0 }]);
  expect(score.hasAttribute("waiting")).toBe(true);
  const started = score.play();
  await settle();
  engine.loaded();
  await started;
  expect(stops).toEqual([
    { right: 1, wrong: 0 },
    { right: 0, wrong: 0 },
  ]);
  expect(score.hasAttribute("waiting")).toBe(false);
  score.stop();
  expect(stops.at(-1)).toEqual({});
});
