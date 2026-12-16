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
  set innerHTML(_: string) {}
}

const win = new EventTarget();
let Keyboard: new () => FakeHost & { held: number[] };
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeHost);
  vi.stubGlobal("window", win);
  const { keyboard } = await import("./keyboard");
  Keyboard = keyboard({ sound: {} as never, midi: {} as never }) as never;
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
});
