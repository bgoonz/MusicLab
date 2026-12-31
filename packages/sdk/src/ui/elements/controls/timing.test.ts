import { beforeAll, describe, expect, it, vi } from "vitest";
import { strictnessScale } from "../../../input/calibration";

// Minimal fake DOM, enough for <lab-timing> (as tempo.test.ts does for <lab-tempo>).
class FakeEl extends EventTarget {
  attrs = new Map<string, string>();
  hidden = false;
  textContent = "";
  value = "";
  setAttribute(k: string, v: string) {
    this.attrs.set(k, v);
    (
      this as unknown as { attributeChangedCallback?: () => void }
    ).attributeChangedCallback?.();
  }
  getAttribute(k: string) {
    return this.attrs.get(k) ?? null;
  }
  hasAttribute(k: string) {
    return this.attrs.has(k);
  }
  removeAttribute(k: string) {
    this.attrs.delete(k);
    (
      this as unknown as { attributeChangedCallback?: () => void }
    ).attributeChangedCallback?.();
  }
}
class FakeHost extends FakeEl {
  kids: Record<string, FakeEl> = {};
  set innerHTML(_: string) {
    this.kids = {
      ".lab-timing-status": new FakeEl(),
      ".lab-timing-hint": new FakeEl(),
      ".lab-timing-measure": new FakeEl(),
      ".lab-timing-strictness": new FakeEl(),
      select: new FakeEl(),
    };
  }
  querySelector(sel: string) {
    return this.kids[sel] ?? null;
  }
}

/** A stand-in lab.timing the test changes. */
const listeners = new Set<() => void>();
const timing = {
  kind: "unknown" as string,
  measured: false,
  offset: 0.01,
  scale: strictnessScale,
  measure: vi.fn(async () => null),
  onChange(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
const changeTiming = (next: Partial<typeof timing>) => {
  Object.assign(timing, next);
  for (const listener of listeners) listener();
};

type Element = FakeHost & {
  strictness: string;
  scale: number;
  connectedCallback(): void;
  disconnectedCallback(): void;
};
let LabTiming: new () => Element;
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeHost);
  const { timingElement } = await import("./timing");
  LabTiming = timingElement({ timing: timing as never }) as never;
});

function make(attributes: Record<string, string> = {}) {
  const el = new LabTiming();
  for (const [k, v] of Object.entries(attributes)) el.attrs.set(k, v);
  el.connectedCallback();
  return el;
}
const part = (el: Element, sel: string) => el.kids[sel]!;

describe("<lab-timing>", () => {
  it("says when nothing is measured, with a Bluetooth hint only for Bluetooth", () => {
    changeTiming({ kind: "speaker", measured: false });
    const el = make();
    expect(part(el, ".lab-timing-status").textContent).toBe(
      "Timing: not checked on these speakers or headphones.",
    );
    expect(part(el, ".lab-timing-measure").textContent).toBe("Check timing");
    expect(part(el, ".lab-timing-hint").hidden).toBe(true);
    changeTiming({ kind: "bluetooth" });
    expect(part(el, ".lab-timing-hint").hidden).toBe(false);
    el.disconnectedCallback();
  });

  it("shows the measured delay and follows changes until it is removed", () => {
    changeTiming({ kind: "bluetooth", measured: false });
    const el = make();
    changeTiming({ measured: true, offset: 0.1862 });
    expect(part(el, ".lab-timing-status").textContent).toBe(
      "Timing: sound arrives 186 ms late on Bluetooth headphones.",
    );
    expect(part(el, ".lab-timing-measure").textContent).toBe("Check again");
    expect(part(el, ".lab-timing-hint").hidden).toBe(true);
    changeTiming({ kind: "speaker", offset: -0.01 });
    expect(part(el, ".lab-timing-status").textContent).toBe(
      "Timing: no delay to allow for on this device's speaker.",
    );
    el.disconnectedCallback();
    changeTiming({ kind: "wired", offset: 0.02 });
    expect(part(el, ".lab-timing-status").textContent).toContain("speaker");
  });

  it("opens the measuring dialog from its button", () => {
    const el = make();
    timing.measure.mockClear();
    part(el, ".lab-timing-measure").dispatchEvent(new Event("click"));
    expect(timing.measure).toHaveBeenCalledTimes(1);
    el.disconnectedCallback();
  });

  it("has no strictness choice without the attribute, and a scale of 1", () => {
    const el = make();
    expect(part(el, ".lab-timing-strictness").hidden).toBe(true);
    expect(el.strictness).toBe("moderate");
    expect(el.scale).toBe(1);
    el.disconnectedCallback();
  });

  it("with strictness, shows the choice and tells the tool when it changes", () => {
    const el = make({ strictness: "" });
    const select = part(el, "select");
    expect(part(el, ".lab-timing-strictness").hidden).toBe(false);
    expect(select.value).toBe("moderate");
    const heard: unknown[] = [];
    el.addEventListener("change", (event) =>
      heard.push((event as CustomEvent).detail),
    );
    select.value = "strict";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect(heard).toEqual([{ strictness: "strict" }]);
    expect(el.strictness).toBe("strict");
    expect(el.scale).toBe(0.6);
    // Set from code: the select follows, and no change event (the tool did it).
    el.strictness = "lenient";
    expect(select.value).toBe("lenient");
    expect(el.scale).toBe(1.5);
    expect(heard).toHaveLength(1);
    el.strictness = "nonsense" as never;
    expect(el.strictness).toBe("moderate");
    el.disconnectedCallback();
  });
});
