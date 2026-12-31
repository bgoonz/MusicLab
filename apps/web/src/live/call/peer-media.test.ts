import { beforeEach, expect, it, vi } from "vitest";
import { addMedia, sendVideo, withTrack } from "./peer-media";

type Track = { kind: "audio" | "video"; id: string };
class FakeStream {
  constructor(readonly tracks: Track[]) {}
  getTracks() {
    return this.tracks;
  }
  getVideoTracks() {
    return this.tracks.filter((t) => t.kind === "video");
  }
}
const audio: Track = { kind: "audio", id: "a" };
const video: Track = { kind: "video", id: "v" };
const streamOf = (...tracks: Track[]) =>
  new FakeStream(tracks) as unknown as MediaStream;

beforeEach(() => {
  vi.stubGlobal("MediaStream", FakeStream);
});

function fakePeer() {
  const said: string[] = [];
  return {
    said,
    peer: {
      addTrack: (t: Track) => said.push(`send ${t.kind}`),
      addTransceiver: (kind: string, init: RTCRtpTransceiverInit) =>
        said.push(`${init.direction} ${kind}`),
    } as unknown as RTCPeerConnection,
  };
}

it("a host without a camera still asks for the guest's picture", () => {
  const host = fakePeer();
  addMedia(host.peer, streamOf(audio), "host");
  expect(host.said).toEqual(["send audio", "recvonly video"]);
  const withCamera = fakePeer();
  addMedia(withCamera.peer, streamOf(audio, video), "host");
  expect(withCamera.said).toEqual(["send audio", "send video"]);
  // The guest answers with the places the host's offer has.
  const guest = fakePeer();
  addMedia(guest.peer, streamOf(audio), "guest");
  expect(guest.said).toEqual(["send audio"]);
});

function videoWay(direction: RTCRtpTransceiverDirection, named = true) {
  const way = {
    direction,
    receiver: { track: { kind: "video" } },
    sender: {
      replaceTrack: vi.fn(async () => {}),
      ...(named ? { setStreams: vi.fn() } : {}),
    },
  };
  const peer = { getTransceivers: () => [way] } as unknown as RTCPeerConnection;
  return { way, peer };
}
const picture = video as unknown as MediaStreamTrack;

it("a first camera opens the way, in the sound's stream, and says a new offer is needed", async () => {
  const { way, peer } = videoWay("recvonly");
  const sound = streamOf(audio);
  expect(await sendVideo(peer, sound, picture)).toBe(true);
  expect(way.direction).toBe("sendrecv");
  expect(way.sender.replaceTrack).toHaveBeenCalledWith(picture);
  expect(way.sender.setStreams).toHaveBeenCalledWith(sound);
});

it("another camera only takes the place of the one before", async () => {
  for (const direction of ["sendrecv", "sendonly"] as const) {
    const { way, peer } = videoWay(direction);
    expect(await sendVideo(peer, streamOf(audio), picture)).toBe(false);
    expect(way.sender.replaceTrack).toHaveBeenCalledWith(picture);
    expect(way.direction).toBe(direction);
  }
});

it("sends no picture it can't tie to the sound", async () => {
  const { way, peer } = videoWay("recvonly", false);
  expect(await sendVideo(peer, streamOf(audio), picture)).toBe(false);
  expect(way.sender.replaceTrack).not.toHaveBeenCalled();
});

it("keeps the sound when a picture arrives without a stream", () => {
  const event = { track: video, streams: [] } as unknown as RTCTrackEvent;
  expect(withTrack(streamOf(audio), event).getTracks()).toEqual([video, audio]);
  const both = streamOf(audio, video);
  expect(withTrack(streamOf(audio), { ...event, streams: [both] })).toBe(both);
});
