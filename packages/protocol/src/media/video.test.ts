import { describe, expect, it } from "vitest";
import {
  MediaControlSchema,
  MediaOfferSchema,
  audioStateOf,
  type MediaState,
} from "./media";
import { VideoSchema, facebookVideoHref, readVideoLink } from "./video";

const source = (link: string) => {
  const result = readVideoLink(link);
  return result.ok ? result.source : result.error;
};

describe("readVideoLink", () => {
  it("reads YouTube links and IDs", () => {
    expect(source("https://youtu.be/M7lc1UVf-VE?si=x")).toEqual({
      provider: "youtube",
      id: "M7lc1UVf-VE",
    });
    expect(source("M7lc1UVf-VE")).toEqual({
      provider: "youtube",
      id: "M7lc1UVf-VE",
    });
  });

  // Bryan's iPhone (10 December): a Shorts link with si= from the YouTube app's Share › Copy link.
  it("reads every YouTube link form a phone or browser copies", () => {
    const id = "dQw4w9WgXcQ";
    for (const link of [
      `https://youtube.com/shorts/${id}?si=AbCdEfGhIjKlMnOp`,
      `https://www.youtube.com/shorts/${id}?feature=share`,
      `https://m.youtube.com/shorts/${id}`,
      `youtube.com/shorts/${id}`,
      `https://youtu.be/${id}?si=xyz&t=42`,
      `https://www.youtube.com/watch?v=${id}&t=1m30s&si=abc`,
      `https://www.youtube.com/watch?app=desktop&v=${id}`,
      `https://m.youtube.com/watch?v=${id}&feature=youtu.be`,
      `https://music.youtube.com/watch?v=${id}&list=RD`,
      `https://www.youtube.com/live/${id}?si=abc`,
      `https://www.youtube.com/embed/${id}?start=30`,
      `https://www.youtube-nocookie.com/embed/${id}`,
      `https://www.youtube.com/v/${id}`,
      `http://www.youtube.com/watch?v=${id}`,
      `  https://youtu.be/${id}  `,
      `https://youtu.be/${id}\n`,
      // Words a share sheet copies around the link.
      `Check out this solo! https://youtu.be/${id}?si=abc`,
      `https://www.youtube.com/shorts/${id} via the YouTube app`,
    ])
      expect(source(link), link).toEqual({ provider: "youtube", id });
    // Not one video: a search, a channel, a playlist, a look-alike host.
    for (const link of [
      "https://www.youtube.com/results?search_query=solo",
      "https://www.youtube.com/@someone",
      "https://www.youtube.com/playlist?list=PL123",
      `https://youtube.com.example/watch?v=${id}`,
      `https://www.youtube.com/shorts/${id}x`,
      "Check out this solo! no link here",
    ])
      expect(readVideoLink(link).ok, link).toBe(false);
  });

  it("reads TikTok video links", () => {
    const id = "6718335390845095173";
    for (const link of [
      `https://www.tiktok.com/@scout2015/video/${id}?is_from_webapp=1`,
      `https://www.tiktok.com/embed/v2/${id}`,
      `https://www.tiktok.com/player/v1/${id}`,
      `https://m.tiktok.com/v/${id}.html`,
      `tiktok.com/@scout2015/video/${id}`,
    ])
      expect(source(link)).toEqual({ provider: "tiktok", id });
    expect(source("https://vm.tiktok.com/ZMabc123/")).toMatch(/short link/);
    expect(source("https://www.tiktok.com/@scout2015")).toMatch(
      /one TikTok video/,
    );
  });

  it("reads Instagram posts and reels", () => {
    expect(
      source("https://www.instagram.com/reel/C1a2B3c4D5e/?igsh=abc"),
    ).toEqual({ provider: "instagram", id: "C1a2B3c4D5e", kind: "reel" });
    expect(source("https://instagram.com/reels/C1a2B3c4D5e/")).toEqual({
      provider: "instagram",
      id: "C1a2B3c4D5e",
      kind: "reel",
    });
    expect(source("https://www.instagram.com/p/C1a2B3c4D5e/")).toEqual({
      provider: "instagram",
      id: "C1a2B3c4D5e",
      kind: "p",
    });
    expect(
      source("https://www.instagram.com/someone/reel/C1a2B3c4D5e/"),
    ).toEqual({ provider: "instagram", id: "C1a2B3c4D5e", kind: "reel" });
    expect(source("https://www.instagram.com/someone/")).toMatch(
      /one Instagram post/,
    );
  });

  it("reads Facebook videos, watch links and reels", () => {
    expect(
      source("https://www.facebook.com/facebook/videos/10153231379946729/"),
    ).toEqual({
      provider: "facebook",
      id: "10153231379946729",
      owner: "facebook",
      kind: "video",
    });
    expect(
      source(
        "https://www.facebook.com/somepage/videos/a-title/10153231379946729",
      ),
    ).toEqual({
      provider: "facebook",
      id: "10153231379946729",
      owner: "somepage",
      kind: "video",
    });
    expect(source("https://m.facebook.com/watch/?v=10153231379946729")).toEqual(
      { provider: "facebook", id: "10153231379946729", kind: "watch" },
    );
    expect(source("https://www.facebook.com/reel/1234567890123")).toEqual({
      provider: "facebook",
      id: "1234567890123",
      kind: "reel",
    });
    expect(source("https://fb.watch/abcDEF/")).toMatch(/short link/);
    expect(source("https://www.facebook.com/share/v/abc123/")).toMatch(
      /short link/,
    );
  });

  it("refuses look-alike hosts and other sites", () => {
    expect(
      source("https://tiktok.com.example/@a/video/6718335390845095173"),
    ).toMatch(/YouTube, TikTok/);
    expect(
      source("https://evil.example/www.instagram.com/reel/C1a2B3c4D5e/"),
    ).toMatch(/YouTube, TikTok/);
    expect(source("https://user@www.facebook.com/reel/1234567890123")).toMatch(
      /isn't a video/,
    );
    expect(readVideoLink("javascript:alert(1)").ok).toBe(false);
    expect(source("")).toMatch(/Paste a link/);
  });

  it("builds Facebook's canonical address", () => {
    expect(
      facebookVideoHref({
        provider: "facebook",
        id: "123456",
        owner: "page",
        kind: "video",
      }),
    ).toBe("https://www.facebook.com/page/videos/123456/");
    expect(
      facebookVideoHref({ provider: "facebook", id: "123456", kind: "watch" }),
    ).toBe("https://www.facebook.com/watch/?v=123456");
    expect(
      facebookVideoHref({ provider: "facebook", id: "123456", kind: "reel" }),
    ).toBe("https://www.facebook.com/reel/123456/");
  });

  it("validates passages", () => {
    const video = { source: { provider: "tiktok", id: "6718335390845095173" } };
    expect(
      VideoSchema.safeParse({ ...video, start: 3, end: 9, loop: true, gap: 2 })
        .success,
    ).toBe(true);
    expect(VideoSchema.safeParse({ ...video, start: 9, end: 3 }).success).toBe(
      false,
    );
    expect(VideoSchema.safeParse({ ...video, gap: 11 }).success).toBe(false);
    expect(
      VideoSchema.safeParse({
        source: {
          provider: "facebook",
          id: "1234567",
          owner: "a/b",
          kind: "video",
        },
      }).success,
    ).toBe(false);
  });
});

