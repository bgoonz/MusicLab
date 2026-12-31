import { beforeAll, describe, expect, it, vi } from "vitest";

// Minimal fake DOM, enough for <lab-staff-input>'s taps in key-signature mode on a five-line treble staff.
const LINES = [100, 110, 120, 130, 140];
class FakeEl extends EventTarget {
  attrs = new Map<string, string>();
  dataset: Record<string, string> = {};
  style = {};
  classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  clientWidth = 0;
  hidden = false;
  textContent = "";
  innerHTML = "";
  focus = vi.fn();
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
  toggleAttribute() {}
  append() {}
  replaceChildren() {}
  remove() {}
  querySelector(_selector: string): unknown {
    return new FakeEl();
  }
  querySelectorAll(): unknown[] {
    return [];
  }
}
class FakeStaff extends FakeEl {
  override querySelectorAll() {
    return LINES.map((top) => ({
      getBoundingClientRect: () => ({ top, height: 0, width: 200 }),
    }));
  }
}
class FakeHost extends FakeEl {
  staff = new FakeStaff();
  override querySelector(selector: string) {
    return selector === ".lab-staff-input-staff" ? this.staff : new FakeEl();
  }
}

let StaffInput: new () => FakeHost & { value: string };
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeHost);
  vi.stubGlobal("document", {
    createElement: () => new FakeEl(),
    body: new FakeEl(),
    getElementById: () => new FakeEl(),
    querySelector: () => new FakeEl(),
  });
  vi.stubGlobal("requestAnimationFrame", () => 0);
  const { staffInput } = await import("./staff-input");
  StaffInput = staffInput({
    notation: { render: () => new Promise(() => {}) } as never,
  }) as never;
});

function setUp() {
  const el = new StaffInput();
  el.setAttribute("key-signature", "");
  (el as unknown as { build(): void }).build();
  const send = (type: string, pointerType: string, y: number) => {
    const event = Object.assign(new Event(type, { cancelable: true }), {
      pointerType,
      pointerId: 1,
      button: 0,
      clientX: 60,
      clientY: y,
      shiftKey: false,
    });
    el.staff.dispatchEvent(event);
    return event.defaultPrevented;
  };
  return { el, send };
}

describe("<lab-staff-input>: writing with a finger", () => {
  it("scrolling the page from the staff writes nothing", () => {
    const { el, send } = setUp();
    expect(send("pointerdown", "touch", 100)).toBe(false);
    send("pointercancel", "touch", 90); // the browser took it for a scroll
    send("pointerdown", "touch", 100);
    send("pointerup", "touch", 40); // a swipe that didn't scroll
    expect(el.value).toBe("");
    expect(el.staff.focus).not.toHaveBeenCalled();
  });

  it("a tap writes when the finger lifts, a mouse as it goes down", () => {
    const { el, send } = setUp();
    send("pointerdown", "touch", 100);
    expect(el.value).toBe("");
    send("pointerup", "touch", 101);
    expect(el.value).toBe("F#");
    expect(el.staff.focus).toHaveBeenCalledOnce();
    expect(send("pointerdown", "mouse", 115)).toBe(true);
    send("pointerup", "mouse", 115);
    expect(el.value).toBe("F# C#");
    expect(el.staff.focus).toHaveBeenCalledTimes(2);
  });
});
