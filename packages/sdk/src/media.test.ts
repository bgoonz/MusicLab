import { describe, expect, it } from "vitest";
import type { InputEvent, MediaState, VideoState } from "@practice-lab/protocol";
import { createMedia } from "./media";
import { createVideo } from "./video";

function setup<T>(create: typeof createMedia | typeof createVideo, allowed = true) {
  const requests: [string, unknown][] = [];
  let listener: (event: InputEvent) => void = () => {};
  const api = create(allowed, async (method, params) => { requests.push([method, params]); }, (l) => { listener = l; }) as T;
  return { api, requests, emit: (event: InputEvent) => listener(event) };
}

describe("lab.media", () => {
  it("offers the player and sends validated controls", async () => {
    const { api, requests } = setup<ReturnType<typeof createMedia>>(createMedia);
    await api.offer({ kind: "video", loop: true, trainer: { from: 0.7, to: 1, step: 0.05 } });
    await api.setTranspose(-3);
    await api.setFocus("low");
    await api.setMirror(true);
    expect(requests).toEqual([
      ["media.player", { action: "show", offer: { kind: "video", loop: true, trainer: { from: 0.7, to: 1, step: 0.05 } } }],
      ["media.control", { action: "transpose", semitones: -3 }],
      ["media.control", { action: "focus", focus: "low" }],
      ["media.control", { action: "mirror", mirror: true }],
    ]);
    await expect(api.setTranspose(20)).rejects.toThrow(/transpose -12 to 12/);
    await expect(api.offer({ trainer: { from: 1, to: 0.5, step: 0.1 } })).rejects.toThrow(RangeError);
  });

  it("keeps the player's state and peaks, and tells listeners", () => {
    const { api, emit } = setup<ReturnType<typeof createMedia>>(createMedia);
    const seen: number[] = [];
    api.onChange((s) => seen.push(s.passes));
    const state: MediaState = {
      loaded: true, name: "lesson.mp4", duration: 60, time: 1.5, playing: true, rate: 0.75, start: 0, end: 60, loop: true,
      kind: "video", transpose: 0, focus: "full", gap: 0, trainer: null, mirror: false, passes: 2,
    };
    emit({ kind: "media", state: { ...state, peaks: [0.2, 0.8] } });
    emit({ kind: "media", state: { ...state, passes: 3 } });
    emit({ kind: "audio", state: { loaded: false, duration: 0, time: 0, playing: false, rate: 1, start: 0, end: 0, loop: false } });
    expect(api.state.kind).toBe("video");
    expect(api.state.passes).toBe(3);
    expect(api.peaks).toEqual([0.2, 0.8]);
    expect(seen).toEqual([2, 3]);
  });

  it("refuses without the permission", async () => {
    const { api } = setup<ReturnType<typeof createMedia>>(createMedia, false);
    await expect(api.play()).rejects.toThrow(/"media"/);
  });
});

describe("lab.video", () => {
  it("reads links and says what each site allows", () => {
    const { api } = setup<ReturnType<typeof createVideo>>(createVideo);
    const tiktok = api.read("https://www.tiktok.com/@a/video/6718335390845095173");
    expect(tiktok).toMatchObject({ ok: true, provider: "tiktok", name: "TikTok", capabilities: { loop: true, rate: false } });
    expect(api.read("https://www.instagram.com/reel/C1a2B3c4D5e/")).toMatchObject({ ok: true, capabilities: { control: false } });
    expect(api.read("https://example.com/x")).toMatchObject({ ok: false });
  });

  it("offers a video and sends controls", async () => {
    const { api, requests } = setup<ReturnType<typeof createVideo>>(createVideo);
    const info = await api.show("https://www.facebook.com/reel/1234567890123", { start: 4, end: 12, loop: true, gap: 1 });
    expect(info.provider).toBe("facebook");
    expect(api.provider).toBe("facebook");
    expect(api.state).toMatchObject({ provider: "facebook", loaded: false, start: 4, end: 12, loop: true, gap: 1 });
    await api.setRange(5, null);
    await api.play();
    expect(requests).toEqual([
      ["video.player", { action: "show", video: { start: 4, end: 12, loop: true, gap: 1, source: { provider: "facebook", id: "1234567890123", kind: "reel" } } }],
      ["video.control", { action: "range", start: 5, end: null }],
      ["video.control", { action: "play" }],
    ]);
    await expect(api.show("https://vm.tiktok.com/abc/")).rejects.toThrow(/short link/);
    await expect(api.show("M7lc1UVf-VE", { start: 9, end: 2 })).rejects.toThrow(RangeError);
  });

  it("hears the player's state", () => {
    const { api, emit } = setup<ReturnType<typeof createVideo>>(createVideo);
    const passes: number[] = [];
    api.onChange((s) => passes.push(s.passes));
    const state: VideoState = { provider: "tiktok", loaded: true, playing: true, time: 3, duration: 30, rate: 1, start: 2, end: 8, loop: true, gap: 0, passes: 4 };
    emit({ kind: "video", state });
    expect(api.state.passes).toBe(4);
    expect(passes).toEqual([4]);
  });

  it("refuses without the permission", async () => {
    const { api } = setup<ReturnType<typeof createVideo>>(createVideo, false);
    await expect(api.show("M7lc1UVf-VE")).rejects.toThrow(/"video"/);
  });
});
