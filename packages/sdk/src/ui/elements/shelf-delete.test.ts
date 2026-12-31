import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Minimal fake DOM, enough for <lab-shelf>'s buttons (as tempo.test.ts does for <lab-tempo>).
class FakeHost {
  attrs = new Map<string, string>();
  innerHTML = "";
  handlers = new Map<string, (event: unknown) => void>();
  getAttribute(k: string) {
    return this.attrs.get(k) ?? null;
  }
  setAttribute(k: string, v: string) {
    this.attrs.set(k, v);
  }
  removeAttribute(k: string) {
    this.attrs.delete(k);
  }
  hasAttribute(k: string) {
    return this.attrs.has(k);
  }
  addEventListener(type: string, handler: (event: unknown) => void) {
    this.handlers.set(type, handler);
  }
  dispatchEvent() {
    return true;
  }
  contains() {
    return true;
  }
  querySelector() {
    return null;
  }
}

interface Item {
  id: string;
  name: string;
  updatedAt: number;
  data: unknown;
}
let kept: Item[] = [];
let changed: ((items: Item[]) => void) | null = null;
const store = {
  list: async () => [...kept],
  get: async (id: string) => kept.find((item) => item.id === id) ?? null,
  file: async () => null,
  async remove(id: string) {
    const before = kept.length;
    kept = kept.filter((item) => item.id !== id);
    if (kept.length < before) changed?.([...kept]);
    return kept.length < before;
  },
  async add(item: { name: string; data?: unknown }) {
    const added = { id: `new-${item.name}`, updatedAt: 0, data: null, ...item };
    kept = [added, ...kept];
    return added;
  },
  onChange(listener: (items: Item[]) => void) {
    changed = listener;
    return () => {};
  },
};

let Shelf: new () => FakeHost & { connectedCallback(): void };
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeHost);
  const { shelf } = await import("./shelf");
  Shelf = shelf({ memory: (() => store) as never }) as never;
});

const settle = () => vi.advanceTimersByTimeAsync(0);
async function make() {
  const el = new Shelf();
  el.connectedCallback();
  await settle();
  const press = (act: string, id = "") => {
    const button = {
      dataset: { act },
      closest: () => ({ dataset: { id } }),
    };
    el.handlers.get("click")!({ target: { closest: () => button } });
  };
  return { el, press };
}
const names = () => kept.map((item) => item.name);

describe("<lab-shelf>: Delete pressed twice", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    kept = ["A", "B", "C"].map((name) => ({
      id: name,
      name,
      updatedAt: 0,
      data: { of: name },
    }));
    return () => vi.useRealTimers();
  });

  it("deletes one item, though the next one has moved under the pointer", async () => {
    const { press } = await make();
    press("delete", "A");
    await settle();
    expect(names()).toEqual(["B", "C"]);
    await vi.advanceTimersByTimeAsync(150);
    press("delete", "B");
    await settle();
    expect(names()).toEqual(["B", "C"]);
    press("undo");
    await settle();
    expect(kept[0]).toMatchObject({ name: "A", data: { of: "A" } });
  });

  it("keeps the item for Undo when the second press comes before the first has finished", async () => {
    const { press } = await make();
    press("delete", "A");
    press("delete", "A");
    await settle();
    press("undo");
    await settle();
    expect(kept[0]).toMatchObject({ name: "A", data: { of: "A" } });
  });

  it("keeps Undo when putting it back failed, to press again", async () => {
    const { el, press } = await make();
    press("delete", "A");
    await settle();
    const add = vi
      .spyOn(store, "add")
      .mockRejectedValueOnce(new Error("Too many requests."));
    press("undo");
    await settle();
    expect(names()).toEqual(["B", "C"]);
    expect(el.innerHTML).toContain("Too many requests.");
    expect(el.innerHTML).toContain('data-act="undo"');
    press("undo");
    await settle();
    expect(kept[0]).toMatchObject({ name: "A", data: { of: "A" } });
    add.mockRestore();
  });

  it("deletes another when asked again a moment later", async () => {
    const { press } = await make();
    press("delete", "A");
    await vi.advanceTimersByTimeAsync(500);
    press("delete", "B");
    await settle();
    expect(names()).toEqual(["C"]);
  });

  it("deletes again right after Undo", async () => {
    const { press } = await make();
    press("delete", "A");
    await settle();
    press("undo");
    await settle();
    expect(names()).toEqual(["A", "B", "C"]);
    press("delete", "new-A");
    await settle();
    expect(names()).toEqual(["B", "C"]);
  });

  it("offers no Undo for an item that was already gone", async () => {
    const { el, press } = await make();
    kept = kept.filter((item) => item.id !== "A"); // another tab
    press("delete", "A");
    await settle();
    expect(el.innerHTML).not.toContain("Undo");
    expect(el.innerHTML).not.toContain('data-id="A"');
  });
});