describe("media schemas", () => {
  it("accepts the practice options and refuses out-of-range ones", () => {
    expect(
      MediaOfferSchema.safeParse({
        kind: "video",
        transpose: -2,
        focus: "low",
        gap: 2,
        trainer: { from: 0.6, to: 1, step: 0.05 },
        mirror: true,
      }).success,
    ).toBe(true);
    expect(MediaOfferSchema.safeParse({ transpose: 13 }).success).toBe(false);
    expect(
      MediaOfferSchema.safeParse({ trainer: { from: 1, to: 0.5, step: 0.05 } })
        .success,
    ).toBe(false);
    expect(
      MediaControlSchema.safeParse({ action: "rate", rate: 0.5 }).success,
    ).toBe(true);
    expect(
      MediaControlSchema.safeParse({ action: "transpose", semitones: 1.5 })
        .success,
    ).toBe(false);
    expect(
      MediaControlSchema.safeParse({ action: "trainer", trainer: null })
        .success,
    ).toBe(true);
  });

  it("gives older lab.audio tools only the audio fields", () => {
    const state: MediaState = {
      loaded: true,
      duration: 10,
      time: 1,
      playing: true,
      rate: 1,
      start: 0,
      end: 10,
      loop: true,
      kind: "video",
      transpose: 2,
      focus: "low",
      gap: 1,
      trainer: null,
      mirror: true,
      passes: 3,
      markers: [{ id: "a", time: 1, name: "Intro" }],
    };
    expect(audioStateOf(state)).toEqual({
      loaded: true,
      duration: 10,
      time: 1,
      playing: true,
      rate: 1,
      start: 0,
      end: 10,
      loop: true,
    });
  });
});
