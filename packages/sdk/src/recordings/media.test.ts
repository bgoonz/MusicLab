import { describe, expect, it } from "vitest";
import type {
  InputEvent,
  MediaState,
  VideoState,
} from "@practice-lab/protocol";
import { createMedia } from "./media";
import { createVideo } from "./video";

function setup<T>(
  create: typeof createMedia | typeof createVideo,
  allowed = true,
) {
  const requests: [string, unknown][] = [];
  let listener: (event: InputEvent) => void = () => {};
  const api = create(
    allowed,
    async (method, params) => {
      requests.push([method, params]);
    },
    (l) => {
      listener = l;
    },
  ) as T;
  return { api, requests, emit: (event: InputEvent) => listener(event) };
}

describe("lab.media", () => {
  it("offers the player and sends validated controls", async () => {
    const { api, requests } =
      setup<ReturnType<typeof createMedia>>(createMedia);
    await api.offer({
      kind: "video",
      loop: true,
      trainer: { from: 0.7, to: 1, step: 0.05 },
    });
    await api.setTranspose(-3);
    await api.setFocus("low");
    await api.setMirror(true);
    expect(requests).toEqual([
      [
        "media.player",
        {
          action: "show",
          offer: {
            kind: "video",
            loop: true,
            trainer: { from: 0.7, to: 1, step: 0.05 },
          },
        },
      ],
      ["media.control", { action: "transpose", semitones: -3 }],
      ["media.control", { action: "focus", focus: "low" }],
      ["media.control", { action: "mirror", mirror: true }],
    ]);
    await expect(api.setTranspose(20)).rejects.toThrow(/transpose -12 to 12/);
    await expect(
      api.offer({ trainer: { from: 1, to: 0.5, step: 0.1 } }),
    ).rejects.toThrow(RangeError);
  });

  it("hears later that instruments can be written apart, and tells listeners", () => {
    const { api, emit } = setup<ReturnType<typeof createMedia>>(createMedia);
    const seen: boolean[] = [];
    api.onChange(() => seen.push(api.canHearParts));
    expect(api.canHearParts).toBe(false);
    emit({ kind: "media-parts" });
    expect(api.canHearParts).toBe(true);
    expect(seen).toEqual([true]);
    expect(api.notesBy).toBe("MuScriptor (Kyutai, Mirelo)");
    emit({ kind: "media-parts", notesBy: "MuScriptor and Dettato" });
    expect(api.notesBy).toBe("MuScriptor and Dettato");
    // A piano alone only once the app says that too.
    expect(api.canHearPiano).toBe(false);
    emit({ kind: "media-parts", piano: true });
    expect(api.canHearPiano).toBe(true);
    const barred = setup<ReturnType<typeof createMedia>>(createMedia, false);
    barred.emit({ kind: "media-parts", piano: true });
    expect(barred.api.canHearParts).toBe(false);
    expect(barred.api.canHearPiano).toBe(false);
  });

  it("keeps the player's state and peaks, and tells listeners", () => {
    const { api, emit } = setup<ReturnType<typeof createMedia>>(createMedia);
    const seen: number[] = [];
    api.onChange((s) => seen.push(s.passes));
    const state: MediaState = {
      loaded: true,
      name: "lesson.mp4",
      duration: 60,
      time: 1.5,
      playing: true,
      rate: 0.75,
      start: 0,
      end: 60,
      loop: true,
      kind: "video",
      transpose: 0,
      focus: "full",
      gap: 0,
      trainer: null,
      mirror: false,
      passes: 2,
      markers: [],
    };
    emit({ kind: "media", state: { ...state, peaks: [0.2, 0.8] } });
    emit({ kind: "media", state: { ...state, passes: 3 } });
    emit({
      kind: "audio",
      state: {
        loaded: false,
        duration: 0,
        time: 0,
        playing: false,
        rate: 1,
        start: 0,
        end: 0,
        loop: false,
      },
    });
    expect(api.state.kind).toBe("video");
    expect(api.state.passes).toBe(3);
    expect(api.peaks).toEqual([0.2, 0.8]);
    expect(seen).toEqual([2, 3]);
  });

  it("adds, renames, removes and loops between markers", async () => {
    const { api, requests, emit } =
      setup<ReturnType<typeof createMedia>>(createMedia);
    emit({
      kind: "media",
      state: {
        loaded: true,
        duration: 60,
        time: 12.5,
        playing: false,
        rate: 1,
        start: 0,
        end: 60,
        loop: false,
        kind: "audio",
        transpose: 0,
        focus: "full",
        gap: 0,
        trainer: null,
        mirror: false,
        passes: 0,
        markers: [{ id: "intro", time: 0, name: "Intro" }],
      },
    });
    expect(api.markers).toEqual([{ id: "intro", time: 0, name: "Intro" }]);
    expect(Object.isFrozen(api.markers[0])).toBe(true);
    const verse = await api.addMarker("Verse");
    expect(verse).toMatchObject({ time: 12.5, name: "Verse" });
    expect(verse.id).toMatch(/^m[A-Za-z0-9]+$/);
    const solo = await api.addMarker({ time: 40 });
    expect(solo.name).toBe("Marker 2");
    await api.renameMarker(solo, "Solo");
    await api.loopBetween(verse, "Solo");
    await api.loopBetween("intro");
    await api.removeMarker("Intro");
    await api.set({ rate: 0.8, markers: [{ time: 5, name: "Count-in" }] });
    expect(requests.map(([, p]) => (p as { action: string }).action)).toEqual([
      "marker-add",
      "marker-add",
      "marker-rename",
      "loop-between",
      "loop-between",
      "marker-remove",
      "set",
    ]);
    expect(requests[3]?.[1]).toEqual({
      action: "loop-between",
      from: verse.id,
      to: "Solo",
    });
    expect(requests[4]?.[1]).toEqual({
      action: "loop-between",
      from: "intro",
      to: null,
    });
    const set = requests[6]?.[1] as { settings: { markers: { id: string }[] } };
    expect(set.settings.markers[0]).toMatchObject({
      time: 5,
      name: "Count-in",
    });
    expect(set.settings.markers[0]?.id).toBeTruthy();
    await expect(api.addMarker("x", -1)).rejects.toThrow(RangeError);
    await expect(api.renameMarker("intro", "")).rejects.toThrow(RangeError);
    await expect(api.set({ markers: [{ time: 1, name: "" }] })).rejects.toThrow(
      RangeError,
    );
  });

  it("refuses without the permission", async () => {
    const { api } = setup<ReturnType<typeof createMedia>>(createMedia, false);
    await expect(api.play()).rejects.toThrow(/"media"/);
  });
});

