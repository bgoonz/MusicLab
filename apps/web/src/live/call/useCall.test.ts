import { beforeEach, expect, it, vi } from "vitest";
import { mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));

import { useCall } from "./useCall";

const track = (kind: "audio" | "video", deviceId = "built-in") => ({
  kind,
  enabled: true,
  readyState: "live",
  stop: () => {},
  addEventListener: () => {},
  getSettings: () => ({ deviceId }),
});
type Track = ReturnType<typeof track>;

class FakeStream {
  tracks: Track[];
  constructor(tracks: Track[]) {
    this.tracks = [...tracks];
  }
  getTracks() {
    return this.tracks;
  }
  getAudioTracks() {
    return this.tracks.filter((t) => t.kind === "audio");
  }
  getVideoTracks() {
    return this.tracks.filter((t) => t.kind === "video");
  }
  addTrack(added: Track) {
    this.tracks.push(added);
  }
  removeTrack(gone: Track) {
    this.tracks = this.tracks.filter((t) => t !== gone);
  }
}

/** Each getUserMedia call, answered by the test. */
let asked: { open: (stream: FakeStream) => void; fail: (e: Error) => void }[];
let active: boolean;
let music: boolean;
let startWith: { mic: boolean; camera: boolean } | undefined;
/** The microphones plugged in, and what the page does when that changes. */
let mics: string[];
let devicesChanged: () => unknown;

beforeEach(() => {
  asked = [];
  active = true;
  music = true;
  startWith = undefined;
  mics = ["built-in"];
  vi.stubGlobal("MediaStream", FakeStream);
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: () =>
        new Promise((open, fail) => asked.push({ open, fail })),
      getDisplayMedia: async () => new FakeStream([track("video", "screen")]),
      enumerateDevices: async () =>
        mics.map((deviceId) => ({
          kind: "audioinput",
          deviceId,
          label: "Mic",
        })),
      addEventListener: (_: string, changed: () => unknown) => {
        devicesChanged = changed;
      },
      removeEventListener: () => {},
    },
  });
  vi.stubGlobal("window", {
    addEventListener: () => {},
    removeEventListener: () => {},
  });
});

const join = () =>
  mount(() =>
    useCall({
      db: {} as never,
      room: null,
      role: null,
      uid: "u1",
      session: "s1",
      music,
      active,
      startWith,
    }),
  );
const stream = () => new FakeStream([track("audio"), track("video")]);

it("muting while the microphone is still opening keeps it muted", async () => {
  const call = join();
  call.result.toggleMic();
  await call.settle();
  const opened = stream();
  asked[0]!.open(opened);
  await call.settle();
  expect(call.result.micOn).toBe(false);
  expect(opened.getAudioTracks()[0]!.enabled).toBe(false);
});

it("rejoining after muting and turning the camera off keeps both off", async () => {
  const call = join();
  asked[0]!.open(stream());
  await call.settle();
  call.result.toggleMic();
  call.result.toggleCamera();
  active = false;
  call.render();
  active = true;
  call.render();
  const again = stream();
  asked[1]!.open(again);
  await call.settle();
  expect(call.result).toMatchObject({ micOn: false, cameraOn: false });
  expect(again.tracks.map((t) => t.enabled)).toEqual([false, false]);
});

it("a page back in the call with both off opens them off, and either can go on", async () => {
  startWith = { mic: false, camera: false };
  const call = join();
  expect(call.result).toMatchObject({ micOn: false, cameraOn: false });
  const opened = stream();
  asked[0]!.open(opened);
  await call.settle();
  expect(call.result).toMatchObject({ micOn: false, cameraOn: false });
  expect(opened.tracks.map((t) => t.enabled)).toEqual([false, false]);
  call.result.toggleCamera();
  await call.settle();
  expect(call.result).toMatchObject({ cameraOn: true, cameraWanted: true });
  expect(opened.tracks.map((t) => t.enabled)).toEqual([false, true]);
});

it("a camera that was only missing is on once a rejoin finds one", async () => {
  const call = join();
  asked[0]!.open(new FakeStream([track("audio")]));
  await call.settle();
  expect(call.result.cameraOn).toBe(false);
  // Not turned off by them, so a reload would try it again.
  expect(call.result.cameraWanted).toBe(true);
  active = false;
  call.render();
  active = true;
  call.render();
  const again = stream();
  asked[1]!.open(again);
  await call.settle();
  expect(call.result.cameraOn).toBe(true);
  expect(again.getVideoTracks()[0]!.enabled).toBe(true);
});

it("a microphone error goes away once another one opens", async () => {
  const call = join();
  asked[0]!.open(stream());
  await call.settle();
  call.result.setAudioInput("broken");
  asked[1]!.fail(new Error("no"));
  await call.settle();
  asked[2]!.fail(new Error("no"));
  await call.settle();
  expect(call.result.mediaError).toContain("Couldn't open that microphone");
  call.result.setAudioInput("good");
  asked[3]!.open(new FakeStream([track("audio")]));
  await call.settle();
  expect(call.result.mediaError).toBe("");
});

it("music mode switched while the microphone is opening still switches it", async () => {
  const call = join();
  music = false;
  call.render();
  asked[0]!.open(stream());
  await call.settle();
  expect(asked).toHaveLength(2);
});

it("a camera turned off while the screen is shared leaves the screen on", async () => {
  const call = join();
  const opened = stream();
  const camera = opened.getVideoTracks()[0]!;
  asked[0]!.open(opened);
  await call.settle();
  await call.result.toggleShare();
  await call.settle();
  call.result.toggleCamera();
  await call.settle();
  const shown = call.result.local!.getVideoTracks()[0]!;
  expect(shown.getSettings().deviceId).toBe("screen");
  expect(shown.enabled).toBe(true);
  expect(camera.enabled).toBe(false);
});

