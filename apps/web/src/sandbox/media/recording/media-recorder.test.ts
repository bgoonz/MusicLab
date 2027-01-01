import { afterEach, expect, it, vi } from "vitest";
import {
  recordingStarter,
  startRecording,
  type Recording,
} from "./media-recorder";

afterEach(() => vi.unstubAllGlobals());

/** A recording that opens when the musician answers the browser's prompt (`allow`). */
function prompt() {
  const recording = { cancel: vi.fn() } as unknown as Recording;
  let allow = () => {};
  const start = vi.fn(
    () =>
      new Promise<Recording>((resolve) => {
        allow = () => resolve(recording);
      }),
  );
  return { recording, start, allow: () => allow() };
}

it("throws the recording away when Stop came while the browser was asking", async () => {
  const { recording, start, allow } = prompt();
  const starter = recordingStarter(start);
  const begun = starter.begin();
  starter.stop();
  allow();
  expect(await begun).toBeNull();
  expect(recording.cancel).toHaveBeenCalledTimes(1);
  // That Stop doesn't touch the next recording.
  const again = starter.begin();
  allow();
  expect(await again).toBe(recording);
});

it("asks once for two presses, and keeps a recording wanted again after Stop", async () => {
  const { recording, start, allow } = prompt();
  const starter = recordingStarter(start);
  const begun = starter.begin();
  starter.stop();
  expect(await starter.begin()).toBeNull();
  allow();
  expect(await begun).toBe(recording);
  expect(start).toHaveBeenCalledTimes(1);
  expect(recording.cancel).not.toHaveBeenCalled();
});

it("records with the computer's own microphone, and lets it go when recording can't start", async () => {
  const opened: { id: string; stopped: boolean }[] = [];
  vi.stubGlobal("navigator", {
    mediaDevices: {
      enumerateDevices: async () => [
        { kind: "audioinput", deviceId: "air", label: "AirPods Pro" },
        { kind: "audioinput", deviceId: "mac", label: "MacBook Microphone" },
      ],
      getUserMedia: async ({ audio }: { audio: MediaTrackConstraints }) => {
        const id =
          (audio.deviceId as { exact?: string } | undefined)?.exact ?? "air";
        const track = {
          id,
          stopped: false,
          label: id === "air" ? "AirPods Pro" : "MacBook Microphone",
          getSettings: () => ({ deviceId: id }),
          stop() {
            track.stopped = true;
          },
        };
        opened.push(track);
        return { getTracks: () => [track], getAudioTracks: () => [track] };
      },
    },
  });
  vi.stubGlobal(
    "MediaRecorder",
    class {
      static isTypeSupported = () => true;
      state = "inactive";
      start() {
        throw new Error("can't start");
      }
    },
  );
  await expect(startRecording()).rejects.toThrow("can't start");
  expect(opened.at(-1)!.id).toBe("mac");
  expect(opened.every((track) => track.stopped)).toBe(true);
});
