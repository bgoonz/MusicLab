import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  describeAudioSession,
  holdCapture,
  installCaptureTracking,
  isCapturing,
  isSessionRefusal,
  onCaptureChange,
  ownSessionChangeAt,
  preferPlayback,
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
    expect(setCapturing.mock.calls).toEqual([[false], [true], [false]]);
  });

  it("takes the iPhone app out of microphone mode on a fresh page", () => {
    // The page before this one left with its microphone on; the app still thinks it is open.
    const setCapturing = vi.fn();
    setNativeAudioSession({ setCapturing, describe: async () => ({}) });
    expect(setCapturing.mock.calls).toEqual([[false]]);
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

/**
 * The silent switch (Bryan, 15 December). Under "auto" WebKit plays the page's Web Audio as ambient
 * sound, which the switch mutes, so the page leaves "auto" at start-up and before its own sound.
 */
describe("sound through the silent switch", () => {
  it("leaves auto for playback at start-up, before any microphone", () => {
    installCaptureTracking({
      getUserMedia: vi.fn(),
    } as unknown as MediaDevices);
    expect(session.type).toBe("playback");
  });

  it("leaves auto even where the page can't open a microphone", () => {
    expect(installCaptureTracking(undefined)).toBe(false);
    expect(session.type).toBe("playback");
  });

  it("asks for playback before the page's own sound", () => {
    preferPlayback();
    expect(session.type).toBe("playback");
    // Something (WebKit, another frame) set ambient: the next sound puts playback back.
    session.type = "ambient";
    preferPlayback();
    expect(session.type).toBe("playback");
  });

  it("never takes play-and-record from an open microphone", () => {
    const release = holdCapture();
    preferPlayback();
    installCaptureTracking({
      getUserMedia: vi.fn(),
    } as unknown as MediaDevices);
    expect(session.type).toBe("play-and-record");
    release();
    expect(session.type).toBe("playback");
  });

  it("does nothing where there is no navigator.audioSession", () => {
    delete (navigator as unknown as Record<string, unknown>).audioSession;
    expect(() => preferPlayback()).not.toThrow();
  });

  it("never throws if WebKit refuses the type", () => {
    Object.defineProperty(navigator, "audioSession", {
      configurable: true,
      get: () => ({
        get type() {
          return "auto";
        },
        set type(_value: string) {
          throw new Error("refused");
        },
      }),
    });
    expect(() => preferPlayback()).not.toThrow();
  });
});

/**
 * WebKit's own rule, as a stand-in: on a page whose audioSession is "playback" (or "ambient") a
 * microphone can't open at all. The Looper hit this on 1.0 (3): its permission check opened and
 * closed the microphone, the page went back to playback, and Record was refused.
 */
function webkitDevices(track = () => new FakeTrack()) {
  const calls: string[] = [];
  const devices = {
    getUserMedia: vi.fn(async (constraints?: MediaStreamConstraints) => {
      calls.push(session.type);
      if (
        constraints?.audio &&
        (session.type === "playback" || session.type === "ambient")
      )
        throw Object.assign(
          new Error(
            "AudioSession category is not compatible with audio capture.",
          ),
          { name: "InvalidStateError" },
        );
      return fakeStream([track()]);
    }),
  };
  return { devices: devices as unknown as MediaDevices, calls };
}

describe("the page's own changes of the session (TestFlight 1.0.1 (37), Overdub)", () => {
  it("are noted when a microphone is asked for, opened and closed, and not before", async () => {
    const now = vi.spyOn(performance, "now");
    expect(ownSessionChangeAt()).toBeNull();
    now.mockReturnValue(1000);
    const { devices } = webkitDevices();
    installCaptureTracking(devices);
    preferPlayback();
    expect(ownSessionChangeAt()).toBeNull();
    const stream = await devices.getUserMedia({ audio: true });
    expect(ownSessionChangeAt()).toBe(1000);
    now.mockReturnValue(5000);
    stream.getAudioTracks()[0]!.stop();
    expect(ownSessionChangeAt()).toBe(5000);
    now.mockRestore();
  });
});

describe("opening a microphone on a page set to playback", () => {
  it("switches to play-and-record before WebKit looks, every time (the Looper's second open)", async () => {
    const { devices, calls } = webkitDevices();
    installCaptureTracking(devices);
    // The Looper's "ask permission": open and close at once.
    const asked = await devices.getUserMedia({ audio: true });
    asked.getAudioTracks()[0]!.stop();
    expect(session.type).toBe("playback");
    // Record.
    const recording = await devices.getUserMedia({ audio: true });
    expect(calls).toEqual(["play-and-record", "play-and-record"]);
    expect(isCapturing()).toBe(true);
    recording.getAudioTracks()[0]!.stop();
    expect(session.type).toBe("playback");
  });

  it("goes back to playback when the open fails and nothing else is listening", async () => {
    const refused = {
      getUserMedia: vi.fn(async () => {
        throw Object.assign(new Error("denied"), { name: "NotAllowedError" });
      }),
    } as unknown as MediaDevices;
    session.type = "playback";
    installCaptureTracking(refused);
    await expect(refused.getUserMedia({ audio: true })).rejects.toThrow(
      "denied",
    );
    expect(session.type).toBe("playback");
    expect(isCapturing()).toBe(false);
  });

  it("stays play-and-record when the open fails but another microphone is open", async () => {
    const release = holdCapture();
    const refused = {
      getUserMedia: vi.fn(async () => {
        throw Object.assign(new Error("busy"), { name: "NotReadableError" });
      }),
    } as unknown as MediaDevices;
    installCaptureTracking(refused);
    await expect(refused.getUserMedia({ audio: true })).rejects.toThrow("busy");
    expect(session.type).toBe("play-and-record");
    release();
  });

  it("tries once more if something set playback in between, then gives up with WebKit's error", async () => {
    let flips = 1;
    const { devices } = webkitDevices();
    const inner = devices.getUserMedia;
    (devices as unknown as { getUserMedia: unknown }).getUserMedia = async (
      constraints?: MediaStreamConstraints,
    ) => {
      // Another frame resets the category just as the call goes out.
      if (flips-- > 0) session.type = "playback";
      return inner(constraints);
    };
    installCaptureTracking(devices);
    await expect(devices.getUserMedia({ audio: true })).resolves.toBeTruthy();

    flips = 2;
    await expect(devices.getUserMedia({ audio: true })).rejects.toThrow(
      /AudioSession category/,
    );
  });

  it("leaves a camera-only request alone", async () => {
    const { devices, calls } = webkitDevices();
    session.type = "playback";
    installCaptureTracking(devices);
    await devices.getUserMedia({ video: true });
    expect(calls).toEqual(["playback"]);
  });

  it("knows WebKit's refusal by its words, whatever its name", () => {
    expect(
      isSessionRefusal(
        Object.assign(
          new Error(
            "AudioSession category is not compatible with audio capture.",
          ),
          { name: "NotAllowedError" },
        ),
      ),
    ).toBe(true);
    expect(isSessionRefusal(new Error("Permission denied"))).toBe(false);
    expect(isSessionRefusal(null)).toBe(false);
  });
});
