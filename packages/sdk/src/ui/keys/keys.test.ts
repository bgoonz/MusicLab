import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { InputEvent } from "@practice-lab/protocol";
import { computerKeys, type PlayableKeyboard } from "./computer-keys";
import { installShortcuts, startStopTarget } from "./keys";
import { createView } from "../../view";

/** Just enough of a page: one keydown at a time goes to the window's listeners in the order they were added. */
type Listener = (event: KeyboardEvent) => void;
const listeners: Listener[] = [];
let dialog = false;
let playing = false;

class Fake {
  constructor(
    readonly tag = "body",
    readonly type = "",
  ) {}
  disabled = false;
  isConnected = true;
  click = vi.fn();
  getClientRects() {
    return [{}];
  }
  /** Reads the selectors these files use: tags, [type='…'] and input:not([type='…'], …). */
  closest(selectors: string): Fake | null {
    const match = (one: string): boolean => {
      const [, tag, not, type] =
        /^(\w+)(?::not\((.*)\))?(?:\[type='(\w+)'\])?$/.exec(one.trim()) ?? [];
      if (tag !== this.tag) return false;
      if (not) return !not.includes(`[type='${this.type}']`);
      return !type || type === this.type;
    };
    return selectors.split(/,(?![^(]*\))/).some(match) ? this : null;
  }
}

const play = new Fake("button");
const next = new Fake("button");
const stopper = {
  get playing() {
    return playing;
  },
  querySelector: () => play,
};
const answer = new Fake("button");
const choices = Object.assign(new Fake("div"), {
  querySelectorAll: () => [answer],
});

beforeAll(() => {
  vi.stubGlobal("Element", Fake);
  vi.stubGlobal("window", {
    addEventListener: (type: string, listener: Listener) =>
      type === "keydown" && listeners.push(listener),
  });
  vi.stubGlobal("document", {
    addEventListener: () => {},
    documentElement: { toggleAttribute: () => {} },
    querySelector: () => (dialog ? {} : null),
    querySelectorAll: (selector: string) =>
      selector.includes("escape-stops")
        ? [stopper]
        : selector === ".lab-choices"
          ? [choices]
          : selector === "button.lab-next"
            ? [next]
            : [play],
  });
  installShortcuts();
});

function press(key: string, target = new Fake(), code = "") {
  const event = {
    key,
    code,
    target,
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
  };
  for (const listener of listeners) listener(event as unknown as KeyboardEvent);
  return event.defaultPrevented;
}
const pressed = (button: Fake, key: string, target?: Fake) => {
  button.click.mockClear();
  press(key, target);
  return button.click.mock.calls.length === 1;
};

const slider = new Fake("input", "range");
const tick = new Fake("input", "checkbox");
const radio = new Fake("input", "radio");
const TYPED = [
  new Fake("input", "text"),
  new Fake("input", "number"),
  new Fake("input", ""),
  new Fake("textarea"),
  new Fake("select"),
];

describe("the shortcut keys and what has the focus", () => {
  it("work from a slider and a tick box used just before", () => {
    playing = true;
    for (const target of [slider, tick, radio]) {
      expect(pressed(play, "k", target)).toBe(true);
      expect(pressed(answer, "1", target)).toBe(true);
      expect(pressed(next, "Enter", target)).toBe(true);
      expect(pressed(play, "Escape", target)).toBe(true);
    }
  });
  it("leave Space to a tick box and a button, but not to a slider", () => {
    expect(pressed(play, " ", slider)).toBe(true);
    expect(pressed(play, " ", tick)).toBe(false);
    expect(pressed(play, " ", radio)).toBe(false);
    expect(pressed(play, " ", new Fake("button"))).toBe(false);
  });
  it("do nothing while typing in a box or on a list", () => {
    for (const target of TYPED) {
      for (const key of ["k", " ", "Escape"])
        expect(pressed(play, key, target)).toBe(false);
      expect(pressed(answer, "1", target)).toBe(false);
      expect(pressed(next, "Enter", target)).toBe(false);
    }
  });
});

describe("Escape in full page does one thing", () => {
  it("stops the tool, closes a dialog or leaves full page, never two", async () => {
    let send: (event: InputEvent) => void = () => {};
    const request = vi.fn(async () => false);
    createView(request, (listener) => (send = listener));
    send({ kind: "view", fullPage: true });
    playing = true;
    expect(pressed(play, "Escape")).toBe(true);
    expect(request).not.toHaveBeenCalled();
    playing = false;
    dialog = true;
    press("Escape");
    expect(request).not.toHaveBeenCalled();
    dialog = false;
    press("Escape");
    expect(request).toHaveBeenCalledWith("view", { fullPage: false });
  });
});

describe("the computer-key piano", () => {
  it("plays after a volume slider was used, and not while typing", () => {
    vi.stubGlobal("navigator", {});
    const computerKey = vi.fn();
    const off = computerKeys.register({
      ...new Fake(),
      getClientRects: () => [{}],
      closest: () => null,
      getAttribute: () => null,
      hasAttribute: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
      computerKey,
      computerKeysChanged: () => {},
      range: { from: 48, to: 84 },
      computerBase: 60,
    } as unknown as PlayableKeyboard);
    press("a", TYPED[0], "KeyA");
    expect(computerKey).not.toHaveBeenCalled();
    press("a", slider, "KeyA");
    expect(computerKey).toHaveBeenCalledWith(60, true);
    off();
  });
});

it("K and Space leave a main button alone that starts nothing", () => {
  const asked: string[] = [];
  startStopTarget({
    querySelectorAll: (selector: string) => (asked.push(selector), []),
  } as unknown as ParentNode);
  expect(asked[0]).toContain("button.lab-primary:not([data-no-shortcut])");
  const paper = readFileSync(
    new URL("../../../../../templates/staff-paper.html", import.meta.url),
    "utf8",
  );
  expect(paper).toMatch(/id="save"\s+data-no-shortcut/);
});
