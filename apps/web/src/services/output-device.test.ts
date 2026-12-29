import { beforeEach, describe, expect, it, vi } from "vitest";

// The iPhone app's route, as the test sets it; the website has none (describeAudioSession rejects).
let route: Record<string, unknown> | null = null;
vi.mock("./audio-session", () => ({
  describeAudioSession: async () => {
    if (!route) throw new Error("not the app");
    return route;
  },
}));
vi.mock("./phone-sound", () => ({ onPhoneSound: () => () => {} }));

function memory() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
  };
}

let devices: { kind: string; label: string; deviceId: string }[] = [];
vi.stubGlobal("localStorage", memory());
vi.stubGlobal("navigator", {
  mediaDevices: {
    enumerateDevices: async () => devices,
    addEventListener: () => {},
  },
});

const output = await import("./output-device");
const {
  kindFromLabel,
  kindFromPort,
  outputFromRoute,
  outputFromDevices,
  saveOutputOffset,
  loadOutputOffset,
  listOutputOffsets,
  forgetOutputOffset,
  chooseOutputKind,
  currentOutput,
  outputForTool,
  refreshOutput,
  onOutputChange,
  isOutputSettled,
  whenOutputSettled,
  resetOutputForTests,
} = output;

const measurement = (offsetMs: number, kind = "unknown" as const) => ({
  offsetMs,
  spreadMs: 6.25,
  taps: 8,
  kind,
});

beforeEach(() => {
  vi.stubGlobal("localStorage", memory());
  route = null;
  devices = [];
  resetOutputForTests();
});

describe("telling outputs apart", () => {
  it("reads the kind from a device's name", () => {
    expect(kindFromLabel("AirPods Pro")).toBe("bluetooth");
    expect(kindFromLabel("WH-1000XM4 (Bluetooth)")).toBe("bluetooth");
    expect(kindFromLabel("Jabra Elite 85t Hands-Free")).toBe("bluetooth");
    expect(kindFromLabel("External Headphones")).toBe("wired");
    expect(kindFromLabel("USB Audio Device")).toBe("wired");
    expect(kindFromLabel("MacBook Pro Speakers")).toBe("speaker");
    expect(kindFromLabel("Speakers (Realtek(R) Audio)")).toBe("speaker");
    expect(kindFromLabel("HDMI 2")).toBe("unknown");
  });

  it("reads the kind from an iOS port", () => {
    expect(kindFromPort("BluetoothA2DPOutput")).toBe("bluetooth");
    expect(kindFromPort("BluetoothLE")).toBe("bluetooth");
    expect(kindFromPort("Speaker")).toBe("speaker");
    expect(kindFromPort("Receiver")).toBe("speaker");
    expect(kindFromPort("Headphones")).toBe("wired");
    expect(kindFromPort("USBAudio")).toBe("wired");
    expect(kindFromPort("AirPlay")).toBe("unknown");
  });

  it("names the iPhone's route, with and without outputNames, and takes its latency as a guess", () => {
    expect(
      outputFromRoute({
        outputs: "BluetoothA2DPOutput",
        outputNames: "Sam's AirPods Pro",
        outputLatencyMs: 162.4,
      }),
    ).toEqual({
      key: "ios:BluetoothA2DPOutput:Sam's AirPods Pro",
      kind: "bluetooth",
      label: "Sam's AirPods Pro",
      guessMs: 162,
      identified: true,
    });
    // An older build reports no names: one slot per port.
    expect(outputFromRoute({ outputs: "Headphones" })).toEqual({
      key: "ios:Headphones:",
      kind: "wired",
      identified: true,
    });
    // The phone's own speaker carries no name.
    expect(
      outputFromRoute({
        outputs: "Speaker",
        outputNames: "Speaker",
        outputLatencyMs: 12,
      }),
    ).toEqual({
      key: "ios:Speaker:Speaker",
      kind: "speaker",
      guessMs: 12,
      identified: true,
    });
    // A figure out of range is no guess.
    expect(
      outputFromRoute({ outputs: "Speaker", outputLatencyMs: 900 }),
    ).not.toHaveProperty("guessMs");
    expect(outputFromRoute({})).toBeNull();
    expect(outputFromRoute({ outputs: "" })).toBeNull();
  });

  it("names the browser's default output", () => {
    // Chrome: the system's choice is "default", named "Default - <name>".
    expect(
      outputFromDevices([
        { kind: "audioinput", label: "MacBook Pro Microphone", deviceId: "a" },
        {
          kind: "audiooutput",
          label: "Default - AirPods Pro (Bluetooth)",
          deviceId: "default",
        },
        { kind: "audiooutput", label: "MacBook Pro Speakers", deviceId: "b" },
      ]),
    ).toEqual({
      key: "web:AirPods Pro (Bluetooth)",
      kind: "bluetooth",
      label: "AirPods Pro (Bluetooth)",
      identified: true,
    });
    // Firefox: no "default" entry, the first output is the system's.
    expect(
      outputFromDevices([
        { kind: "audiooutput", label: "External Headphones", deviceId: "x" },
        { kind: "audiooutput", label: "MacBook Pro Speakers", deviceId: "y" },
      ]),
    ).toMatchObject({ key: "web:External Headphones", kind: "wired" });
    // Before the microphone is allowed, no labels: nothing to go on.
    expect(
      outputFromDevices([
        { kind: "audiooutput", label: "", deviceId: "default" },
        { kind: "audiooutput", label: "", deviceId: "b" },
      ]),
    ).toBeNull();
  });
});

