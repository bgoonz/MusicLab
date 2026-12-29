import { beforeAll, describe, expect, it, vi } from "vitest";

// Minimal fake DOM, enough for <lab-keyboard>'s pointer presses.
class FakeEl extends EventTarget {
  attrs = new Map<string, string>();
  classList = { add() {}, remove() {} };
  dataset: Record<string, string> = {};
  style = {};
  children: FakeEl[] = [];
  clientWidth = 0;
  tabIndex = 0;
  setAttribute(k: string, v: string) {
    this.attrs.set(k, v);
  }
  getAttribute(k: string) {
    return this.attrs.get(k) ?? null;
  }
  hasAttribute(k: string) {
    return this.attrs.has(k);
  }
  removeAttribute(k: string) {
    this.attrs.delete(k);
  }
  querySelector(): FakeEl {
    return new FakeEl();
  }
  querySelectorAll(): FakeEl[] {
    return [];
  }
  closest() {
    return this;
  }
  contains() {
    return true;
  }
}
class FakeHost extends FakeEl {
  html = "";
  set innerHTML(html: string) {
    this.html = html;
  }
}

const win = new EventTarget();
let Keyboard: new () => FakeHost & { held: number[] };
/** What the keyboard asked lab.sound to play: [pitch, duration, time]. */
const played: unknown[][] = [];
const sound = {
  pressTime: () => 12.345,
  note: (...args: unknown[]) => void played.push(args.slice(0, 3)),
};
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeHost);
  vi.stubGlobal("window", win);
  const { keyboard } = await import("./keyboard");
  Keyboard = keyboard({ sound: sound as never, midi: {} as never }) as never;
});

/** A pointer event on a piano key. */
function pointer(type: string, pointerId: number, midi?: number) {
  const event = Object.assign(new Event(type), { pointerId });
  if (midi !== undefined) {
    const key = new FakeEl();
    key.dataset.midi = String(midi);
    Object.defineProperty(event, "target", { value: key });
  }
  return event;
}

describe("<lab-keyboard> fingers (bug hunt 15 December)", () => {
  it("lifting one finger releases only its own key, and a cancelled touch releases too", () => {
    const el = new Keyboard();
    (el as unknown as { build(): void }).build();
    el.dispatchEvent(pointer("pointerdown", 1, 60));
    el.dispatchEvent(pointer("pointerdown", 2, 64));
    expect(el.held).toEqual([60, 64]);
    win.dispatchEvent(pointer("pointerup", 2));
    expect(el.held).toEqual([60]);
    win.dispatchEvent(pointer("pointercancel", 1));
    expect(el.held).toEqual([]);
  });

  it("a pressed key sounds at the press, not Tone's look-ahead later", () => {
    played.length = 0;
    const el = new Keyboard();
    el.setAttribute("sound", "");
    (el as unknown as { build(): void }).build();
    el.dispatchEvent(pointer("pointerdown", 3, 62));
    win.dispatchEvent(pointer("pointerup", 3));
    expect(played).toEqual([[62, "4n", 12.345]]);
  });
});

describe("<lab-keyboard> range", () => {
  it("starting on a black key keeps that key", () => {
    const el = new Keyboard();
    el.setAttribute("from", "F#3");
    el.setAttribute("to", "B3");
    (el as unknown as { build(): void }).build();
    const drawn = [...el.html.matchAll(/data-midi="(\d+)"/g)].map((m) =>
      Number(m[1]),
    );
    expect(drawn.sort((a, b) => a - b)).toEqual([53, 54, 55, 56, 57, 58, 59]);
  });
});
