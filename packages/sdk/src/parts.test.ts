import { describe, expect, it } from "vitest";
import { createParts } from "./parts";

function setup() {
  const clock = { time: 10, bar: null as number | null, now: () => clock.time, nextBar: () => clock.bar };
  return { clock, parts: createParts(clock) };
}

describe("backing parts", () => {
  it("plays sounds with no part, or an unknown part, at full volume", () => {
    const { parts } = setup();
    expect(parts.gain()).toBe(1);
    expect(parts.gain("bass")).toBe(1);
  });

  it("scales by volume and silences muted parts", () => {
    const { parts } = setup();
    parts.define("chords", "bass");
    parts.set("chords", { volume: 0.5 });
    parts.set("bass", { mute: true });
    expect(parts.gain("chords")).toBe(0.5);
    expect(parts.gain("bass")).toBe(0);
    expect(parts.get("bass")).toEqual({ volume: 1, mute: true, solo: false });
    expect(parts.names()).toEqual(["chords", "bass"]);
    parts.set("chords", { volume: 7 });
    expect(parts.get("chords").volume).toBe(1);
  });

  it("soloing a part silences the others that aren't soloed", () => {
    const { parts } = setup();
    parts.define("chords", "bass", "drums");
    parts.set("bass", { solo: true });
    expect([parts.gain("chords"), parts.gain("bass"), parts.gain("drums")]).toEqual([0, 1, 0]);
    parts.set("drums", { solo: true, volume: 0.25 });
    expect([parts.gain("chords"), parts.gain("bass"), parts.gain("drums")]).toEqual([0, 1, 0.25]);
    // Sounds with no part (like a count-in) still play.
    expect(parts.gain(undefined)).toBe(1);
  });

  it("a change at the next bar is heard from the downbeat, while get() already shows it", () => {
    const { clock, parts } = setup();
    clock.bar = 12;
    expect(parts.set("drums", { mute: true }, { at: "bar" })).toBe(12);
    expect(parts.get("drums").mute).toBe(true);
    expect(parts.gain("drums", 11.99)).toBe(1);
    expect(parts.gain("drums", 12)).toBe(0);
    // Stopped: "bar" means now.
    clock.bar = null;
    expect(parts.set("drums", { mute: false }, { at: "bar" })).toBe(10);
    expect(parts.gain("drums", 12)).toBe(1);
  });

  it("a newer change replaces one still waiting, and old changes are folded away", () => {
    const { clock, parts } = setup();
    parts.set("bass", { volume: 0.2 }, { at: 15 });
    parts.set("bass", { volume: 0.6 }, { at: 12 });
    expect(parts.gain("bass", 16)).toBe(0.6);
    clock.time = 100;
    parts.set("bass", { volume: 0.3 });
    expect(parts.gain("bass", 100)).toBe(0.3);
    // Changes long past are folded into the starting state: before 12 s now reads as 0.6 too.
    expect(parts.gain("bass", 5)).toBe(0.6);
  });

  it("tells listeners about changes and checks names", () => {
    const { parts } = setup();
    let calls = 0;
    const stop = parts.onChange(() => (calls += 1));
    parts.set("click", { mute: true });
    stop();
    parts.set("click", { mute: false });
    expect(calls).toBe(1);
    expect(() => parts.set("", {})).toThrow(TypeError);
    for (let i = 0; i < 15; i++) parts.define(`p${i}`);
    expect(() => parts.define("one-too-many")).toThrow(RangeError);
  });
});
