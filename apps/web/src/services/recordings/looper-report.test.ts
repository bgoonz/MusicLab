import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
});
vi.mock("../sound/audio-session", () => ({
  onCaptureChange: () => () => {},
  describeAudioSession: async () => ({
    category: "PlayAndRecord",
    outputs: "BluetoothA2DPOutput",
    outputNames: "Someone's AirPods",
    outputLatencyMs: 172.5,
  }),
}));
const { reportPhoneSound } = await import("../sound/phone-sound");
const { followMic, hasLooperReport, looperReportText, noteLooper } =
  await import("./looper-report");

const listed = [
  { kind: "audioinput" as const, label: "iPhone Microphone", deviceId: "i" },
  { kind: "audioinput" as const, label: "Someone's AirPods", deviceId: "a" },
];
function fakeTrack() {
  const target = new EventTarget() as EventTarget & { label: string };
  target.label = "iPhone Microphone";
  return Object.assign(target, {
    muted: false,
    getSettings: () => ({ sampleRate: 48_000, channelCount: 1 }),
  });
}
const context = {
  sampleRate: 48_000,
  state: "running",
  baseLatency: 0.003,
  outputLatency: 0.0001,
  currentTime: 12,
} as AudioContext;

beforeEach(() => {
  store.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("the Looper sound report", () => {
  it("follows a microphone: what was asked for, what answered, the change after, and no names", async () => {
    expect(hasLooperReport()).toBe(false);
    const track = fakeTrack();
    const stop = followMic(
      context,
      track as unknown as MediaStreamTrack,
      { deviceId: { exact: "i" } },
      listed,
      181.6,
    );
    await vi.advanceTimersByTimeAsync(400);
    track.label = "Someone's AirPods";
    track.dispatchEvent(new Event("configurationchange"));
    reportPhoneSound({ kind: "route", lost: false });
    await vi.advanceTimersByTimeAsync(1_500);
    stop();
    await vi.advanceTimersByTimeAsync(0);
    // Nothing more once the microphone is closed.
    track.dispatchEvent(new Event("configurationchange"));
    await vi.advanceTimersByTimeAsync(2_000);
    const text = looperReportText("Practice Lab Music 1.0.2 (44), iOS");
    const lines = text.split("\n").slice(2);
    expect(lines.map((line) => /^\S+ ([^{]+) \{/.exec(line)?.[1])).toEqual([
      "mic open",
      "mic changed",
      "phone",
      "mic later",
      "mic close",
    ]);
    expect(lines[0]).toContain('"listed":["built-in","headphones"]');
    expect(lines[0]).toContain('"asked":"built-in"');
    expect(lines[0]).toContain('"mic":"built-in"');
    expect(lines[0]).toContain('"outputLatencyMs":172.5');
    expect(lines[0]).toContain('"outputMs":0.1');
    expect(lines[1]).toContain('"mic":"headphones"');
    expect(text).toContain("1.0.2 (44)");
    expect(text).not.toContain("Someone");
  });

  it("keeps the last lines only, and never throws where nothing can be stored", () => {
    for (let i = 0; i < 200; i++) noteLooper("count-in", { i });
    expect(looperReportText().split("\n")).toHaveLength(162);
    expect(looperReportText()).toContain('{"i":199}');
    vi.stubGlobal("localStorage", undefined);
    expect(() => noteLooper("count-in", {})).not.toThrow();
  });
});
