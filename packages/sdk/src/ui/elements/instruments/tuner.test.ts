import { beforeAll, describe, expect, it, vi } from "vitest";

// Minimal fake DOM, enough for <lab-tuner> (as tempo.test.ts does for <lab-tempo>).
class FakeEl extends EventTarget {
  hidden = false;
  textContent = "";
  innerHTML = "";
  style = { setProperty() {} };
  classList = { add() {}, remove() {}, toggle() {} };
  setAttribute() {}
}
class FakeHost extends FakeEl {
  attrs = new Map<string, string>();
  kids = new Map<string, FakeEl>();
  getAttribute(k: string) {
    return this.attrs.get(k) ?? null;
  }
  hasAttribute(k: string) {
    return this.attrs.has(k);
  }
  querySelector(selector: string) {
    if (!this.kids.has(selector)) this.kids.set(selector, new FakeEl());
    return this.kids.get(selector)!;
  }
}

let listening: (active: boolean) => void = () => {};
let heard: (reading: { hz: number; clarity: number }) => void = () => {};
type Tuner = FakeHost & {
  connectedCallback(): void;
  disconnectedCallback(): void;
};
let LabTuner: new () => Tuner;
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeHost);
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.doMock("../../announce", () => ({ announce: () => {} }));
  const { tuner } = await import("./tuner");
  LabTuner = tuner({
    mic: {
      active: true,
      onChange: (listener: typeof listening) => {
        listening = listener;
        return () => {};
      },
      onPitch: (listener: typeof heard) => {
        heard = listener;
        return () => {};
      },
    },
    tuning: { current: null },
  } as never) as never;
});

function make(attributes: Record<string, string>) {
  const el = new LabTuner();
  for (const [k, v] of Object.entries(attributes)) el.attrs.set(k, v);
  el.connectedCallback();
  return { el, line: el.querySelector(".lab-tuner-string") };
}

it("asks for a note from the start, and not once it is stopped", () => {
  const { el } = make({});
  const status = el.querySelector(".lab-tuner-status");
  status.textContent = "Microphone off.";
  listening(true);
  expect(status.textContent).toBe("Play or sing a note");
  listening(false);
  expect(status.textContent).toBe("");
  el.disconnectedCallback();
});

describe("<lab-tuner instrument>: the string's line", () => {
  it("keeps its place before, during and after a pluck", () => {
    const { el, line } = make({ instrument: "guitar" });
    expect(line.hidden).toBe(false);
    expect(line.textContent).toBe("\u00a0"); // a space that keeps the line's height
    for (let i = 0; i < 5; i++) heard({ hz: 110, clarity: 1 });
    expect(line.hidden).toBe(false);
    expect(line.textContent).toMatch(/ string$/);
    el.disconnectedCallback();
  });
  it("isn't there without strings to name", () => {
    for (const attributes of [{}, { instrument: "guitar", target: "A2" }]) {
      const { el, line } = make(attributes as Record<string, string>);
      expect(line.hidden).toBe(true);
      heard({ hz: 110, clarity: 1 });
      expect(line.hidden).toBe(true);
      el.disconnectedCallback();
    }
  });
});