describe("lab.video", () => {
  it("reads links and says what each site allows", () => {
    const { api } = setup<ReturnType<typeof createVideo>>(createVideo);
    const tiktok = api.read(
      "https://www.tiktok.com/@a/video/6718335390845095173",
    );
    expect(tiktok).toMatchObject({
      ok: true,
      provider: "tiktok",
      name: "TikTok",
      capabilities: { loop: true, rate: false },
    });
    expect(
      api.read("https://www.instagram.com/reel/C1a2B3c4D5e/"),
    ).toMatchObject({ ok: true, capabilities: { control: false } });
    expect(api.read("https://example.com/x")).toMatchObject({ ok: false });
  });

  it("offers a video and sends controls", async () => {
    const { api, requests } =
      setup<ReturnType<typeof createVideo>>(createVideo);
    const info = await api.show("https://www.facebook.com/reel/1234567890123", {
      start: 4,
      end: 12,
      loop: true,
      gap: 1,
    });
    expect(info.provider).toBe("facebook");
    expect(api.provider).toBe("facebook");
    expect(api.state).toMatchObject({
      provider: "facebook",
      loaded: false,
      start: 4,
      end: 12,
      loop: true,
      gap: 1,
    });
    await api.setRange(5, null);
    await api.play();
    expect(requests).toEqual([
      [
        "video.player",
        {
          action: "show",
          video: {
            start: 4,
            end: 12,
            loop: true,
            gap: 1,
            source: { provider: "facebook", id: "1234567890123", kind: "reel" },
          },
        },
      ],
      ["video.control", { action: "range", start: 5, end: null }],
      ["video.control", { action: "play" }],
    ]);
    await expect(api.show("https://vm.tiktok.com/abc/")).rejects.toThrow(
      /short link/,
    );
    await expect(api.show("M7lc1UVf-VE", { start: 9, end: 2 })).rejects.toThrow(
      RangeError,
    );
  });

  // Bryan, 10 December: a pasted link loads with no Load button.
  it("asks the app to load the player now with load: true, and says whether it does", async () => {
    const requests: [string, unknown][] = [];
    let answer: unknown = true;
    const api = createVideo(
      true,
      async (method, params) => {
        requests.push([method, params]);
        return answer;
      },
      () => {},
    );
    const link = "https://youtube.com/shorts/dQw4w9WgXcQ?si=AbCdEfGhIjKlMnOp";
    const info = await api.show(link, { start: 3, loop: true, load: true });
    expect(info).toMatchObject({
      ok: true,
      provider: "youtube",
      loading: true,
    });
    expect(requests[0]).toEqual([
      "video.player",
      {
        action: "show",
        load: true,
        video: {
          start: 3,
          loop: true,
          source: { provider: "youtube", id: "dQw4w9WgXcQ" },
        },
      },
    ]);
    // The app refused (no typing or press just before), or an older app: the Load button shows.
    answer = false;
    expect(await api.show(link, { load: true })).toMatchObject({
      loading: false,
    });
    answer = undefined;
    expect(await api.show(link)).toMatchObject({ loading: false });
    // Without load: true, nothing asks to load.
    expect(requests[2]).toEqual([
      "video.player",
      {
        action: "show",
        video: { source: { provider: "youtube", id: "dQw4w9WgXcQ" } },
      },
    ]);
  });

  it("hears the player's state", () => {
    const { api, emit } = setup<ReturnType<typeof createVideo>>(createVideo);
    const passes: number[] = [];
    api.onChange((s) => passes.push(s.passes));
    const state: VideoState = {
      provider: "tiktok",
      loaded: true,
      playing: true,
      time: 3,
      duration: 30,
      rate: 1,
      start: 2,
      end: 8,
      loop: true,
      gap: 0,
      passes: 4,
      markers: [],
    };
    emit({ kind: "video", state });
    expect(api.state.passes).toBe(4);
    expect(passes).toEqual([4]);
  });

  it("has the same markers as lab.media, sent as video controls", async () => {
    const { api, requests, emit } =
      setup<ReturnType<typeof createVideo>>(createVideo);
    emit({
      kind: "video",
      state: {
        provider: "youtube",
        loaded: true,
        playing: true,
        time: 7,
        duration: 30,
        rate: 1,
        start: 0,
        end: null,
        loop: false,
        gap: 0,
        passes: 0,
        markers: [{ id: "a", time: 2, name: "Riff" }],
      },
    });
    expect(api.markers.map((m) => m.name)).toEqual(["Riff"]);
    const chorus = await api.addMarker("Chorus");
    await api.loopBetween("Riff", chorus);
    await api.set({ markers: [] });
    expect(requests).toEqual([
      [
        "video.control",
        {
          action: "marker-add",
          marker: { id: chorus.id, time: 7, name: "Chorus" },
        },
      ],
      [
        "video.control",
        { action: "loop-between", from: "Riff", to: chorus.id },
      ],
      ["video.control", { action: "set", settings: { markers: [] } }],
    ]);
  });

  it("refuses without the permission", async () => {
    const { api } = setup<ReturnType<typeof createVideo>>(createVideo, false);
    await expect(api.show("M7lc1UVf-VE")).rejects.toThrow(/"video"/);
  });
});

