import { afterEach, describe, expect, it, vi } from "vitest";
import {
  resetAudioSessionForTests,
  setNativeAudioSession,
} from "./audio-session";
import {
  currentOutput,
  currentOutputRoute,
  routeFromLabel,
  routeFromNative,
  wirelessFromName,
} from "./output-route";

afterEach(() => {
  resetAudioSessionForTests();
  vi.unstubAllGlobals();
});

describe("where the sound comes out", () => {
  it("reads the iPhone's route: the speaker or the earpiece is the speaker, anything else isn't", () => {
    expect(routeFromNative("Speaker")).toBe("speaker");
    expect(routeFromNative("Receiver")).toBe("speaker");
    for (const port of [
      "Headphones",
      "BluetoothA2DPOutput",
      "BluetoothHFP",
      "BluetoothLE",
      "AirPlay",
      "USBAudio",
      "LineOut",
    ])
      expect(routeFromNative(port)).toBe("headphones");
    expect(routeFromNative("Speaker, BluetoothA2DPOutput")).toBe("headphones");
    expect(routeFromNative("")).toBe("unknown");
    expect(routeFromNative(undefined)).toBe("unknown");
  });

  it("reads a browser's name for the output, and doesn't guess", () => {
    expect(routeFromLabel("Default - MacBook Pro Speakers (Built-in)")).toBe(
      "speaker",
    );
    expect(routeFromLabel("Bryan's AirPods Pro")).toBe("headphones");
    expect(routeFromLabel("External Headphones")).toBe("headphones");
    expect(routeFromLabel("Scarlett 2i2 USB")).toBe("unknown");
  });

  it("tells wireless headphones by their name (they add a delay no page can see)", () => {
    for (const name of [
      "Bryan's AirPods Pro",
      "Galaxy Buds2",
      "JBL Bluetooth",
      "Wireless Headphones",
      "BluetoothA2DPOutput",
      "BluetoothLE",
    ])
      expect(wirelessFromName(name), name).toBe(true);
    for (const name of [
      "Default - MacBook Pro Speakers (Built-in)",
      "External Headphones",
      "Headphones",
      "Speaker",
      "Scarlett 2i2 USB",
    ])
      expect(wirelessFromName(name), name).toBe(false);
  });

  it("says whether the output is wireless where it can read its name, and nothing where it can't", async () => {
    setNativeAudioSession({
      setCapturing: async () => {},
      describe: async () => ({ outputs: "BluetoothA2DPOutput" }),
    });
    expect(await currentOutput()).toEqual({
      route: "headphones",
      wireless: true,
    });
    resetAudioSessionForTests();
    vi.stubGlobal("navigator", {
      mediaDevices: {
        enumerateDevices: async () => [
          { kind: "audiooutput", deviceId: "default", label: "Speakers" },
        ],
      },
    });
    expect(await currentOutput()).toEqual({
      route: "speaker",
      wireless: false,
    });
    // No name (Safari): no answer.
    vi.stubGlobal("navigator", {
      mediaDevices: {
        enumerateDevices: async () => [
          { kind: "audiooutput", deviceId: "default", label: "" },
        ],
      },
    });
    expect(await currentOutput()).toEqual({ route: "unknown" });
  });

  it("asks the native session first, then the browser", async () => {
    setNativeAudioSession({
      setCapturing: async () => {},
      describe: async () => ({ outputs: "Speaker" }),
    });
    expect(await currentOutputRoute()).toBe("speaker");
    resetAudioSessionForTests();
    vi.stubGlobal("navigator", {
      mediaDevices: {
        enumerateDevices: async () => [
          { kind: "audioinput", deviceId: "default", label: "Mic" },
          { kind: "audiooutput", deviceId: "default", label: "AirPods" },
        ],
      },
    });
    expect(await currentOutputRoute()).toBe("headphones");
    vi.stubGlobal("navigator", {
      mediaDevices: {
        enumerateDevices: async () => {
          throw new Error("no");
        },
      },
    });
    expect(await currentOutputRoute()).toBe("unknown");
  });
});