describe("stored measurements", () => {
  it("saves, loads and forgets one per output", async () => {
    devices = [
      { kind: "audiooutput", label: "AirPods Pro", deviceId: "default" },
    ];
    await refreshOutput();
    const saved = saveOutputOffset(measurement(186));
    expect(saved).toMatchObject({
      offsetMs: 186,
      spreadMs: 6.3,
      taps: 8,
      kind: "bluetooth",
      label: "AirPods Pro",
    });
    expect(loadOutputOffset("web:AirPods Pro")).toEqual(saved);
    expect(outputForTool()).toEqual({ kind: "bluetooth", offsetMs: 186 });

    devices = [
      {
        kind: "audiooutput",
        label: "MacBook Pro Speakers",
        deviceId: "default",
      },
    ];
    await refreshOutput();
    expect(outputForTool()).toEqual({ kind: "speaker" });
    saveOutputOffset(measurement(24));
    expect(
      listOutputOffsets()
        .map((entry) => entry.key)
        .sort(),
    ).toEqual(["web:AirPods Pro", "web:MacBook Pro Speakers"]);

    forgetOutputOffset("web:AirPods Pro");
    expect(loadOutputOffset("web:AirPods Pro")).toBeNull();
    expect(loadOutputOffset("web:MacBook Pro Speakers")).not.toBeNull();
    forgetOutputOffset();
    expect(listOutputOffsets()).toEqual([]);
  });

  it("keeps the newest 24", () => {
    // Thirty pairs measured a minute apart, then one more.
    const older = Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [
        `web:Pair ${i}`,
        {
          offsetMs: 100 + i,
          spreadMs: 1,
          taps: 8,
          kind: "bluetooth",
          at: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(),
        },
      ]),
    );
    localStorage.setItem("practice-lab:output-offsets", JSON.stringify(older));
    expect(listOutputOffsets()).toHaveLength(30);
    saveOutputOffset({ ...measurement(40), kind: "speaker" });
    const kept = listOutputOffsets();
    expect(kept).toHaveLength(24);
    expect(kept[0]).toMatchObject({ key: "chosen:speaker", offsetMs: 40 });
    expect(kept.some((entry) => entry.key === "web:Pair 6")).toBe(false);
    expect(kept.some((entry) => entry.key === "web:Pair 7")).toBe(true);
    expect(kept.some((entry) => entry.key === "web:Pair 29")).toBe(true);
  });

  it("an output the app can't see takes the measured kind as its slot", () => {
    expect(currentOutput()).toEqual({
      key: "chosen:unknown",
      kind: "unknown",
      identified: false,
    });
    saveOutputOffset({ ...measurement(210), kind: "bluetooth" });
    expect(currentOutput()).toEqual({
      key: "chosen:bluetooth",
      kind: "bluetooth",
      identified: false,
    });
    expect(loadOutputOffset("chosen:bluetooth")).toMatchObject({
      offsetMs: 210,
      kind: "bluetooth",
    });
    expect(outputForTool()).toEqual({ kind: "bluetooth", offsetMs: 210 });
    // Remembered for next visit.
    resetOutputForTests();
    expect(currentOutput().key).toBe("chosen:bluetooth");
  });

  it("a named output whose name doesn't say what it is keeps the kind it was measured as", async () => {
    devices = [
      {
        kind: "audiooutput",
        label: "Fake Default Audio Output",
        deviceId: "default",
      },
    ];
    await refreshOutput();
    expect(currentOutput()).toMatchObject({
      key: "web:Fake Default Audio Output",
      kind: "unknown",
    });
    saveOutputOffset({ ...measurement(210), kind: "bluetooth" });
    expect(currentOutput().kind).toBe("bluetooth");
    expect(outputForTool()).toEqual({ kind: "bluetooth", offsetMs: 210 });
    // Still so after the app looks at its outputs again.
    await refreshOutput();
    expect(currentOutput()).toMatchObject({
      key: "web:Fake Default Audio Output",
      kind: "bluetooth",
    });
    expect(outputForTool().kind).toBe("bluetooth");
  });

  it("chooseOutputKind switches the slot where the app can't see the output, and only there", async () => {
    const heard: string[] = [];
    const stop = onOutputChange((change) => heard.push(change));
    await whenOutputSettled();
    heard.length = 0;
    chooseOutputKind("wired");
    expect(currentOutput()).toMatchObject({
      key: "chosen:wired",
      kind: "wired",
    });
    expect(heard).toEqual(["device"]);
    chooseOutputKind("wired");
    expect(heard).toEqual(["device"]);
    stop();

    devices = [
      { kind: "audiooutput", label: "AirPods Pro", deviceId: "default" },
    ];
    await refreshOutput();
    chooseOutputKind("speaker");
    expect(currentOutput().key).toBe("web:AirPods Pro");
  });

  it("never tells a tool the device's name", async () => {
    route = {
      outputs: "BluetoothA2DPOutput",
      outputNames: "Sam's AirPods",
      outputLatencyMs: 150,
    };
    await refreshOutput();
    saveOutputOffset(measurement(190));
    const forTool = outputForTool();
    expect(forTool).toEqual({
      kind: "bluetooth",
      offsetMs: 190,
      guessMs: 150,
    });
    expect(JSON.stringify(forTool)).not.toContain("Sam");
    expect(forTool).not.toHaveProperty("label");
  });
});

