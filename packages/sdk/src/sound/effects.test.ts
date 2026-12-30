import { describe, expect, it } from "vitest";
import type { Clock } from "../timing/clock";
import {
  NO_EFFECTS,
  createEffects,
  mergeEffects,
  type FxFactory,
} from "./effects";
import { createBand, createParts } from "../music/parts";
import type { Sound } from "./sound";

/** Fake audio nodes that record what they're connected to, and a factory that counts what it builds. */
class FakeNode {
  out = new Set<FakeNode>();
  disposed = false;
  value: unknown;
  constructor(
    readonly kind: string,
    value?: unknown,
  ) {
    this.value = value;
  }
  connect(to: FakeNode) {
    this.out.add(to);
    return this;
  }
  disconnect() {
    this.out.clear();
  }
  dispose() {
    this.disposed = true;
    this.out.clear();
  }
}

function rig() {
  const master = new FakeNode("master");
  const made: FakeNode[] = [];
  let finishReverb: () => void = () => {};
  const make = (kind: string, value?: unknown) => {
    const node = new FakeNode(kind, value);
    made.push(node);
    return node;
  };
  const factory: FxFactory<FakeNode> = {
    master: () => master,
    gain: (value) => make("gain", value),
    setGain: (node, value) => {
      node.value = value;
    },
    eq: (eq) => make("eq", eq),
    setEq: (node, eq) => {
      node.value = eq;
    },
    drive: (amount) => make("drive", amount),
    setDrive: (node, amount) => {
      node.value = amount;
    },
    delay: (seconds, feedback) => make("delay", { seconds, feedback }),
    setDelay: (node, seconds, feedback) => {
      node.value = { seconds, feedback };
    },
    reverb: () => ({
      node: make("reverb"),
      ready: new Promise<void>((resolve) => (finishReverb = resolve)),
    }),
    seconds: (time) =>
      typeof time === "number"
        ? time
        : time === "8n"
          ? 0.25
          : time === "4n"
            ? 0.5
            : Number.NaN,
  };
  const fx = createEffects(factory);
  const live = (kind: string) =>
    made.filter((node) => node.kind === kind && !node.disposed);
  /** Every node reachable from `from`. */
  const reach = (from: FakeNode, seen = new Set<FakeNode>()): Set<FakeNode> => {
    for (const next of from.out)
      if (!seen.has(next)) {
        seen.add(next);
        reach(next, seen);
      }
    return seen;
  };
  return { fx, master, made, live, reach, finishReverb: () => finishReverb() };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("effects: settings", () => {
  it("clamps every value to a safe range", () => {
    const fx = mergeEffects(NO_EFFECTS, {
      eq: { low: 40, mid: -99, high: Number.NaN },
      reverb: 3,
      drive: -1,
      delay: { time: 9, feedback: 2, wet: 5 },
    });
    expect(fx).toEqual({
      eq: { low: 12, mid: -24, high: 0 },
      reverb: 1,
      drive: 0,
      delay: { time: 1.5, feedback: 0.9, wet: 1 },
    });
  });

  it("keeps what a change leaves out, and turns an effect off with null or 0", () => {
    let fx = mergeEffects(NO_EFFECTS, {
      reverb: 0.3,
      delay: 0.4,
      eq: { high: -3 },
    });
    expect(fx.delay).toEqual({ time: "8n", feedback: 0.3, wet: 0.4 });
    fx = mergeEffects(fx, { eq: { low: 2 } });
    expect(fx).toMatchObject({ reverb: 0.3, eq: { low: 2, mid: 0, high: -3 } });
    fx = mergeEffects(fx, { reverb: 0, delay: null, eq: null });
    expect(fx).toEqual(NO_EFFECTS);
  });
});

describe("effects: buses", () => {
  it("builds nothing until an effect is turned on", () => {
    const { fx, made } = rig();
    expect(fx.set("a", { reverb: 0, eq: null })).toEqual(NO_EFFECTS);
    expect(fx.get("a")).toEqual(NO_EFFECTS);
    expect(fx.input("a")).toBeUndefined();
    expect(made).toEqual([]);
  });

  it("builds only the effects turned on, and one chain however often it's used", () => {
    const { fx, live, master, reach } = rig();
    fx.set("lead", { eq: { high: -6 } });
    expect(live("eq")).toHaveLength(1);
    expect(live("drive")).toHaveLength(0);
    expect(live("delay")).toHaveLength(0);
    expect(live("reverb")).toHaveLength(0);
    // Two notes (two lookups) and a second change share the same chain.
    const first = fx.input("lead");
    expect(fx.input("lead")).toBe(first);
    fx.set("lead", { eq: { high: -3 }, drive: 0.5 });
    expect(live("eq")).toHaveLength(1);
    expect(live("eq")[0]!.value).toEqual({ low: 0, mid: 0, high: -3 });
    expect(live("drive")).toHaveLength(1);
    expect(fx.input("lead")).toBe(first);
    expect(reach(first!).has(master)).toBe(true);
    expect([...reach(first!)].map((node) => node.kind)).toEqual(
      expect.arrayContaining(["eq", "drive", "master"]),
    );
  });

  it("disposes an effect turned off, and keeps the bus playing straight to the master", () => {
    const { fx, live, master } = rig();
    fx.set("lead", {
      eq: { low: 3 },
      drive: 0.4,
      delay: { time: "4n", wet: 0.3 },
    });
    expect(live("delay")[0]!.value).toEqual({ seconds: 0.5, feedback: 0.3 });
    fx.set("lead", { eq: null, drive: 0, delay: null });
    expect(live("eq")).toHaveLength(0);
    expect(live("drive")).toHaveLength(0);
    expect(live("delay")).toHaveLength(0);
    expect([...fx.input("lead")!.out]).toEqual([master]);
  });

  it("shares one reverb between buses and takes it down when the last one stops", () => {
    const { fx, live } = rig();
    fx.set("a", { reverb: 0.3 });
    fx.set("b", { reverb: 0.5 });
    expect(live("reverb")).toHaveLength(1);
    fx.set("a", { reverb: 0 });
    expect(live("reverb")).toHaveLength(1);
    fx.set("b", { reverb: null });
    expect(live("reverb")).toHaveLength(0);
  });

  it("keeps reverb sends unconnected (dry) until the impulse is ready", async () => {
    const { fx, live, reach, finishReverb } = rig();
    fx.set("a", { reverb: 0.4 });
    const reverb = live("reverb")[0]!;
    expect(reach(fx.input("a")!).has(reverb)).toBe(false);
    // Changing it before then doesn't throw or connect early.
    fx.set("a", { reverb: 0.6, eq: { mid: -2 } });
    expect(reach(fx.input("a")!).has(reverb)).toBe(false);
    finishReverb();
    await fx.ready();
    await flush();
    expect(reach(fx.input("a")!).has(reverb)).toBe(true);
    // A bus that joins later connects at once.
    fx.set("b", { reverb: 0.2 });
    expect(reach(fx.input("b")!).has(reverb)).toBe(true);
  });

  it("falls back to an eighth-note-ish delay for a time it can't read", () => {
    const { fx, live } = rig();
    fx.set("a", { delay: { time: "nonsense", wet: 0.5 } });
    expect(live("delay")[0]!.value).toEqual({ seconds: 0.25, feedback: 0.3 });
  });
});

describe("lab.parts effects", () => {
  /** Parts on a fake sound that records each call's options. */
  function partsRig() {
    const calls: { kind: string; options: Record<string, unknown> }[] = [];
    const busEffects = new Map<string, unknown>();
    const sound = {
      note: (
        _p: unknown,
        _d: unknown,
        _t: unknown,
        options: Record<string, unknown>,
      ) => calls.push({ kind: "note", options }),
      drum: (_d: unknown, _t: unknown, options: Record<string, unknown>) =>
        calls.push({ kind: "drum", options }),
      effects: (bus: string, settings?: { reverb?: number }) => {
        if (settings) busEffects.set(bus, mergeEffects(NO_EFFECTS, settings));
        return busEffects.get(bus) ?? NO_EFFECTS;
      },
    } as unknown as Sound;
    const clock = { nextDownbeat: () => null } as unknown as Clock;
    return { parts: createParts(sound, clock), calls };
  }

  it("plays exactly as before until an effect is on, then routes every note through the part's bus", () => {
    const { parts, calls } = partsRig();
    const lead = parts.create("lead", { instrument: "keys" });
    lead.note("C4", "8n", 1);
    expect(calls[0]!.options).toEqual({ instrument: "keys", velocity: 0.8 });
    lead.effects({ reverb: 0 });
    lead.note("C4", "8n", 1);
    expect(calls[1]!.options).not.toHaveProperty("bus");
    lead.effects({ reverb: 0.3 });
    lead.note("C4", "8n", 2);
    lead.drum("kick", 2);
    expect(calls.slice(2).map((call) => call.options.bus)).toEqual([
      "part:lead",
      "part:lead",
    ]);
  });

  it("uses part.bus (the band's) unless the part has effects of its own", () => {
    const { parts, calls } = partsRig();
    const bass = parts.create("bass");
    bass.bus = "band";
    bass.note("C2", "4n", 0);
    bass.effects({ eq: { low: 4 } });
    bass.note("C2", "4n", 1);
    expect(calls.map((call) => call.options.bus)).toEqual([
      "band",
      "part:bass",
    ]);
  });
});

describe("lab.band effects", () => {
  it("routes chords, bass and drums (not the click) through one band bus once an effect is on", () => {
    const busEffects = new Map<string, unknown>();
    const sound = {
      load: async () => {},
      effects: (bus: string, settings?: { reverb?: number }) => {
        if (settings) busEffects.set(bus, mergeEffects(NO_EFFECTS, settings));
        return busEffects.get(bus) ?? NO_EFFECTS;
      },
    } as unknown as Sound;
    const clock = {
      meter: { beats: 4, unit: 4 },
      nextDownbeat: () => null,
      onBeat: () => () => {},
    } as unknown as Clock;
    const parts = createParts(sound, clock);
    const band = createBand(clock, parts, sound)({ chords: ["C"], room: 0 });
    expect(band.parts.chords.bus).toBeUndefined();
    band.effects({ reverb: 0 });
    expect(band.parts.chords.bus).toBeUndefined();
    expect(band.effects({ reverb: 0.25 }).reverb).toBe(0.25);
    expect([
      band.parts.chords.bus,
      band.parts.bass.bus,
      band.parts.drums.bus,
      band.parts.click.bus,
    ]).toEqual(["band", "band", "band", undefined]);
    expect(band.effects()).toMatchObject({ reverb: 0.25 });
  });
});
