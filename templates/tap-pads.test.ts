import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript } from "./cut-script";

/**
 * The pads that tap a beat count a press when the finger lands, and a press without a finger too (Enter, or a screen
 * reader, which takes the keys itself and sends the button a click): never none, never two.
 */
const PADS: [
  file: string,
  wiring: string,
  handler: string,
  scope: (pad: EventTarget) => Record<string, unknown>,
][] = [
  ["chord-change-minute", 'onPress($("pad")', "change", dollar],
  ["gap-click-ramp", "onPress(pad, () =>", "tap", (pad) => ({ pad })],
  ["groove-pads", 'onPress($("tap")', "tap", dollar],
  ["polyrhythm-trainer", "onPress($(`pad-${voice}`)", "tap", dollar],
  ["rhythm-reading", 'onPress($("pad")', "tapKey", dollar],
  ["trade-fours", 'onPress($("pad")', "tap", dollar],
  [
    "../packages/generator/examples/gap-click-ramp",
    "onPress(pad, () =>",
    "tap",
    (pad) => ({ pad }),
  ],
];
function dollar(pad: EventTarget) {
  return { $: () => pad, voice: "a" };
}

describe.each(PADS)("%s: the pad", (file, wiring, handler, scope) => {
  const setUp = () => {
    const pad = new EventTarget();
    const tap = vi.fn();
    const clock = { now: 1000 };
    runScript(
      `${cutScript(`${file}.html`, "function onPress(")} ${cutScript(`${file}.html`, wiring)}`,
      {
        ...scope(pad),
        [handler]: tap,
        performance: { now: () => clock.now },
      },
    );
    /** Sends an event; true when what the browser does with it by itself was called off. */
    const send = (type: string, over: object = {}) => {
      const event = Object.assign(
        new Event(type, { cancelable: true }),
        type === "click" ? { detail: 0 } : {},
        over,
      );
      pad.dispatchEvent(event);
      return event.defaultPrevented;
    };
    return { tap, clock, send };
  };

  it("counts a finger once, though its click comes after", () => {
    const { tap, clock, send } = setUp();
    send("pointerdown");
    clock.now += 90;
    send("click", { detail: 1 });
    clock.now += 400;
    send("pointerdown");
    clock.now += 400; // held a while
    send("click", { detail: 1 });
    expect(tap).toHaveBeenCalledTimes(2);
  });

  it("counts a screen reader's press, and Enter", () => {
    const { tap, clock, send } = setUp();
    send("click");
    expect(tap).toHaveBeenCalledTimes(1);
    // Some send a press with their click, both at once.
    clock.now += 500;
    send("pointerdown");
    send("click");
    expect(tap).toHaveBeenCalledTimes(2);
    clock.now += 500;
    expect(send("keydown", { key: "Enter", repeat: false })).toBe(false);
    send("click");
    expect(tap).toHaveBeenCalledTimes(3);
  });

  it("leaves Space to the tool's own key, and a held key taps once", () => {
    const { send } = setUp();
    // Letting go of Space, or a repeat of a held key, would click the button.
    expect(send("keyup", { key: " " })).toBe(true);
    expect(send("keydown", { key: "Enter", repeat: true })).toBe(true);
    expect(send("keydown", { key: " ", repeat: true })).toBe(true);
    // A held Tab still moves on.
    expect(send("keydown", { key: "Tab", repeat: true })).toBe(false);
  });
});
