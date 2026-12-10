import { afterEach, describe, expect, it, vi } from "vitest";
import {
  resetAudioSessionForTests,
  setNativeAudioSession,
} from "./audio-session";
import {
  currentOutputRoute,
  routeFromLabel,
  routeFromNative,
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
