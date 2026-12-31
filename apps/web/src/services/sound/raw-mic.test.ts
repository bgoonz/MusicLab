import { afterEach, describe, expect, it, vi } from "vitest";
import { audioConstraints } from "../../live/mic-and-camera/open-media";
import {
  NO_MICROPHONE,
  addWorklet,
  isNoMicrophone,
  mediaDevicesOrThrow,
  rawAudio,
  stopTracks,
} from "./raw-mic";
import { inputConstraints } from "./record-input";

const RAW = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
};

afterEach(() => vi.unstubAllGlobals());

describe("one raw microphone", () => {
  it("turns off all three kinds of voice processing", () => {
    expect(rawAudio()).toEqual(RAW);
    expect(rawAudio({ channelCount: { ideal: 2 } })).toEqual({
      ...RAW,
      channelCount: { ideal: 2 },
    });
  });

  it("is what takes, the looper and live lessons in music mode ask for", () => {
    expect(inputConstraints(undefined, 0)).toEqual({
      ...RAW,
      channelCount: { ideal: 2 },
    });
    expect(inputConstraints("dev", 4)).toEqual({
      ...RAW,
      channelCount: { ideal: 4 },
      deviceId: { exact: "dev" },
    });
    expect(audioConstraints(true)).toEqual({
      ...RAW,
      channelCount: { ideal: 2 },
      sampleRate: { ideal: 48_000 },
    });
    // Speech mode keeps the browser's processing.
    expect(audioConstraints(false)).toEqual({
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    });
  });

  it("explains a browser that can't ask for the microphone in one sentence", () => {
    vi.stubGlobal("navigator", {});
    expect(() => mediaDevicesOrThrow()).toThrow(NO_MICROPHONE);
    expect(NO_MICROPHONE).toBe("This browser can't use the microphone here.");
    expect(isNoMicrophone(new Error(NO_MICROPHONE))).toBe(true);
    expect(isNoMicrophone(new Error("Permission denied"))).toBe(false);
  });

  it("stops every track, and accepts no stream", () => {
    const stop = vi.fn();
    stopTracks({
      getTracks: () => [{ stop }, { stop }],
    } as unknown as MediaStream);
    expect(stop).toHaveBeenCalledTimes(2);
    expect(() => stopTracks(null)).not.toThrow();
  });
});

describe("addWorklet", () => {
  it("loads the source from a blob URL and revokes it, even when loading fails", async () => {
    const revoke = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:worklet");
    const addModule = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("bad"));
    const context = {
      audioWorklet: { addModule },
    } as unknown as BaseAudioContext;
    await addWorklet(context, "registerProcessor('x', class {})");
    expect(addModule).toHaveBeenCalledWith("blob:worklet");
    await expect(addWorklet(context, "oops")).rejects.toThrow("bad");
    expect(revoke).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });
});
