import { describe, expect, it } from "vitest";
import {
  builtInMicId,
  isBuiltInMic,
  isHeadphoneMic,
  openDefaultInput,
  phoneMicInstead,
} from "./phone-mic";

const input = (deviceId: string, label: string) => ({
  kind: "audioinput" as MediaDeviceKind,
  deviceId,
  label,
});

describe("which input is the headphones' and which the phone's", () => {
  it("names headphone microphones", () => {
    for (const label of [
      "AirPods Pro",
      "Headset Microphone",
      "Default - AirPods Max (Bluetooth)",
      "External Microphone",
      "Default - External Microphone",
      "Bose QC Hands-Free",
      "Galaxy Buds2",
    ])
      expect(isHeadphoneMic(label), label).toBe(true);
    for (const label of [
      "iPhone Microphone",
      "MacBook Pro Microphone (Built-in)",
      "Scarlett 2i2 USB",
      "",
    ])
      expect(isHeadphoneMic(label), label).toBe(false);
  });

  it("names the device's own microphone, never an interface or a headset", () => {
    expect(isBuiltInMic("iPhone Microphone")).toBe(true);
    expect(isBuiltInMic("iPad Microphone")).toBe(true);
    expect(isBuiltInMic("MacBook Air Microphone (Built-in)")).toBe(true);
    expect(isBuiltInMic("Scarlett 2i2 USB")).toBe(false);
    expect(isBuiltInMic("AirPods Pro")).toBe(false);
  });
});

describe("phoneMicInstead", () => {
  it("picks the iPhone's microphone when the headset's is the default (Safari lists the default first)", () => {
    expect(
      phoneMicInstead([
        input("h", "Headset Microphone"),
        input("i", "iPhone Microphone"),
      ]),
    ).toBe("i");
    expect(
      phoneMicInstead([
        input("a", "AirPods Pro"),
        input("i", "iPhone Microphone"),
      ]),
    ).toBe("i");
  });

  it("reads Chrome's default entry and skips its stand-ins", () => {
    expect(
      phoneMicInstead([
        input("default", "Default - AirPods Pro (Bluetooth)"),
        input(
          "communications",
          "Communications - MacBook Pro Microphone (Built-in)",
        ),
        input("m", "MacBook Pro Microphone (Built-in)"),
        input("a", "AirPods Pro (Bluetooth)"),
      ]),
    ).toBe("m");
  });

  it("leaves the default alone when it isn't a headset's, or nothing is named", () => {
    expect(
      phoneMicInstead([
        input("i", "iPhone Microphone"),
        input("h", "Headset Microphone"),
      ]),
    ).toBeNull();
    expect(
      phoneMicInstead([
        input("s", "Scarlett 2i2 USB"),
        input("m", "MacBook Pro Microphone"),
      ]),
    ).toBeNull();
    expect(phoneMicInstead([input("x", ""), input("y", "")])).toBeNull();
    expect(phoneMicInstead([input("a", "AirPods Pro")])).toBeNull();
    expect(builtInMicId([])).toBeNull();
  });
});

describe("openDefaultInput", () => {
  type Opened = { audio: MediaTrackConstraints; stopped: boolean };
  function fakeEnv(
    labels: Record<string, string>,
    list: () => ReturnType<typeof input>[],
    fail: string[] = [],
  ) {
    const opened: Opened[] = [];
    return {
      opened,
      env: {
        async open(audio: MediaTrackConstraints) {
          const id =
            (audio.deviceId as { exact?: string } | undefined)?.exact ?? "";
          if (fail.includes(id)) throw new Error(`can't open ${id}`);
          const record: Opened = { audio, stopped: false };
          opened.push(record);
          const track = {
            label: labels[id] ?? "",
            stop: () => (record.stopped = true),
          };
          return {
            getAudioTracks: () => [track],
            getTracks: () => [track],
            id,
          } as unknown as MediaStream;
        },
        list: async () => list(),
      },
    };
  }
  const audio = (deviceId?: string): MediaTrackConstraints =>
    deviceId ? { deviceId: { exact: deviceId } } : {};
  const idOf = (stream: MediaStream) =>
    (stream as unknown as { id: string }).id;

  it("opens the phone's microphone straight away when the names are known", async () => {
    const { env, opened } = fakeEnv({}, () => [
      input("h", "Headset Microphone"),
      input("i", "iPhone Microphone"),
    ]);
    expect(idOf(await openDefaultInput(env, audio))).toBe("i");
    expect(opened).toHaveLength(1);
  });

  it("before names are known: opens the default, sees it is the headset's, and reopens on the phone's", async () => {
    let allowed = false;
    const { env, opened } = fakeEnv(
      { "": "Headset Microphone", i: "iPhone Microphone" },
      () =>
        allowed
          ? [input("h", "Headset Microphone"), input("i", "iPhone Microphone")]
          : [input("h", ""), input("i", "")],
    );
    const open = env.open;
    env.open = async (constraints) => {
      const stream = await open(constraints);
      allowed = true;
      return stream;
    };
    expect(idOf(await openDefaultInput(env, audio))).toBe("i");
    expect(opened.map((o) => o.stopped)).toEqual([true, false]);
  });

  it("keeps the default when it is already the phone's, or there is no built-in one", async () => {
    const one = fakeEnv({ "": "iPhone Microphone" }, () => [
      input("i", "iPhone Microphone"),
    ]);
    expect(idOf(await openDefaultInput(one.env, audio))).toBe("");
    const usb = fakeEnv({ "": "Headset Microphone" }, () => [
      input("h", "Headset Microphone"),
    ]);
    expect(idOf(await openDefaultInput(usb.env, audio))).toBe("");
    expect(usb.opened).toHaveLength(1);
  });

  it("falls back to the default when the phone's microphone won't open, and passes on the default's own error", async () => {
    const stale = fakeEnv(
      {},
      () => [input("h", "Headset Microphone"), input("i", "iPhone Microphone")],
      ["i"],
    );
    expect(idOf(await openDefaultInput(stale.env, audio))).toBe("");
    const refused = fakeEnv({}, () => [], [""]);
    await expect(openDefaultInput(refused.env, audio)).rejects.toThrow(
      "can't open",
    );
  });

  it("works where the device list can't be read", async () => {
    const { env } = fakeEnv({ "": "Headset Microphone" }, () => {
      throw new Error("no list");
    });
    expect(idOf(await openDefaultInput(env, audio))).toBe("");
  });
});
