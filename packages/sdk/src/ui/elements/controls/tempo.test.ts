import { beforeAll, describe, expect, it, vi } from "vitest";

// Minimal fake DOM, enough for <lab-tempo>.
const doc = { activeElement: null as unknown };
class FakeEl extends EventTarget {
  attrs = new Map<string, string>();
  style = { setProperty: () => {} };
  className: string;
  constructor(className = "") {
    super();
    this.className = className;
  }
  setAttribute(k: string, v: string) {
    this.attrs.set(k, v);
  }
  getAttribute(k: string) {
    return this.attrs.get(k) ?? null;
  }
  hasAttribute(k: string) {
    return this.attrs.has(k);
  }
  select() {}
  focus() {
    if (doc.activeElement !== this) {
      (doc.activeElement as FakeEl | null)?.blur();
      doc.activeElement = this;
      this.dispatchEvent(new Event("focus"));
    }
  }
  blur() {
    if (doc.activeElement === this) {
      doc.activeElement = null;
      this.dispatchEvent(new Event("blur"));
    }
  }
}
class FakeInput extends FakeEl {
  value = "";
  min = "";
  max = "";
}
class FakeHost extends FakeEl {
  kids: Record<string, FakeInput> = {};
  set innerHTML(_: string) {
    this.kids = {
      slower: new FakeInput("step"),
      faster: new FakeInput("step"),
      number: new FakeInput("number"),
      range: new FakeInput("range"),
      tap: new FakeInput("tap"),
    };
  }
  querySelector(sel: string) {
    if (sel.includes("range")) return this.kids.range;
    if (sel.includes("number")) return this.kids.number;
    if (sel.includes("tap")) return this.kids.tap;
    return null;
  }
  querySelectorAll() {
    return [this.kids.slower, this.kids.faster];
  }
}

/** A click: from the keyboard (Enter, Space) detail is 0; after a pointer press it counts the clicks. */
const click = (detail: number) => Object.assign(new Event("click"), { detail });
const pointer = (type: string, extra: Record<string, unknown> = {}) =>
  Object.assign(new Event(type), {
    button: 0,
    pointerId: 1,
    pointerType: "mouse",
    ...extra,
  });

const clock = { bpm: 100, running: false, on: () => () => {} };
let Tempo: new () => FakeHost & {
  value: number;
  connectedCallback(): void;
  disconnectedCallback(): void;
};
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeHost);
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", globalThis);
  const { tempo } = await import("./tempo");
  Tempo = tempo({ clock: clock as never }) as never;
});

function make() {
  const el = new Tempo();
  el.connectedCallback();
  return el;
}

it("<lab-tempo> keeps its fields' own change events to itself", () => {
  const el = make();
  for (const field of [el.kids.number!, el.kids.range!]) {
    const stop = vi.spyOn(Event.prototype, "stopPropagation");
    field.dispatchEvent(new Event("change", { bubbles: true }));
    expect(stop).toHaveBeenCalledOnce();
    stop.mockRestore();
  }
});

describe("<lab-tempo> presses (bug hunt 5)", () => {
  it("a keyboard press of + steps after a press that was dragged off the button, and a mouse press steps once", () => {
    const el = make();
    const plus = el.kids.faster!;
    plus.dispatchEvent(pointer("pointerdown"));
    plus.dispatchEvent(pointer("pointerleave"));
    // Released outside: no click on the button.
    expect(el.value).toBe(71);
    // Later: Tab to + and press Enter (a click with no pointer events).
    plus.dispatchEvent(click(0));
    expect(el.value).toBe(72);
    // A normal press: pointerdown steps, the click that follows doesn't step again.
    plus.dispatchEvent(pointer("pointerdown"));
    plus.dispatchEvent(pointer("pointerup"));
    plus.dispatchEvent(click(1));
    expect(el.value).toBe(73);
  });

  it("a keyboard press of Tap tempo after a cancelled touch still counts", () => {
    const el = make();
    const tap = el.kids.tap!;
    tap.dispatchEvent(pointer("pointerdown", { pointerType: "touch" }));
    tap.dispatchEvent(pointer("pointercancel", { pointerType: "touch" }));
    const now = vi.spyOn(performance, "now");
    // Three keyboard taps 500 ms apart: 120 BPM.
    for (const t of [10_000, 10_500, 11_000]) {
      now.mockReturnValue(t);
      tap.dispatchEvent(click(0));
    }
    now.mockRestore();
    expect(el.value).toBe(120);
  });

  it("the BPM field shows the new tempo after focusing it and then pressing +", () => {
    const el = make();
    const field = el.kids.number!;
    expect(field.value).toBe("70");
    field.focus(); // tap into the field, don't type
    const plus = el.kids.faster!;
    // pointerdown runs before the browser moves focus (mousedown default action).
    plus.dispatchEvent(pointer("pointerdown"));
    plus.focus(); // focus moves: field blurs; no change event (nothing typed)
    plus.dispatchEvent(pointer("pointerup"));
    plus.dispatchEvent(click(1));
    expect(el.value).toBe(71);
    expect(field.value).toBe("71");
  });
});

describe("<lab-tempo> attributes changed later", () => {
  const change = (el: FakeHost, name: string, value: string) => {
    el.setAttribute(name, value);
    (
      el as unknown as { attributeChangedCallback(name: string): void }
    ).attributeChangedCallback(name);
  };
  it("follows min, max and value, without a change event", () => {
    const el = make();
    const changes = vi.fn();
    el.addEventListener("change", changes);
    change(el, "max", "60");
    expect([el.kids.range!.max, el.kids.number!.max]).toEqual(["60", "60"]);
    expect(el.value).toBe(60);
    change(el, "value", "45");
    expect(el.kids.range!.value).toBe("45");
    expect(changes).not.toHaveBeenCalled();
  });
  it("keeps the clock it is bound to in step", () => {
    clock.bpm = 100;
    const el = new Tempo();
    el.setAttribute("clock", "");
    el.connectedCallback();
    change(el, "value", "120");
    expect(clock.bpm).toBe(120);
    change(el, "max", "90");
    expect([el.value, clock.bpm]).toEqual([90, 90]);
    el.disconnectedCallback();
  });
});
