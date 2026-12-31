import { describe, expect, it } from "vitest";
import {
  displayName,
  toRoom,
  transcriptText,
  transcriptVtt,
  tuneOpus,
  type TranscriptSegment,
} from "./live";

const segment = (
  id: string,
  speakerName: string,
  text: string,
  at: number,
): TranscriptSegment => ({
  id,
  speakerId: speakerName.toLowerCase(),
  speakerName,
  text,
  at,
});

describe("toRoom", () => {
  const stored = {
    id: "r",
    title: "Lesson",
    hostId: "h",
    hostName: "Ana",
    guestId: "g",
    guestName: "Ben",
    hostSession: "s1",
    guestSession: null,
    offer: { key: "s1:s2", sdp: "v=0" },
    answer: null,
    status: "open",
    createdAt: 5,
    endedAt: null,
    recordingBy: null,
  };

  it("reads a room the app wrote as it is, without its expiry", () => {
    expect(toRoom("r", { ...stored, expiresAt: {} })).toEqual(stored);
  });

  it("counts one past its 30 days as ended, and says which of the two it is", () => {
    const at = (ms: number) => ({ toMillis: () => Date.now() + ms });
    expect(toRoom("r", { ...stored, expiresAt: at(60_000) })).toEqual(stored);
    const past = { ...stored, expiresAt: at(-1) };
    expect(toRoom("r", past)).toMatchObject({ status: "ended", expired: true });
    expect(toRoom("r", { ...past, status: "ended" }).expired).toBeUndefined();
  });

  it("leaves out what a page couldn't draw", () => {
    const odd = { a: 1 };
    const room = toRoom("r", {
      ...stored,
      title: odd,
      hostName: odd,
      guestName: odd,
      hostSession: odd,
      guestSession: odd,
      offer: "x",
      answer: odd,
      status: odd,
      createdAt: odd,
      endedAt: odd,
      recordingBy: odd,
    });
    expect(room).toEqual({
      ...stored,
      title: "Live lesson",
      hostName: "Musician",
      guestName: null,
      hostSession: null,
      offer: null,
      status: "ended",
      createdAt: 0,
    });
  });

  it("reads a name back as this account writes it", () => {
    const name = `${"x".repeat(79)}  Ana\n`;
    const written = displayName({ name });
    expect(toRoom("r", { ...stored, hostName: written }).hostName).toBe(
      written,
    );
    expect(displayName({ name: "Ana  B\n" })).toBe("Ana B");
  });
});

describe("transcriptText", () => {
  it("orders phrases by time and joins a speaker's consecutive phrases", () => {
    const text = transcriptText([
      segment("c", "Sam", "from the low B flat?", 3000),
      segment("a", "Ana", "let's look at B flat major", 1000),
      segment("b", "Ana", "two octaves", 2000),
      segment("d", "Ana", "yes", 4000),
    ]);
    expect(text).toBe(
      "Ana: let's look at B flat major two octaves\nSam: from the low B flat?\nAna: yes",
    );
  });

  it("keeps two people with the same name apart, the first without a number", () => {
    const ana = segment("a", "Musician", "play it slower", 1000);
    const sam = {
      ...segment("b", "Musician", "like this?", 2000),
      speakerId: "s",
    };
    expect(transcriptText([ana, sam])).toBe(
      "Musician: play it slower\nMusician 2: like this?",
    );
  });

  it("skips empty phrases and cuts to the limit with a note", () => {
    const text = transcriptText(
      [segment("a", "Ana", "   ", 1), segment("b", "Ana", "x".repeat(200), 2)],
      100,
    );
    expect(text.length).toBeLessThanOrEqual(100);
    expect(text).toMatch(/didn't fit/);
  });
});

describe("transcriptVtt", () => {
  it("writes voiced cues timed from the first phrase", () => {
    const vtt = transcriptVtt([
      segment("a", "Ana", "hello", 10_000),
      segment("b", "Sam", "hi", 12_500),
    ]);
    expect(vtt.startsWith("WEBVTT")).toBe(true);
    expect(vtt).toContain("<v Ana>hello");
    expect(vtt).toContain("00:00:00.000 --> 00:00:02.500\n<v Sam>hi");
  });
});

describe("tuneOpus", () => {
  const sdp = [
    "v=0",
    "m=audio 9 UDP/TLS/RTP/SAVPF 111 0",
    "a=rtpmap:111 opus/48000/2",
    "a=fmtp:111 minptime=10;useinbandfec=1",
    "a=rtpmap:0 PCMU/8000",
    "",
  ].join("\r\n");

  it("asks for stereo at the given bitrate and keeps existing parameters", () => {
    const tuned = tuneOpus(sdp, 192);
    expect(tuned).toContain(
      "a=fmtp:111 minptime=10;useinbandfec=1;stereo=1;sprop-stereo=1;maxaveragebitrate=192000;maxplaybackrate=48000;usedtx=0",
    );
    expect(tuned.split("\r\n")).toHaveLength(sdp.split("\r\n").length);
  });

  it("adds an fmtp line when there is none", () => {
    const tuned = tuneOpus(
      sdp.replace("a=fmtp:111 minptime=10;useinbandfec=1\r\n", ""),
    );
    expect(tuned).toContain(
      "a=rtpmap:111 opus/48000/2\r\na=fmtp:111 stereo=1;",
    );
  });

  it("leaves SDP without Opus alone", () => {
    const plain = "v=0\r\nm=audio 9 RTP/AVP 0\r\na=rtpmap:0 PCMU/8000\r\n";
    expect(tuneOpus(plain)).toBe(plain);
  });
});