describe("change notifications", () => {
  it("says device, maybe-device and offset, and settles after the first look", async () => {
    const heard: string[] = [];
    const stop = onOutputChange((change) => heard.push(change));
    expect(isOutputSettled()).toBe(false);
    await whenOutputSettled();
    expect(isOutputSettled()).toBe(true);
    expect(heard).toEqual([]);

    // A device came or went and nothing names it: maybe.
    await refreshOutput(true);
    expect(heard).toEqual(["maybe-device"]);

    // Now the browser names one: a change for certain.
    devices = [
      { kind: "audiooutput", label: "AirPods Pro", deviceId: "default" },
    ];
    await refreshOutput(true);
    expect(heard).toEqual(["maybe-device", "device"]);
    // The same named output again: nothing to say.
    await refreshOutput(true);
    expect(heard).toHaveLength(2);

    saveOutputOffset(measurement(180));
    forgetOutputOffset("web:AirPods Pro");
    expect(heard).toEqual(["maybe-device", "device", "offset", "offset"]);

    // The phone's guess for the same route changed: the offset tools use changed.
    route = { outputs: "Speaker", outputLatencyMs: 10 };
    await refreshOutput();
    route = { outputs: "Speaker", outputLatencyMs: 14 };
    await refreshOutput();
    expect(heard.slice(-2)).toEqual(["device", "offset"]);
    stop();
  });
});

