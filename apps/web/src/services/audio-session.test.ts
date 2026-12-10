import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  describeAudioSession,
  holdCapture,
  installCaptureTracking,
  isCapturing,
  onCaptureChange,
  resetAudioSessionForTests,
  setNativeAudioSession,
  trackStream,
} from "./audio-session";

class FakeTrack extends EventTarget {
  kind = "audio";
  stopped = 0;
  stop() {
    this.stopped += 1;
  }
}

const fakeStream = (tracks: FakeTrack[]) =>
  ({
    getAudioTracks: () => tracks,
    getTracks: () => tracks,
  }) as unknown as MediaStream;

let session: { type: string };

beforeEach(() => {
  resetAudioSessionForTests();
  session = { type: "auto" };
  Object.defineProperty(navigator, "audioSession", {
    configurable: true,
    get: () => session,
  });
});

afterEach(() => {
  delete (navigator as unknown as Record<string, unknown>).audioSession;
});

describe("which microphones are open on the page", () => {
  it("asks for play-and-record while one is open and playback after", () => {
    const release = holdCapture();
    expect(isCapturing()).toBe(true);
    expect(session.type).toBe("play-and-record");
    release();
    expect(isCapturing()).toBe(false);
    expect(session.type).toBe("playback");
  });

  it("counts several and stays play-and-record until the last closes", () => {
    const changes: boolean[] = [];
    onCaptureChange((on) => changes.push(on));
    const tool = holdCapture();
    const tuner = holdCapture();
    tool();
    expect(session.type).toBe("play-and-record");
    tuner();
    expect(changes).toEqual([true, false]);
  });

  it("releases once however often the release is called", () => {
    const first = holdCapture();
    const second = holdCapture();
    first();
    first();
    expect(isCapturing()).toBe(true);
    second();
    expect(isCapturing()).toBe(false);
  });

  it("follows a stream until every audio track has stopped or ended", () => {
    const a = new FakeTrack();
    const b = new FakeTrack();
    trackStream(fakeStream([a, b]));
    expect(isCapturing()).toBe(true);
    a.stop();
    expect(a.stopped).toBe(1);
    expect(isCapturing()).toBe(true);
    b.dispatchEvent(new Event("ended"));
    expect(isCapturing()).toBe(false);
    b.stop(); // stopping after it ended doesn't count twice
    expect(isCapturing()).toBe(false);
  });

  it("ignores a stream without audio (a camera)", () => {
    trackStream(fakeStream([]));
    expect(isCapturing()).toBe(false);
  });

  it("counts every getUserMedia on the page once it's installed, only once", async () => {
    const track = new FakeTrack();
    const getUserMedia = vi.fn(async () => fakeStream([track]));
    const devices = { getUserMedia } as unknown as MediaDevices;
    installCaptureTracking(devices);
    installCaptureTracking(devices);
    const stream = await devices.getUserMedia({ audio: true });
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(isCapturing()).toBe(true);
    stream.getAudioTracks()[0]!.stop();
    expect(isCapturing()).toBe(false);
  });

  it("wraps the prototype, so a fresh mediaDevices object (iPhone WebKit) is counted too", async () => {
    const track = new FakeTrack();
    class Devices {
      getUserMedia(_constraints?: MediaStreamConstraints) {
        return Promise.resolve(fakeStream([track]));
      }
    }
    expect(
      installCaptureTracking(new Devices() as unknown as MediaDevices),
    ).toBe(true);
    // What WebKit hands out later: another object of the same kind, nothing set on it.
    const later = new Devices() as unknown as MediaDevices;
    expect(Object.prototype.hasOwnProperty.call(later, "getUserMedia")).toBe(
      false,
    );
    await later.getUserMedia({ audio: true });
    expect(isCapturing()).toBe(true);
    track.stop();
    expect(isCapturing()).toBe(false);
    expect(installCaptureTracking(later)).toBe(true);
  });

  it("passes a refusal through untouched and counts nothing", async () => {
    const refused = new DOMException("denied", "NotAllowedError");
    const devices = {
      getUserMedia: vi.fn(async () => {
        throw refused;
      }),
    } as unknown as MediaDevices;
    installCaptureTracking(devices);
    await expect(devices.getUserMedia({ audio: true })).rejects.toBe(refused);
    expect(isCapturing()).toBe(false);
  });

  it("leaves a page without getUserMedia alone", () => {
    expect(() => installCaptureTracking(undefined)).not.toThrow();
    expect(() => installCaptureTracking({} as MediaDevices)).not.toThrow();
  });

  it("tells the native app (iPhone) when listening starts and stops", () => {
    const setCapturing = vi.fn();
    setNativeAudioSession({ setCapturing, describe: async () => ({}) });
    const release = holdCapture();
    release();
    expect(setCapturing.mock.calls).toEqual([[true], [false]]);
  });

  it("tells a native app that arrives late about a microphone already open", () => {
    const release = holdCapture();
    const setCapturing = vi.fn();
    setNativeAudioSession({ setCapturing, describe: async () => ({}) });
    expect(setCapturing).toHaveBeenCalledWith(true);
    release();
  });

  it("never lets a failing native side or listener stop the microphone", () => {
    setNativeAudioSession({
      setCapturing: () => Promise.reject(new Error("no")),
      describe: async () => ({}),
    });
    onCaptureChange(() => {
      throw new Error("listener");
    });
    const changes: boolean[] = [];
    onCaptureChange((on) => changes.push(on));
    expect(() => holdCapture()()).not.toThrow();
    expect(changes).toEqual([true, false]);
  });

  it("works where there is no navigator.audioSession", () => {
    delete (navigator as unknown as Record<string, unknown>).audioSession;
    expect(() => holdCapture()()).not.toThrow();
  });

  it("describes the session for the calibration details", async () => {
    setNativeAudioSession({
      setCapturing: () => {},
      describe: async () => ({
        category: "PlayAndRecord",
        mode: "Measurement",
      }),
    });
    const release = holdCapture();
    expect(await describeAudioSession()).toEqual({
      pageSession: "play-and-record",
      microphonesOpen: 1,
      category: "PlayAndRecord",
      mode: "Measurement",
    });
    release();
    setNativeAudioSession({
      setCapturing: () => {},
      describe: () => Promise.reject(new Error("gone")),
    });
    expect((await describeAudioSession()).native).toMatch(/unavailable/);
  });
});
