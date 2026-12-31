import { afterEach, expect, it, vi } from "vitest";
import {
  DEFAULT_RECORD_INPUT,
  listRecordInputs,
  openRecordInput,
} from "./record-input";

afterEach(() => vi.unstubAllGlobals());

/** AirPods as the default input beside the computer's own microphone. */
function devices(channelCount = 1) {
  const opened: { id: unknown; stopped: boolean; pull(): void }[] = [];
  vi.stubGlobal("navigator", {
    mediaDevices: {
      enumerateDevices: async () => [
        { kind: "audioinput", deviceId: "air", label: "AirPods Pro" },
        {
          kind: "audioinput",
          deviceId: "mac",
          label: "MacBook Pro Microphone (Built-in)",
        },
      ],
      getUserMedia: async ({ audio }: { audio: MediaTrackConstraints }) => {
        const id =
          (audio.deviceId as { exact?: string } | undefined)?.exact ?? "air";
        const track = {
          id,
          stopped: false,
          /** The cable comes out: the browser ends the track. */
          pull: () => {},
          addEventListener(type: string, heard: () => void) {
            if (type === "ended") track.pull = heard;
          },
          label: id === "air" ? "AirPods Pro" : "MacBook Pro Microphone",
          getSettings: () => ({ channelCount, deviceId: id }),
          stop() {
            track.stopped = true;
          },
        };
        opened.push(track);
        return { getTracks: () => [track], getAudioTracks: () => [track] };
      },
    },
  });
  return opened;
}

it("records with the computer's own microphone when the default is the headphones'", async () => {
  const opened = devices();
  const input = await openRecordInput(DEFAULT_RECORD_INPUT);
  const open = opened.filter((track) => !track.stopped);
  expect(open.map((track) => track.id)).toEqual(["mac"]);
  input.stop();
  expect(opened.every((track) => track.stopped)).toBe(true);
});

it("asks for the inputs' names without leaving a microphone open", async () => {
  const opened = devices();
  await listRecordInputs(true);
  expect(opened.at(-1)!.id).toBe("mac");
  expect(opened.every((track) => track.stopped)).toBe(true);
});

it("lets the microphone go when its sound can't be routed", async () => {
  const opened = devices(2);
  const close = vi.fn(async () => {});
  vi.stubGlobal(
    "AudioContext",
    class {
      state = "running";
      sampleRate = 48_000;
      destination = {};
      close = close;
      async resume() {}
      createMediaStreamSource() {
        throw new Error("sample rates differ");
      }
    },
  );
  await expect(openRecordInput(DEFAULT_RECORD_INPUT)).rejects.toThrow(
    /sample rates/,
  );
  expect(opened.every((track) => track.stopped)).toBe(true);
  expect(close).toHaveBeenCalledTimes(1);
});

it("ends what a two-channel interface records when it is pulled out", async () => {
  const opened = devices(2);
  const mixed = { stopped: false, stop: () => void (mixed.stopped = true) };
  const node = () => ({ gain: {}, connect() {} });
  vi.stubGlobal(
    "AudioContext",
    class {
      async resume() {}
      async close() {}
      createMediaStreamSource = node;
      createGain = node;
      createChannelSplitter = node;
      createMediaStreamDestination = () => ({
        stream: { getTracks: () => [mixed] },
      });
    },
  );
  await openRecordInput(DEFAULT_RECORD_INPUT);
  expect(mixed.stopped).toBe(false);
  opened.find((track) => !track.stopped)!.pull();
  expect(mixed.stopped).toBe(true);
});