describe("headphoneDelay: how much later a looper layer hears the loop in headphones", () => {
  const { headphoneDelay } = output;
  const airpods = {
    key: "ios:BluetoothA2DPOutput:AirPods",
    kind: "bluetooth" as const,
    label: "AirPods",
    guessMs: 180,
    identified: true,
  };
  const entry = (
    key: string,
    offsetMs: number,
    kind: "speaker" | "bluetooth" | "wired",
  ) => ({
    key,
    offsetMs,
    spreadMs: 5,
    taps: 8,
    kind,
    at: new Date().toISOString(),
  });

  it("adds nothing on the speaker, where the microphone's measurement holds the delay", () => {
    expect(
      headphoneDelay(
        0,
        0.04,
        { key: "ios:Speaker:", kind: "speaker", identified: true, guessMs: 12 },
        [],
      ),
    ).toBe(0);
    expect(
      headphoneDelay(
        0,
        0.04,
        { key: "chosen:unknown", kind: "unknown", identified: false },
        [],
      ),
    ).toBe(0);
  });

  it("uses the phone's own figure for AirPods until they are measured (Safari reports none)", () => {
    expect(headphoneDelay(0, 0, airpods, [])).toBeCloseTo(0.18);
  });

  it("doesn't believe a tiny or old browser figure over the phone's own for AirPods", () => {
    // The layer is placed by the reported figure plus this: together, the AirPods' real delay.
    expect(headphoneDelay(4 / 48_000, 0, airpods, [])).toBeCloseTo(0.18, 3);
    expect(headphoneDelay(0.03, 0, airpods, [])).toBeCloseTo(0.15);
    expect(headphoneDelay(0.2, 0, airpods, [])).toBe(0);
  });

  it("takes back a Bluetooth figure the browser still reports after the headphones are gone", () => {
    const speaker = {
      key: "ios:Speaker:",
      kind: "speaker" as const,
      identified: true,
      guessMs: 12,
    };
    expect(headphoneDelay(0.19, 0.04, speaker, [])).toBeCloseTo(-0.178);
    expect(headphoneDelay(0.03, 0.04, speaker, [])).toBe(0);
  });

  it("prefers the AirPods' tap measurement, and takes off what the browser already reports", () => {
    const stored = [entry(airpods.key, 210, "bluetooth")];
    expect(headphoneDelay(0, 0, airpods, stored)).toBeCloseTo(0.21);
    expect(headphoneDelay(0.05, 0, airpods, stored)).toBeCloseTo(0.16);
  });

  it("takes off the speaker's own delay the microphone's latency already holds, never more than that latency", () => {
    const stored = [
      entry(airpods.key, 210, "bluetooth"),
      entry("ios:Speaker:", 30, "speaker"),
    ];
    expect(headphoneDelay(0, 0.05, airpods, stored)).toBeCloseTo(0.18);
    // No microphone measurement: nothing of the speaker's is in it.
    expect(headphoneDelay(0, 0, airpods, stored)).toBeCloseTo(0.21);
  });

  it("takes nothing off for a speaker the sound check measured: its headphones already leave the microphone out", () => {
    const stored = [
      entry(airpods.key, 210, "bluetooth"),
      { ...entry("web:MacBook Pro Speakers", 30, "speaker"), totalMs: 60 },
    ];
    expect(headphoneDelay(0, 0.05, airpods, stored)).toBeCloseTo(0.21);
  });

  it("stays between 0 and half a second", () => {
    expect(
      headphoneDelay(0.3, 0, airpods, [entry(airpods.key, 100, "bluetooth")]),
    ).toBe(0);
    expect(
      headphoneDelay(Number.NaN, Number.NaN, { ...airpods, guessMs: 500 }, []),
    ).toBe(0.5);
  });
});

describe("a sound check made through the AirPods' own microphone", () => {
  // It times the hands-free profile, not the full-quality one tools play in: kept from before 28 December.
  it("isn't used; one made through the phone's microphone, or tapped, is", () => {
    const key = "ios:BluetoothA2DPOutput:AirPods";
    const base = {
      offsetMs: 60,
      spreadMs: 1,
      taps: 5,
      kind: "bluetooth",
      at: "2026-12-20T00:00:00.000Z",
    };
    const stored = (entry: object) =>
      localStorage.setItem(
        "practice-lab:output-offsets",
        JSON.stringify({ [key]: entry }),
      );
    stored({ ...base, totalMs: 80 });
    expect(output.loadOutputOffset(key)).toBeNull();
    stored({ ...base, totalMs: 80, phoneMic: true });
    expect(output.loadOutputOffset(key)).toMatchObject({ offsetMs: 60 });
    stored(base);
    expect(output.loadOutputOffset(key)).toMatchObject({ offsetMs: 60 });
  });
});
