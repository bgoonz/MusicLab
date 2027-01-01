import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Tools that tap with Space must leave Space alone while stopped, so the app's own shortcut (Space
 * presses Start, packages/sdk/src/ui/keys/keys.ts, which skips a key a tool already handled) still works.
 * Each template's keydown listener is cut out of the file and run with stand-ins for what it reads.
 */
function listener(file: string, scope: Record<string, unknown>) {
  const source = readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
  const head = 'document.addEventListener("keydown", ';
  const start = source.indexOf(head) + head.length;
  // The listener runs from its "(event) =>" to the bracket that closes addEventListener's call.
  let depth = 1;
  let end = start - 1;
  while (depth > 0) {
    const char = source[++end];
    if (char === "(") depth++;
    else if (char === ")") depth--;
  }
  const names = Object.keys(scope);
  return new Function(...names, `return ${source.slice(start, end)};`)(
    ...names.map((name) => scope[name]),
  ) as (event: unknown) => void;
}

function press(handler: (event: unknown) => void) {
  let prevented = false;
  handler({
    code: "Space",
    key: " ",
    repeat: false,
    target: {},
    preventDefault: () => (prevented = true),
  });
  return prevented;
}

const elements = {
  HTMLSelectElement: class {},
  HTMLInputElement: class {},
};

describe("Space while stopped is left to the Start shortcut", () => {
  for (const running of [false, true]) {
    const expected = running ? "taps" : "is left alone";

    it(`Polyrhythm Trainer: Space ${expected} ${running ? "while playing" : "while stopped"}`, () => {
      const handler = listener("polyrhythm-trainer.html", {
        ...elements,
        lab: { clock: { running } },
        yours: () => ["a"],
        inputSelect: { value: "tap" },
        tap: () => null,
      });
      expect(press(handler)).toBe(running);
    });

    it(`Groove Pads: Space ${expected} ${running ? "while playing" : "while stopped"}`, () => {
      const handler = listener("groove-pads.html", {
        ...elements,
        lab: { clock: { running } },
        $dropout: { value: "3-1" },
        tap: () => {},
      });
      expect(press(handler)).toBe(running);
    });

    it(`Chord-Change Minute: Space ${expected} ${running ? "while busy" : "while stopped"}`, () => {
      const handler = listener("chord-change-minute.html", {
        ...elements,
        busy: running,
        running,
        change: () => {},
      });
      expect(press(handler)).toBe(running);
    });
  }
});

describe("Polyrhythm Trainer: the keys after a control was used", () => {
  it("tap on from a tick box or the tempo slider, not from a box or a list", () => {
    const run = (tag: string, type = "") => {
      let taps = 0;
      const handler = listener("polyrhythm-trainer.html", {
        lab: { clock: { running: true } },
        yours: () => ["b"],
        inputSelect: { value: "tap" },
        tap: () => taps++,
      });
      const target = {
        // "input:not([type=range], …), select, …" as the browser reads it, for one element.
        closest: (selector: string) => {
          const [, not = ""] = /^input:not\((.*?)\)/.exec(selector) ?? [];
          return tag === "input"
            ? !not.includes(`[type=${type}]`)
            : selector.includes(tag);
        },
      };
      handler({ code: "Space", target, preventDefault: () => {} });
      handler({ code: "KeyJ", target, preventDefault: () => {} });
      return taps;
    };
    expect(run("input", "checkbox")).toBe(2);
    expect(run("input", "range")).toBe(2);
    expect(run("input", "number")).toBe(0);
    expect(run("select")).toBe(0);
  });
});

describe("Space with nothing to tap stays Start and Stop", () => {
  const lab = { clock: { running: true } };
  const tap = () => {
    throw new Error("tapped");
  };
  it("Polyrhythm Trainer, by microphone", () => {
    const scope = { yours: () => ["a"], inputSelect: { value: "mic" }, tap };
    expect(
      press(
        listener("polyrhythm-trainer.html", { ...elements, lab, ...scope }),
      ),
    ).toBe(false);
  });
  it("Groove Pads, with the drop-outs off", () => {
    const scope = { $dropout: { value: "off" }, tap };
    expect(
      press(listener("groove-pads.html", { ...elements, lab, ...scope })),
    ).toBe(false);
  });
  it("Trade Fours, by microphone", () => {
    const run = (value: string) => {
      let taps = 0;
      const handler = listener("trade-fours.html", {
        lab,
        notesMode: () => false,
        $: () => ({ value }),
        tap: () => taps++,
      });
      return [press(handler), taps];
    };
    expect(run("mic")).toEqual([false, 0]);
    expect(run("tap")).toEqual([true, 1]);
  });
});
