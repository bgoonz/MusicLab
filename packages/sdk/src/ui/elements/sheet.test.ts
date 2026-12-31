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
  run: 0,
  async load() {
    engine.stop();
    engine.info = { bars: 4, parts: ["Piano"], staves: [], bpm: 100 };
    return engine.info;
  },
  async play() {
    engine.stop();
    const mine = engine.run;
    await new Promise<void>((done) => (engine.loaded = done));
    if (mine === engine.run) engine.playing = true;
  },
  stop() {
    engine.run++;
    const was = engine.playing;
    engine.playing = false;
    if (was) engine.onStop();
  },
};
vi.mock("../../score/sheet", () => ({
  createSheet: (_view: unknown, options: { onStop: () => void }) => {
    engine.onStop = options.onStop;
    return engine;
  },
  sheetText: async () => "",
}));

type Sheet = FakeEl & {
  playing: boolean;
  connectedCallback(): void;
  load(xml: string): Promise<unknown>;
  play(): Promise<void>;
  stop(): void;
};
let make: () => Promise<Sheet>;
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeEl);
  vi.stubGlobal("File", class {});
  vi.stubGlobal("document", { createElement: () => new FakeEl() });
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
  const { sheet } = await import("./sheet");
  const Element = sheet({
    clock: {},
    sound: { unlock: async () => {}, instruments: [] },
    midi: { onNote: () => () => {} },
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
  engine.playing = false;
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