describe("lab.media.analyze", () => {
  it("asks only a host that answers it, passes progress on, and cancels", async () => {
    const requests: [string, unknown][] = [];
    let listener: (event: InputEvent) => void = () => {};
    let finish: (value: unknown) => void = () => {};
    const media = createMedia(
      true,
      (method, params) => {
        requests.push([method, params]);
        if (
          method === "media.analyze" &&
          !(params as { cancel?: boolean }).cancel
        )
          return new Promise((resolve) => (finish = resolve));
        return Promise.resolve(true);
      },
      (l) => {
        listener = l;
      },
      true,
    );
    expect(media.canAnalyze).toBe(true);
    const progress: number[] = [];
    const running = media.analyze({
      from: 2,
      to: 30,
      onProgress: (f) => progress.push(f),
    });
    listener({ kind: "analysis", fraction: 0.4 });
    await media.cancelAnalysis();
    finish({ beats: [] });
    await expect(running).resolves.toEqual({ beats: [] });
    // Progress after the answer goes nowhere.
    listener({ kind: "analysis", fraction: 0.9 });
    expect(progress).toEqual([0.4]);
    expect(requests).toEqual([
      ["media.analyze", { from: 2, to: 30 }],
      ["media.analyze", { cancel: true }],
    ]);

    // A host from before it (the 1.0 phone app) is never asked: it wouldn't answer.
    const old = createMedia(
      true,
      async () => true,
      () => {},
    );
    expect(old.canAnalyze).toBe(false);
    await expect(old.analyze()).rejects.toThrow(/can't find chords/);
  });
});

describe("lab.media hears a whole song", () => {
  const note = (time: number) => ({
    midi: 60,
    time,
    duration: 1,
    velocity: 0.5,
  });
  const song = { from: 0, to: 70 };

  it("asks a new app once, for the lines too, and follows its progress", async () => {
    const asked: unknown[] = [];
    let listener: (event: InputEvent) => void = () => {};
    const media = createMedia(
      true,
      async (_method, params) => {
        asked.push(params);
        listener({ kind: "transcribing", fraction: 0.5 });
        // The chord analysis beside it has its own progress.
        listener({ kind: "analysis", fraction: 0.9 });
        return {
          notes: [note(1)],
          lines: { solo: [], melody: [], bass: [] },
          seconds: 70,
          truncated: false,
        };
      },
      (l) => {
        listener = l;
      },
      true,
      { open: true, link: false },
      true,
    );
    const progress: number[] = [];
    const heard = await media.transcribe({
      ...song,
      lines: true,
      onProgress: (f) => progress.push(f),
    });
    expect(heard.lines).toBeDefined();
    expect(asked).toEqual([{ ...song, lines: true }]);
    expect(progress).toEqual([0.5]);
  });

  it("asks an older app a passage at a time and joins the notes", async () => {
    const asked: { from: number; to: number; lines?: boolean }[] = [];
    const media = createMedia(
      true,
      async (_method, params) => {
        const range = params as { from: number; to: number };
        asked.push(range);
        return {
          notes: [note(range.from)],
          seconds: range.to - range.from,
          truncated: false,
        };
      },
      () => {},
    );
    const progress: number[] = [];
    const heard = await media.transcribe({
      ...song,
      lines: true,
      onProgress: (f) => progress.push(f),
    });
    expect(asked).toEqual([
      { from: 0, to: 30 },
      { from: 30, to: 60 },
      { from: 60, to: 70 },
    ]);
    expect(heard.notes.map((n) => n.time)).toEqual([0, 30, 60]);
    expect(heard.seconds).toBe(70);
    expect(heard.lines).toBeUndefined();
    expect(progress.at(-1)).toBe(1);
  });
});

describe("lab.media opens (Song Studio 2)", () => {
  const playing = {
    loaded: false,
    duration: 0,
    time: 0,
    playing: false,
    rate: 1,
    start: 0,
    end: 0,
    loop: false,
    kind: "none" as const,
    transpose: 0,
    focus: "full" as const,
    gap: 0,
    trainer: null,
    mirror: false,
    passes: 0,
    markers: [],
  };

  it("sends open and link with the offer, and says what the host can do", async () => {
    const requests: [string, unknown][] = [];
    const media = createMedia(
      true,
      async (method, params) => {
        requests.push([method, params]);
        return true;
      },
      () => {},
      false,
      { open: true, link: false },
    );
    expect(media.canOpen).toBe(true);
    expect(media.canOpenLink).toBe(false);
    await media.offer({ open: "saved" });
    await media.offer({
      open: "link",
      link: "https://youtu.be/dQw4w9WgXcQ",
    });
    expect(requests).toEqual([
      ["media.player", { action: "show", offer: { open: "saved" } }],
      [
        "media.player",
        {
          action: "show",
          offer: { open: "link", link: "https://youtu.be/dQw4w9WgXcQ" },
        },
      ],
    ]);
    await expect(media.offer({ open: "camera" as never })).rejects.toThrow(
      RangeError,
    );
    await expect(
      media.offer({ open: "link", link: "x".repeat(301) }),
    ).rejects.toThrow(RangeError);
  });

  it("follows a recording and stops it; an old host can't", async () => {
    const requests: [string, unknown][] = [];
    let listener: (event: InputEvent) => void = () => {};
    const media = createMedia(
      true,
      async (method, params) => {
        requests.push([method, params]);
        return true;
      },
      (l) => {
        listener = l;
      },
      false,
      { open: true, link: true },
    );
    expect(media.canOpenLink).toBe(true);
    // Nothing recording: nothing to stop.
    await expect(media.stopRecording()).resolves.toBe(false);
    listener({
      kind: "media",
      state: { ...playing, recording: { seconds: 3.5, source: "microphone" } },
    });
    expect(media.state.recording).toEqual({
      seconds: 3.5,
      source: "microphone",
    });
    expect(Object.isFrozen(media.state.recording)).toBe(true);
    await expect(media.stopRecording()).resolves.toBe(true);
    expect(requests).toEqual([["media.control", { action: "stop-recording" }]]);

    const old = createMedia(
      true,
      async () => true,
      () => {},
    );
    expect(old.canOpen).toBe(false);
    expect(old.canOpenLink).toBe(false);
    await expect(old.stopRecording()).resolves.toBe(false);
  });
});

describe("lab.media's separated parts (20 December 2026)", () => {
  const base: MediaState = {
    loaded: true,
    name: "song.mp3",
    duration: 60,
    time: 0,
    playing: false,
    rate: 1,
    start: 0,
    end: 60,
    loop: false,
    kind: "audio",
    transpose: 0,
    focus: "full",
    gap: 0,
    trainer: null,
    mirror: false,
    passes: 0,
    markers: [],
  };
  const levels = { vocals: 1, drums: 1, bass: 1, other: 1 };
  function host(answer: unknown = true) {
    const requests: [string, unknown][] = [];
    let listener: (event: InputEvent) => void = () => {};
    const api = createMedia(
      true,
      async (method, params) => {
        requests.push([method, params]);
        return answer;
      },
      (l) => {
        listener = l;
      },
    );
    return {
      api,
      requests,
      emit: (state: MediaState) => listener({ kind: "media", state }),
    };
  }

  it("passes on a press on Separate while the player asks, not once the song is on its way", async () => {
    const { api, requests, emit } = host();
    const press = async (
      status: NonNullable<MediaState["stems"]>["status"],
    ) => {
      requests.length = 0;
      emit({ ...base, stems: { status, levels } });
      return [await api.separate(), requests.length];
    };
    expect(await press("off")).toEqual([false, 0]);
    expect(await press("ready-to-ask")).toEqual([true, 1]);
    expect(await press("asking")).toEqual([true, 1]);
    expect(await press("working")).toEqual([true, 0]);
    expect(await press("ready")).toEqual([true, 0]);
  });

  it("lists the parts with their levels, keeps each part's waveform, and saves a part on request", async () => {
    const { api, requests, emit } = host();
    emit({
      ...base,
      peaks: [0.5],
      stems: {
        status: "ready",
        levels,
        parts: [
          { name: "vocals", level: 0.4 },
          { name: "drums" },
          { name: "bass", level: 0.3 },
          { name: "other", level: 0.6 },
          { name: "guitar", level: 0.5 },
          { name: "piano", level: 0.001 },
          { name: "rest", level: 0.2 },
        ],
      },
      stemPeaks: { guitar: [0.1, 0.9], piano: [0, 0] },
    });
    expect(api.stems.parts?.map((part) => part.name)).toEqual([
      "vocals",
      "drums",
      "bass",
      "other",
      "guitar",
      "piano",
      "rest",
    ]);
    expect(api.stems.parts?.[5]).toEqual({ name: "piano", level: 0.001 });
    expect(api.stemPeaks("guitar")).toEqual([0.1, 0.9]);
    expect(api.stemPeaks("vocals")).toEqual([]);
    // The waveforms come once; later states without them keep them.
    emit({
      ...base,
      time: 3,
      stems: { status: "ready", levels, parts: [{ name: "guitar" }] },
    });
    expect(api.stemPeaks("guitar")).toEqual([0.1, 0.9]);
    // Saving goes to the app, which answers whether it took the press.
    expect(await api.saveStem("guitar")).toBe(true);
    expect(requests).toEqual([
      ["media.control", { action: "save-stem", stem: "guitar" }],
    ]);
    // A part the song hasn't got is never asked for.
    emit({
      ...base,
      stems: { status: "ready", levels, parts: [{ name: "vocals" }] },
    });
    expect(await api.saveStem("piano")).toBe(false);
    expect(requests).toHaveLength(1);
    // Another song: its parts' waveforms are not the last one's.
    emit({
      ...base,
      name: "other.mp3",
      peaks: [0.2],
      stems: { status: "ready-to-ask", levels },
    });
    expect(api.stemPeaks("guitar")).toEqual([]);
  });

  it("an app from before parts: four levels, nothing to save, no waveforms", async () => {
    const { api, requests, emit } = host();
    emit({ ...base, stems: { status: "ready", levels } });
    expect(api.stems.parts).toBeUndefined();
    expect(api.stemPeaks("vocals")).toEqual([]);
    expect(await api.saveStem("vocals")).toBe(false);
    expect(requests).toEqual([]);
    // Not separated at all (an older app has no stems): the same.
    const old = host();
    old.emit(base);
    expect(old.api.stems.status).toBe("off");
    expect(await old.api.saveStem("guitar")).toBe(false);
  });

  it("says false when the app didn't take the press", async () => {
    const { api, emit } = host(false);
    emit({
      ...base,
      stems: { status: "ready", levels, parts: [{ name: "drums" }] },
    });
    expect(await api.saveStem("drums")).toBe(false);
  });

  it("sends a piece of other's level with the rest", async () => {
    const { api, requests } = host(undefined);
    await api.setStems({ guitar: 0 });
    expect(requests).toEqual([
      ["media.control", { action: "set", settings: { stems: { guitar: 0 } } }],
    ]);
  });
});
