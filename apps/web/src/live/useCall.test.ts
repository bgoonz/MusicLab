import { beforeEach, expect, it, vi } from "vitest";
import { mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));

import { useCall } from "./useCall";

const track = (kind: "audio" | "video") => ({
  kind,
  enabled: true,
  stop: () => {},
  addEventListener: () => {},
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

beforeEach(() => {
  asked = [];
  active = true;
  vi.stubGlobal("MediaStream", FakeStream);
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: () =>
        new Promise((open, fail) => asked.push({ open, fail })),
      enumerateDevices: async () => [],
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
      music: true,
      active,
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

it("a camera that was only missing is on once a rejoin finds one", async () => {
  const call = join();
  asked[0]!.open(new FakeStream([track("audio")]));
  await call.settle();
  expect(call.result.cameraOn).toBe(false);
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
