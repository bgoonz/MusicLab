import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const { setOffer } = vi.hoisted(() => ({ setOffer: vi.fn(async () => {}) }));
vi.mock("../../services/lessons/live", () => ({
  addSignal: async () => {},
  clearSignals: async () => {},
  setAnswer: async () => {},
  setOffer,
  tuneOpus: (sdp: string) => sdp,
  watchSignals: () => () => {},
}));

import { useCall } from "./useCall";

/** The host's side of a call, with a connection the test plays the other end of. */
class FakeChannel {
  readyState = "connecting";
  sent: unknown[] = [];
  onopen = () => {};
  #hear: (event: { data: string }) => void = () => {};
  addEventListener(_: string, hear: (event: { data: string }) => void) {
    this.#hear = hear;
  }
  send(text: string) {
    this.sent.push(JSON.parse(text));
  }
  open() {
    this.readyState = "open";
    this.onopen();
  }
  say(message: unknown) {
    this.#hear({ data: JSON.stringify(message) });
  }
}
class FakePeer {
  signalingState = "stable";
  connectionState = "new";
  remoteDescription: unknown = null;
  onconnectionstatechange = () => {};
  ondatachannel: (event: { channel: FakeChannel }) => void = () => {};
  dc = new FakeChannel();
  addTrack() {}
  addTransceiver() {}
  close() {}
  getTransceivers() {
    return [];
  }
  getSenders() {
    return [];
  }
  getReceivers() {
    return [];
  }
  createDataChannel() {
    return this.dc;
  }
  async createOffer() {
    return { sdp: `offer ${setOffer.mock.calls.length + 1}` };
  }
  async createAnswer() {
    return { sdp: "answer" };
  }
  async setLocalDescription() {
    this.signalingState = "have-local-offer";
  }
  async setRemoteDescription(answer: unknown) {
    this.remoteDescription = answer;
    this.signalingState = "stable";
  }
}

let peers: FakePeer[];
let role: "host" | "guest";
let active: boolean;
let lastWords: Promise<void>;
let room: Record<string, unknown>;

beforeEach(() => {
  peers = [];
  role = "host";
  active = true;
  lastWords = Promise.resolve();
  setOffer.mockClear();
  room = { id: "r1", hostSession: "h1", guestSession: "g1" };
  vi.stubGlobal(
    "RTCPeerConnection",
    class extends FakePeer {
      constructor() {
        super();
        peers.push(this);
      }
    },
  );
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: async () => ({
        getTracks: () => [],
        getAudioTracks: () => [],
        getVideoTracks: () => [],
      }),
      enumerateDevices: async () => [],
    },
  });
  vi.stubGlobal("window", {
    addEventListener: () => {},
    removeEventListener: () => {},
  });
});
afterEach(() => vi.useRealTimers());

async function hosting() {
  const call = mount(() =>
    useCall({
      onEnding: () => lastWords,
      db: {} as never,
      room: room as never,
      role,
      uid: "u1",
      session: role === "host" ? "h1" : "g1",
      music: true,
      active,
    }),
  );
  await call.settle();
  return call;
}
type Call = Awaited<ReturnType<typeof hosting>>;

async function answered(call: Call) {
  room = { ...room, answer: { key: "h1:g1", sdp: "answer" } };
  call.render();
  await call.settle();
  peers[0]!.connectionState = "connected";
  peers[0]!.onconnectionstatechange();
  peers[0]!.dc.open();
  await call.settle();
}

it("says goodbye however the call ends here, not only by Leave", async () => {
  const call = await hosting();
  await answered(call);
  active = false;
  call.render();
  await call.settle();
  expect(peers[0]!.dc.sent).toEqual([{ t: "bye" }]);
});

it("makes a new offer on the same connection when the guest has a picture to send", async () => {
  const call = await hosting();
  await answered(call);
  expect(setOffer).toHaveBeenCalledTimes(1);
  peers[0]!.dc.say({ t: "offer" });
  await call.settle();
  expect(setOffer).toHaveBeenLastCalledWith(expect.anything(), "r1", {
    key: "h1:g1",
    sdp: "offer 2",
  });
  expect(peers).toHaveLength(1);
  expect(call.result.status).toBe("connected");
});

it("waits for the guest's last words before the lesson ends, but not for long", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout"], shouldAdvanceTime: true });
  const call = await hosting();
  await answered(call);
  let done = 0;
  const ask = () => void call.result.askLastWords().then(() => done++);
  ask();
  await call.settle();
  expect(peers[0]!.dc.sent).toEqual([{ t: "ending" }]);
  expect(done).toBe(0);
  peers[0]!.dc.say({ t: "ready-to-end" });
  await call.settle();
  expect(done).toBe(1);
  // An older page never answers.
  ask();
  await call.settle();
  expect(done).toBe(1);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(done).toBe(2);
});

it("a guest answers the host's End once the last words are sent", async () => {
  let sent = () => {};
  lastWords = new Promise((resolve) => (sent = resolve));
  role = "guest";
  room = { ...room, offer: { key: "h1:g1", sdp: "offer" } };
  const call = await hosting();
  const { dc } = peers[0]!;
  peers[0]!.ondatachannel({ channel: dc });
  dc.open();
  dc.say({ t: "ending" });
  await call.settle();
  expect(dc.sent).toEqual([]);
  sent();
  await call.settle();
  expect(dc.sent).toEqual([{ t: "ready-to-end" }]);
});

it("a guest who left gave the seat back: the host waits for them", async () => {
  const call = await hosting();
  await answered(call);
  room = { ...room, guestSession: null };
  call.render();
  await call.settle();
  expect(call.result.status).toBe("left");
});

it("a guest who doesn't answer isn't 'connecting' for ever", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout"], shouldAdvanceTime: true });
  const call = await hosting();
  expect(call.result.status).toBe("connecting");
  vi.advanceTimersByTime(12_000);
  await call.settle();
  expect(call.result.status).toBe("waiting");
});
