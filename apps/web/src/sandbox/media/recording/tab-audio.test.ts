import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TabCaptureError,
  startTabRecording,
  tabAudioSupport,
} from "./tab-audio";

const fn = () => {};

describe("tabAudioSupport", () => {
  it("is a computer's Chromium only", () => {
    const chrome = {
      brands: [{ brand: "Google Chrome" }, { brand: "Chromium" }],
    };
    expect(
      tabAudioSupport({ getDisplayMedia: fn, userAgentData: chrome }),
    ).toBe(true);
    expect(
      tabAudioSupport({
        getDisplayMedia: fn,
        userAgentData: { ...chrome, mobile: true },
      }),
    ).toBe(false);
    expect(tabAudioSupport({ userAgentData: chrome })).toBe(false);
    expect(
      tabAudioSupport({
        getDisplayMedia: fn,
        userAgentData: chrome,
        native: true,
      }),
    ).toBe(false);
    // Safari and Firefox have getDisplayMedia, but share no tab sound.
    expect(
      tabAudioSupport({
        getDisplayMedia: fn,
        userAgent:
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
      }),
    ).toBe(false);
    expect(
      tabAudioSupport({
        getDisplayMedia: fn,
        userAgent:
          "Mozilla/5.0 (Macintosh; rv:133.0) Gecko/20100101 Firefox/133.0",
      }),
    ).toBe(false);
    expect(
      tabAudioSupport({
        getDisplayMedia: fn,
        userAgent:
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      }),
    ).toBe(true);
  });
});

describe("startTabRecording", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("says why it didn't start: refused, no sound shared, no recorder", async () => {
    vi.stubGlobal(
      "MediaRecorder",
      Object.assign(function () {}, { isTypeSupported: () => true }),
    );
    const refused = startTabRecording({
      getDisplayMedia: async () => {
        throw new DOMException("no", "NotAllowedError");
      },
    });
    await expect(refused).rejects.toMatchObject({ problem: "refused" });
    let stopped = 0;
    const track = { stop: () => stopped++ };
    const silent = startTabRecording({
      getDisplayMedia: async () =>
        ({
          getAudioTracks: () => [],
          getVideoTracks: () => [track],
          getTracks: () => [track],
        }) as unknown as MediaStream,
    });
    await expect(silent).rejects.toBeInstanceOf(TabCaptureError);
    await expect(silent).rejects.toMatchObject({ problem: "no-audio" });
    expect(stopped).toBe(1);
    vi.stubGlobal("MediaRecorder", undefined);
    await expect(
      startTabRecording({ getDisplayMedia: async () => ({}) as MediaStream }),
    ).rejects.toMatchObject({ problem: "unsupported" });
  });
});