it("Camera on opens a camera when the lesson started without one", async () => {
  const call = join();
  asked[0]!.open(new FakeStream([track("audio")]));
  await call.settle();
  call.result.toggleCamera();
  expect(asked).toHaveLength(2);
  asked[1]!.open(new FakeStream([track("video")]));
  await call.settle();
  expect(call.result.cameraOn).toBe(true);
  expect(call.result.local!.getVideoTracks()[0]!.enabled).toBe(true);
});

it("goes back to the chosen microphone when it is plugged in again", async () => {
  mics = ["built-in", "interface"];
  const call = join();
  asked[0]!.open(stream());
  await call.settle();
  call.result.setAudioInput("interface");
  asked[1]!.open(new FakeStream([track("audio", "built-in")]));
  await call.settle();
  mics = ["built-in"];
  await devicesChanged();
  expect(asked).toHaveLength(2);
  mics = ["built-in", "interface"];
  const changed = devicesChanged();
  await call.settle();
  expect(asked).toHaveLength(3);
  asked[2]!.open(new FakeStream([track("audio", "interface")]));
  await changed;
  await call.settle();
  expect(call.result.local!.getAudioTracks()[0]!.getSettings().deviceId).toBe(
    "interface",
  );
});

it("a camera and microphone that couldn't be opened can be tried again, by the button or another device", async () => {
  const call = join();
  const blocked = Object.assign(new Error("Permission denied"), {
    name: "NotAllowedError",
  });
  // Every way of opening them is refused.
  const refuseAll = async (from: number) => {
    for (let i = from; i < from + 6; i++) {
      asked[i]?.fail(blocked);
      await call.settle();
    }
  };
  await refuseAll(0);
  expect(call.result.mediaFailed).toBe(true);
  expect(call.result.mediaError).toContain("was blocked");
  let before = asked.length;
  call.result.retryMedia();
  await call.settle();
  expect(asked.length).toBeGreaterThan(before);
  await refuseAll(before);
  expect(call.result.mediaFailed).toBe(true);
  before = asked.length;
  call.result.setAudioInput("interface");
  await call.settle();
  asked[before]!.open(stream());
  await call.settle();
  expect(call.result).toMatchObject({ mediaFailed: false, mediaError: "" });
  expect(call.result.local!.getAudioTracks()).toHaveLength(1);
});

it("says what to do about a microphone in the app's words, not the browser's", async () => {
  const call = join();
  asked[0]!.open(stream());
  await call.settle();
  call.result.setAudioInput("busy");
  for (const i of [1, 2]) {
    asked[i]!.fail(
      Object.assign(new Error("Could not start audio source"), {
        name: "NotReadableError",
      }),
    );
    await call.settle();
  }
  expect(call.result.mediaError).toContain("busy in another app");
  expect(call.result.mediaError).not.toContain("audio source");
  // The lesson still has its first microphone.
  expect(call.result.mediaFailed).toBe(false);
});

it("a screen that couldn't be shared isn't mentioned once one is", async () => {
  const call = join();
  asked[0]!.open(stream());
  await call.settle();
  const media = navigator.mediaDevices;
  const share = media.getDisplayMedia;
  media.getDisplayMedia = () => Promise.reject(new Error("Invalid state"));
  await call.result.toggleShare();
  await call.settle();
  expect(call.result.mediaError).toMatch(/^Couldn't share the screen\. /);
  media.getDisplayMedia = share;
  await call.result.toggleShare();
  await call.settle();
  expect(call.result.sharing).toBe(true);
  expect(call.result.mediaError).toBe("");
});

const ids = (call: ReturnType<typeof join>) =>
  call.result.local!.getTracks().map((t) => t.getSettings().deviceId);

it("uses the microphone and camera chosen last, whichever opens first", async () => {
  const call = join();
  asked[0]!.open(stream());
  await call.settle();
  call.result.setAudioInput("mic A");
  call.result.setAudioInput("mic B");
  call.result.setVideoInput("camera A");
  call.result.setVideoInput("camera B");
  asked[2]!.open(new FakeStream([track("audio", "mic B")]));
  asked[4]!.open(new FakeStream([track("video", "camera B")]));
  await call.settle();
  const late = track("audio", "mic A");
  late.stop = vi.fn();
  asked[1]!.open(new FakeStream([late]));
  // One that can't be opened doesn't bring the default camera instead.
  asked[3]!.fail(new Error("no"));
  await call.settle();
  expect(ids(call)).toEqual(["mic B", "camera B"]);
  expect(late.stop).toHaveBeenCalled();
  expect(asked).toHaveLength(5);
  expect(call.result.mediaError).toBe("");
});

it("opens what was chosen while the call was still opening its devices", async () => {
  const call = join();
  call.result.setAudioInput("interface");
  call.result.setVideoInput("webcam");
  asked[0]!.open(stream());
  await call.settle();
  expect(asked).toHaveLength(3);
  asked[1]!.open(new FakeStream([track("audio", "interface")]));
  asked[2]!.open(new FakeStream([track("video", "webcam")]));
  await call.settle();
  expect(ids(call)).toEqual(["interface", "webcam"]);
});

it("says it is starting while it joins or rejoins, and Ended once it ended or was left", async () => {
  active = false;
  const call = join();
  await call.settle();
  expect(call.result.status).toBe("ended");
  active = true;
  call.render();
  await call.settle();
  expect(call.result.status).toBe("starting");
  // Leave hangs up first; the page says so a moment later.
  call.result.hangUp();
  await call.settle();
  expect(call.result.status).toBe("ended");
  active = false;
  call.render();
  expect(call.result.status).toBe("ended");
  active = true;
  call.render();
  expect(call.result.status).toBe("starting");
});
