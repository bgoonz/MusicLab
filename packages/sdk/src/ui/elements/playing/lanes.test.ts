import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Minimal fake DOM, enough for <lab-lanes>' clock and keys (as tempo.test.ts does for <lab-tempo>).
class FakeHost extends EventTarget {
  attrs = new Map<string, string>();
  isConnected = true;
  innerHTML = "";
  /** What was looked up for the focus, last. */
  focused = "";
  getAttribute(k: string) {
    return this.attrs.get(k) ?? null;
  }
  hasAttribute(k: string) {
    return this.attrs.has(k);
  }
  querySelector(selector: string) {
    return selector.startsWith(".lab-lane-item")
      ? { focus: () => (this.focused = selector) }
      : null;
  }
}

let now = 0;
const listeners = new Map<string, Set<() => void>>();
type Beat = {
  time: number;
  countingIn?: boolean;
  pass?: number;
  passStart?: boolean;
};
let beat: (info: Beat) => void;
/** The first beat of a run, heard now. */
const first = () => beat({ time: now, pass: 0, passStart: true });
const clock = {
  onBeat: (listener: typeof beat) => (beat = listener),
  inputTime: () => now,
  on(event: string, listener: () => void) {
    const set = listeners.get(event) ?? new Set();
    set.add(listener);
    listeners.set(event, set);
    return () => set.delete(listener);
  },
};
const say = (event: string) => listeners.get(event)?.forEach((f) => f());

const media = {
  get: () => undefined,
  on: () => () => {},
  seek: vi.fn(async () => {}),
};

type Lanes = FakeHost & {
  seek(seconds: number): void;
  time: number;
  lanes: { name: string; items: { text: string }[] }[];
  show(lanes: unknown): void;
  connectedCallback(): void;
  disconnectedCallback(): void;
};
let LabLanes: new () => Lanes;
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeHost);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.doMock("../../announce", () => ({ announce: () => {} }));
  const { lanes } = await import("./lanes");
  LabLanes = lanes({ clock, media, video: {} } as never) as never;
});

const make = (attributes: Record<string, string>) => {
  const el = new LabLanes();
  for (const [k, v] of Object.entries(attributes)) el.attrs.set(k, v);
  el.connectedCallback();
  return el;
};

describe('<lab-lanes source="clock">', () => {
  beforeEach(() => {
    now = 0;
    say("stop");
  });
  it("added while the clock runs, is where the clock is", () => {
    now = 10;
    say("start");
    first();
    now = 14;
    const el = make({ source: "clock" });
    expect(el.time).toBe(4);
    now = 15;
    expect(el.time).toBe(5);
    say("stop");
    now = 20;
    expect(el.time).toBe(5);
    expect(make({ source: "clock" }).time).toBe(0);
  });
  it("starts from 0 with the clock when it was there before", () => {
    const el = make({ source: "clock" });
    expect(el.time).toBe(0);
    now = 3;
    say("start");
    first();
    now = 5;
    expect(el.time).toBe(2);
  });
  it("waits at 0 for a count-in, goes on after a pause, and goes back with a jump", () => {
    const el = make({ source: "clock" });
    say("start");
    for (now = 0; now < 4; now++) beat({ time: now, countingIn: true });
    expect(el.time).toBe(0);
    first(); // at 4
    now = 9;
    expect(el.time).toBe(5);
    expect(make({ source: "clock" }).time).toBe(5);
    say("stop"); // paused
    now = 20;
    say("start");
    beat({ time: 20.5, pass: 0, passStart: false });
    now = 21;
    expect(el.time).toBe(6);
    // setRange(range, { countIn: 0 }): no stop or start event.
    first();
    now = 23;
    expect(el.time).toBe(2);
    // A new pass of the range goes on counting.
    beat({ time: 23, pass: 1, passStart: true });
    now = 24;
    expect(el.time).toBe(3);
  });
});

describe("<lab-lanes editable>: Delete", () => {
  const press = (el: Lanes, key: string, index: number) => {
    const button = { dataset: { lane: "0", index: String(index) } };
    const event = Object.assign(new Event("keydown"), { key });
    Object.defineProperty(event, "target", {
      value: { closest: () => button },
    });
    el.dispatchEvent(event);
  };
  it("gives the focus to the item that takes its place, or the last one", () => {
    const el = make({ editable: "" });
    el.show([
      {
        name: "Chords",
        items: ["C", "F", "G"].map((text, time) => ({ time, text })),
      },
    ]);
    press(el, "Delete", 1);
    expect(el.lanes[0]!.items.map((item) => item.text)).toEqual(["C", "G"]);
    expect(el.focused).toContain('[data-lane="0"][data-index="1"]');
    press(el, "Backspace", 1);
    expect(el.lanes[0]!.items.map((item) => item.text)).toEqual(["C"]);
    expect(el.focused).toContain('[data-lane="0"][data-index="0"]');
  });
});

it("moves the player to what was tapped, unless the tool keeps it where it is", () => {
  const el = make({});
  el.attrs.set("source", "media");
  el.seek(12);
  expect(media.seek).toHaveBeenLastCalledWith(12);
  media.seek.mockClear();
  let asked = 0;
  el.addEventListener("seek", (event) => {
    asked = (event as CustomEvent<{ time: number }>).detail.time;
    event.preventDefault();
  });
  el.seek(30);
  expect(asked).toBe(30);
  expect(media.seek).not.toHaveBeenCalled();
});
