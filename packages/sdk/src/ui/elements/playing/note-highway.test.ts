import { beforeAll, describe, expect, it, vi } from "vitest";

// Minimal fake DOM, enough for <lab-note-highway> over a fretboard.
const box = (left: number, right: number) => ({
  left,
  right,
  width: right - left,
});
class FakeDiv {
  dataset: Record<string, string> = {};
  textContent = "";
  className = "";
  style = { cssText: "" };
  classList = { toggle() {} };
  constructor(private readonly list: FakeDiv[]) {}
  remove() {
    this.list.splice(this.list.indexOf(this), 1);
  }
}
const drawn: FakeDiv[] = [];
const board = {
  localName: "lab-fretboard",
  attrs: { frets: "12" } as Record<string, string>,
  getAttribute(k: string) {
    return this.attrs[k] ?? null;
  },
  hasAttribute(k: string) {
    return k in this.attrs;
  },
  querySelector: () => ({ getBoundingClientRect: () => box(10, 20) }),
  getBoundingClientRect: () => box(0, 300),
};
class FakeHost extends EventTarget {
  attrs = new Map<string, string>([["for", "neck"]]);
  isConnected = true;
  innerHTML = "";
  clientWidth = 300;
  clientHeight = 200;
  ownerDocument = { getElementById: () => board };
  getAttribute(k: string) {
    return this.attrs.get(k) ?? null;
  }
  hasAttribute(k: string) {
    return this.attrs.has(k);
  }
  setAttribute(k: string, v: string) {
    this.attrs.set(k, v);
  }
  getBoundingClientRect() {
    return box(0, 300);
  }
  querySelector() {
    return { append: (div: FakeDiv) => drawn.push(div) };
  }
}

type Highway = FakeHost & {
  show(notes: unknown[]): void;
  connectedCallback(): void;
};
let LabHighway: new () => Highway;
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeHost);
  vi.stubGlobal("document", { createElement: () => new FakeDiv(drawn) });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const { noteHighway } = await import("./note-highway");
  LabHighway = noteHighway({
    clock: { running: false, inputTime: () => 0, on: () => () => {} } as never,
  }) as never;
});

describe("<lab-note-highway> shown again with the same ids", () => {
  it("draws the new fret and string, and keeps the notes that didn't change", () => {
    const el = new LabHighway();
    el.connectedCallback();
    el.show([
      { id: 0, time: 1, string: 0, fret: 3 },
      { id: 1, time: 2, string: 1, fret: 2 },
    ]);
    const [, second] = drawn;
    expect(drawn.map((d) => [d.dataset.string, d.textContent])).toEqual([
      ["6", "3"],
      ["5", "2"],
    ]);
    expect(el.attrs.get("aria-label")).toContain("string 6 fret 3");
    el.show([
      { id: 0, time: 1, string: 2, fret: 5 },
      { id: 1, time: 2, string: 1, fret: 2 },
    ]);
    expect(drawn).toHaveLength(2);
    expect(drawn).toContain(second);
    const first = drawn.find((d) => d.dataset.id === "0")!;
    expect([first.dataset.string, first.textContent]).toEqual(["4", "5"]);
    expect(el.attrs.get("aria-label")).toContain("string 4 fret 5");
  });

  it("takes where a banjo's strings start from the fretboard", () => {
    Object.assign(board.attrs, {
      tuning: "G4 D3 G3 B3 D4",
      starts: "5 0 0 0 0",
    });
    const el = new LabHighway();
    el.connectedCallback();
    el.show([{ id: 0, time: 1, string: 0, fret: 7 }]);
    expect(el.attrs.get("aria-label")).toContain("A4, string 5 fret 7");
    delete board.attrs.tuning;
    delete board.attrs.starts;
  });
});
