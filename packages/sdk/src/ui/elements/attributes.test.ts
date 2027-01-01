import { beforeAll, expect, it, vi } from "vitest";

// Attributes changed after the page has loaded, on the elements that draw plain HTML. Just enough of a page.
class FakeEl extends EventTarget {
  attrs = new Map<string, string>();
  html = "";
  classList = { toggle() {}, add() {}, remove() {} };
  dataset: Record<string, string> = {};
  kids: Record<string, FakeInput> = {};
  set innerHTML(html: string) {
    this.html = html;
    this.kids = {};
  }
  getAttribute(name: string) {
    return this.attrs.get(name) ?? null;
  }
  hasAttribute(name: string) {
    return this.attrs.has(name);
  }
  setAttribute(name: string, value: string) {
    this.attrs.set(name, value);
  }
  querySelector(selector: string) {
    return (this.kids[selector] ??= new FakeInput());
  }
  querySelectorAll() {
    return [];
  }
  contains() {
    return true;
  }
}
class FakeInput extends FakeEl {
  textContent = "";
  value = "";
  min = "";
  max = "";
  step = "";
}
type Element = FakeEl & {
  build(): void;
  built: boolean;
  value: unknown;
  levels: number[];
  attributeChangedCallback(name: string, old: string | null, now: string): void;
};
let make: (kind: "beats" | "pads" | "slider", attrs?: object) => Element;
const change = (el: Element, name: string, now: string) => {
  const old = el.getAttribute(name);
  el.setAttribute(name, now);
  el.attributeChangedCallback(name, old, now);
};
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeEl);
  const { beats } = await import("./playing/beats");
  const { pads } = await import("./instruments/pads");
  const { slider } = await import("./controls/slider");
  const kinds = {
    beats: beats({ clock: { meter: { beats: 4, unit: 4 } } as never }),
    pads: pads(),
    slider: slider(),
  };
  make = (kind, attrs = {}) => {
    const el = new kinds[kind]() as unknown as Element;
    for (const [name, value] of Object.entries(attrs)) {
      el.setAttribute(name, value as string);
      el.attributeChangedCallback(name, null, value as string); // as the page's parser does
    }
    el.built = true;
    el.build();
    return el;
  };
});

it("<lab-beats> draws a dot for every beat of a new meter", () => {
  const el = make("beats", { beats: "4" });
  change(el, "beats", "6");
  expect(el.html.match(/data-beat/g)).toHaveLength(6);
  el.levels = [2, 0, 1];
  change(el, "levels", "X.X");
  expect(el.levels).toEqual([2, 1, 2, 1, 1, 1]);
});

it("<lab-pads> follows rows and steps, and keeps what was tapped in", () => {
  const el = make("pads", { rows: "Kick,Snare", steps: "4", pattern: "x...|" });
  // Untouched: a longer pattern may come before or after its steps.
  change(el, "pattern", "x...X...|");
  change(el, "steps", "8");
  expect(el.value).toEqual([
    [1, 0, 0, 0, 2, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ]);
  el.value = [
    [0, 1],
    [2, 0],
  ];
  change(el, "steps", "3");
  change(el, "rows", "Kick,Snare,Hat");
  expect(el.value).toEqual([
    [0, 1, 0],
    [2, 0, 0],
    [0, 0, 0],
  ]);
  expect(el.html).toContain("Hat");
});

it("<lab-slider> follows its range, label, unit and value", () => {
  const el = make("slider", { label: "Bars", max: "8", value: "4" });
  const input = el.querySelector("input");
  change(el, "max", "200");
  change(el, "label", "Beats");
  change(el, "unit", "beats");
  change(el, "value", "120");
  expect([input.max, input.value]).toEqual(["200", "120"]);
  expect(input.getAttribute("aria-label")).toBe("Beats");
  expect(el.querySelector(".lab-label").textContent).toBe("Beats");
  expect(input.getAttribute("aria-valuetext")).toBe("120 beats");
});
