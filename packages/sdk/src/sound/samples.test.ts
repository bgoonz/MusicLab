import { afterEach, describe, expect, it, vi } from "vitest";

// Buffers are stand-ins named by their URL; nothing is decoded or played.
vi.mock("tone", () => ({
  ToneAudioBuffer: {
    fromUrl: vi.fn(async (url: string) => {
      if (url.includes("broken")) throw new Error("404");
      return {
        url,
        getChannelData: () => new Float32Array([0.5]),
        sampleRate: 44_100,
        slice: () => undefined,
      };
    }),
  },
  // Enough of a sampler to see which samples it was made with and given later.
  Sampler: class {
    notes: number[];
    constructor(options: { urls: Record<number, unknown> }) {
      this.notes = Object.keys(options.urls).map(Number);
    }
    connect() {
      return this;
    }
    add(note: number) {
      this.notes.push(note);
      return this;
    }
    // Tone forgets a note as soon as its release is scheduled.
    _activeSources = new Map<number, { stop(time: number): void }[]>();
    toSeconds(time?: number) {
      return time ?? 10;
    }
    triggerRelease(note: number, time: number) {
      for (const source of this._activeSources.get(note) ?? [])
        source.stop(time);
      this._activeSources.set(note, []);
      return this;
    }
    releaseAll() {
      return this;
    }
  },
  Frequency: (note: number) => ({ toMidi: () => note }),
  ToneAudioBuffers: class {
    map = new Map<string, unknown>();
    add(note: number, buffer: unknown) {
      this.map.set(String(note), buffer);
    }
    has(note: number) {
      return this.map.has(String(note));
    }
  },
}));

const {
  LayeredSampler,
  createSampleLibrary,
  nearestSample,
  onSampleFailure,
  resetSampleFailure,
  resolveSoundSet,
  samplePath,
  setSoundChoices,
  versioned,
} = await import("./samples");

function serve(manifest: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => manifest })),
  );
}

/** The URLs of every sample fetched so far. */
async function fetchedSamples() {
  const tone = await import("tone");
  return (
    tone.ToneAudioBuffer.fromUrl as unknown as { mock: { calls: string[][] } }
  ).mock.calls.map(([url]) => url!);
}

afterEach(() => vi.unstubAllGlobals());

describe("Stop on notes whose end is already set", () => {
  it("ends the ones still held and leaves a fading one to fade, which stopping again would bring back to full", () => {
    const sampler = new LayeredSampler({ urls: {} });
    const active = (
      sampler as unknown as { _activeSources: Map<number, object[]> }
    )._activeSources;
    const note = (midi: number, release: number) => {
      const source = { stop: vi.fn(), onended: () => {} };
      active.set(midi, [source]);
      sampler.triggerRelease(midi, release);
      source.stop.mockClear();
      return source.stop;
    };
    const fading = note(60, 9.7);
    const held = note(64, 14);
    sampler.releaseAll(); // now: 10
    expect(fading).not.toHaveBeenCalled();
    expect(held.mock.calls).toEqual([[10]]);
  });
});

describe("a note held like a key", () => {
  it("is ended by its own release or by Stop, never by the same pitch played meanwhile", () => {
    const sampler = new LayeredSampler({ urls: {} });
    const active = (
      sampler as unknown as { _activeSources: Map<number, object[]> }
    )._activeSources;
    // Tone's own attack: one more source under its pitch.
    const sources: { stop: ReturnType<typeof vi.fn> }[] = [];
    sampler.triggerAttack = ((midi: number) => {
      const source = { stop: vi.fn(), onended: () => {} };
      sources.push(source);
      active.set(midi, [...(active.get(midi) ?? []), source]);
      return sampler;
    }) as never;
    const release = sampler.hold(60, 1, 0.8);
    sampler.triggerAttack(60, 2); // a backing note on the same pitch
    expect(active.get(60)).toEqual([sources[1]]);
    sampler.triggerRelease(60, 3);
    expect(sources[0]!.stop).not.toHaveBeenCalled();
    release(4);
    release(5);
    expect(sources[0]!.stop.mock.calls).toEqual([[4]]);
    // Stop ends a held note too, and its key let go afterwards changes nothing.
    const letGo = sampler.hold(60, 6, 0.8);
    sampler.releaseAll();
    letGo(12);
    expect(sources[2]!.stop).toHaveBeenCalledOnce();
  });
});

describe("drum velocity layers", () => {
  it("picks the nearest layer and scales it so loudness follows velocity", async () => {
    serve({
      instruments: {},
      drums: { snare: "drums/snare-v120.mp3", clap: "drums/clap.mp3" },
      drumLayers: {
        snare: [
          { velocity: 0.94, path: "drums/snare-v120.mp3" },
          { velocity: 0.31, path: "drums/snare-v40.mp3" },
          { velocity: 0.63, path: "drums/snare-v80.mp3" },
        ],
      },
    });
    const library = createSampleLibrary(
      () => ({}) as never,
      new URL("https://sandbox.test/a/"),
    );
    expect(await library.load("drums")).toBe(true);
    const ghost = library.drumHit("snare", 0.25)!;
    expect((ghost.buffer as unknown as { url: string }).url).toContain(
      "snare-v40",
    );
    expect(ghost.gain).toBeCloseTo(0.25 / 0.31);
    const backbeat = library.drumHit("snare", 0.9)!;
    expect((backbeat.buffer as unknown as { url: string }).url).toContain(
      "snare-v120",
    );
    // A drum without layers plays its one sample at the hit's velocity, as before.
    const clap = library.drumHit("clap", 0.5)!;
    expect((clap.buffer as unknown as { url: string }).url).toContain(
      "clap.mp3",
    );
    expect(clap.gain).toBe(0.5);
  });

  it("keeps the single sample when a layer fails to load", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    serve({
      instruments: {},
      drums: { kick: "drums/kick-v120.mp3" },
      drumLayers: {
        kick: [
          { velocity: 0.31, path: "drums/broken.mp3" },
          { velocity: 0.94, path: "drums/kick-v120.mp3" },
        ],
      },
    });
    const library = createSampleLibrary(
      () => ({}) as never,
      new URL("https://sandbox.test/b/"),
    );
    expect(await library.load("drums")).toBe(true);
    const hit = library.drumHit("kick", 0.3)!;
    expect((hit.buffer as unknown as { url: string }).url).toContain(
      "kick-v120",
    );
    expect(hit.gain).toBe(0.3);
  });
});

describe("pickLayer", () => {
  const layers = [{ velocity: 0.5 }, { velocity: 0.9 }];
  it("picks the layer nearest the velocity and keeps loudness proportional", async () => {
    const { pickLayer } = await import("./samples");
    expect(pickLayer(layers, 0.3)).toEqual({ layer: layers[0], gain: 0.6 });
    expect(pickLayer(layers, 0.8)!.layer).toBe(layers[1]);
    expect(pickLayer(layers, 0.9)!.gain).toBeCloseTo(1);
    expect(pickLayer([], 0.5)).toBeUndefined();
  });
});

describe("loading only the notes asked for (S-1 of professionalization pass 3)", () => {
  const bass = {
    name: "Bass",
    release: 0.3,
    notes: [26, 29, 32, 35, 38, 41],
    layers: [
      {
        velocity: 0.5,
        files: {
          "35": ["bass/soft/35-1.mp3", "bass/soft/35-2.mp3"],
          "38": ["bass/soft/38-1.mp3"],
        },
      },
    ],
  };

  it("picks the nearest sample, the higher on a tie, as Tone's sampler does", () => {
    expect(nearestSample([26, 29, 32], 30)).toBe(29);
    expect(nearestSample([26, 29, 32], 31)).toBe(32);
    expect(nearestSample([26, 30], 28)).toBe(30);
    expect(nearestSample([], 40)).toBeUndefined();
  });

  it("fetches only the samples those notes play from, then their layers, and grows the sampler", async () => {
    serve({ instruments: { "electric-bass": bass }, drums: {} });
    const library = createSampleLibrary(
      () => ({}) as never,
      new URL("https://sandbox.test/notes/"),
    );
    expect(await library.loadNotes("electric-bass", [36, 37])).toBe(true);
    const sampler = library.sampler("electric-bass") as unknown as {
      notes: number[];
    };
    expect(sampler.notes).toEqual([35, 38]);
    await vi.waitFor(async () =>
      expect(
        (await fetchedSamples()).filter((url) => url.includes("/notes/")),
      ).toEqual(
        expect.arrayContaining([
          "https://sandbox.test/notes/bass/soft/35-1.mp3",
          "https://sandbox.test/notes/bass/soft/35-2.mp3",
          "https://sandbox.test/notes/bass/soft/38-1.mp3",
        ]),
      ),
    );
    const fetched = (await fetchedSamples()).filter((url) =>
      url.includes("/notes/electric-bass/"),
    );
    expect(fetched.sort()).toEqual([
      "https://sandbox.test/notes/electric-bass/35.mp3",
      "https://sandbox.test/notes/electric-bass/38.mp3",
    ]);
    expect(library.hasNote("electric-bass", 37)).toBe(true);
    expect(library.hasNote("electric-bass", 27)).toBe(false);
    // A later note joins the same sampler.
    await library.loadNotes("electric-bass", [27]);
    expect(sampler.notes).toEqual([35, 38, 26]);
    // The whole instrument still loads on request.
    expect(await library.load("electric-bass")).toBe(true);
    expect(sampler.notes.sort((a, b) => a - b)).toEqual(bass.notes);
  });

  it("a note played on an instrument nobody loaded comes first, then its octave, then the rest", async () => {
    // Every file waits until it is let through, so what was asked for when can be seen.
    const { ToneAudioBuffer } = await import("tone");
    const fromUrl = vi.mocked(ToneAudioBuffer.fromUrl);
    const before = fromUrl.getMockImplementation()!;
    const held = new Map<number, () => void>();
    fromUrl.mockImplementation(
      (url: string) =>
        new Promise((done) =>
          held.set(Number(/(\d+)\.mp3/.exec(url)![1]), () =>
            done(before(url) as never),
          ),
        ),
    );
    const letIn = () => {
      for (const go of held.values()) go();
      held.clear();
    };
    const asked = () => [...held.keys()].sort((a, b) => a - b);
    try {
      const notes = [24, 36, 48, 54, 60, 66, 72, 84, 96];
      serve({
        instruments: {
          piano: { release: 1, range: [21, 108], notes },
        },
        drums: {},
      });
      const library = createSampleLibrary(
        () => ({}) as never,
        new URL("https://sandbox.test/first/"),
      );
      const whole = library.load("piano", [61]);
      await vi.waitFor(() => expect(asked()).toEqual([60]));
      expect(library.sampler("piano")).toBeUndefined();
      letIn();
      await vi.waitFor(() => expect(library.sampler("piano")).toBeDefined());
      // Near notes play from it; a far one would be stretched, so it keeps the stand-in.
      expect(library.reaches("piano", 64)).toBe(true);
      expect(library.reaches("piano", 90)).toBe(false);
      await vi.waitFor(() => expect(asked()).toEqual([48, 54, 66, 72]));
      letIn();
      await vi.waitFor(() => expect(asked()).toEqual([24, 36, 84, 96]));
      letIn();
      expect(await whole).toBe(true);
      expect(library.reaches("piano", 90)).toBe(true);
      const sampler = library.sampler("piano") as unknown as {
        notes: number[];
      };
      expect(sampler.notes.sort((a, b) => a - b)).toEqual(notes);
    } finally {
      fromUrl.mockImplementation(before);
    }
  });

  // With the shared retry (fetchBuffer): two tries a file, never two for each step.
  for (const { file, fails, tries, whole } of [
    { file: "the first note's own", fails: { 60: 1 }, tries: 2, whole: true },
    { file: "one near it", fails: { 66: 1 }, tries: 2, whole: true },
    { file: "the first note's own", fails: { 60: 99 }, tries: 2, whole: false },
    { file: "one near it", fails: { 66: 99 }, tries: 2, whole: false },
    { file: "a far one", fails: { 96: 99 }, tries: 2, whole: false },
  ] as const)
    it(`${file} sample ${whole ? "fails once" : "keeps failing"}: the rest loads, and it is asked for twice at most`, async () => {
      const { ToneAudioBuffer } = await import("tone");
      const fromUrl = vi.mocked(ToneAudioBuffer.fromUrl);
      const before = fromUrl.getMockImplementation()!;
      const asked: Record<number, number> = {};
      const left: Record<number, number> = { ...fails };
      fromUrl.mockImplementation(async (url: string) => {
        const note = Number(/(\d+)\.mp3/.exec(url)![1]);
        asked[note] = (asked[note] ?? 0) + 1;
        if (left[note]) {
          left[note]--;
          throw new Error(`could not load url: ${url}`);
        }
        return before(url);
      });
      try {
        const notes = [24, 36, 48, 54, 60, 66, 72, 84, 96];
        const failing = Number(Object.keys(fails)[0]);
        serve({
          instruments: { piano: { release: 1, range: [21, 108], notes } },
          drums: {},
        });
        const library = createSampleLibrary(
          () => ({}) as never,
          new URL(`https://sandbox.test/fails-${failing}-${whole}/`),
        );
        expect(await library.load("piano", [60])).toBe(whole);
        const sampler = library.sampler("piano") as unknown as {
          notes: number[];
        };
        expect(sampler.notes.sort((a, b) => a - b)).toEqual(
          notes.filter((note) => whole || note !== failing),
        );
        for (const note of notes)
          expect(asked[note]).toBe(note === failing ? tries : 1);
        // One that is still missing is asked for when it is played.
        expect(library.hasNote("piano", failing)).toBe(whole);
      } finally {
        fromUrl.mockImplementation(before);
      }
    });

  it("loads only the drums asked for, and says the drums are loaded only when none is on its way", async () => {
    serve({
      instruments: {},
      drums: {
        kick: "drums/kick-v120.mp3",
        snare: "drums/snare-v120.mp3",
        crash: "drums/crash-v120.mp3",
      },
    });
    const library = createSampleLibrary(
      () => ({}) as never,
      new URL("https://sandbox.test/kit/"),
    );
    expect(library.asked("drums")).toBe(false);
    const loading = library.loadDrums(["kick", "snare"]);
    expect(library.asked("drums")).toBe(true);
    expect(library.drumsLoaded()).toBe(false);
    expect(await loading).toBe(true);
    expect(library.drumsLoaded()).toBe(true);
    expect(library.drum("crash")).toBeUndefined();
    expect(
      (await fetchedSamples()).filter((url) => url.includes("/kit/")).sort(),
    ).toEqual([
      "https://sandbox.test/kit/drums/kick-v120.mp3",
      "https://sandbox.test/kit/drums/snare-v120.mp3",
    ]);
  });

  it("carries what one library has over to another (a renewed sound), with no new fetches", async () => {
    serve({
      instruments: { "electric-bass": bass },
      drums: { kick: "drums/kick-v120.mp3", snare: "drums/snare-v120.mp3" },
    });
    const base = new URL("https://sandbox.test/carry/");
    const first = createSampleLibrary(() => ({}) as never, base);
    await first.loadNotes("electric-bass", [36]);
    await first.loadDrums(["kick"]);
    const carry = first.snapshot();
    expect(carry.notes["electric-bass"]).toEqual([35]);
    expect(carry.drums).toEqual(["kick"]);
    const before = (await fetchedSamples()).length;
    const second = createSampleLibrary(() => ({}) as never, base);
    await second.restore(carry);
    expect(second.hasNote("electric-bass", 36)).toBe(true);
    expect(second.sampler("electric-bass")).toBeDefined();
    expect(second.drum("kick")).toBeDefined();
    expect(
      (await fetchedSamples())
        .slice(before)
        .filter((url) => url.includes("/carry/")),
    ).toEqual([]);
  });
});

describe("versioned sound addresses (S-5)", () => {
  const base = new URL("https://sandbox.test/sounds/ms-basic/");
  const versions = { piano: "abc", "": "top" };
  it("puts each folder's version on its files, and the top's on manifest.json", () => {
    expect(versioned(`${base.href}piano/60.mp3`, base, versions)).toBe(
      `${base.href}piano/60.mp3?v=abc`,
    );
    expect(versioned(`${base.href}manifest.json`, base, versions)).toBe(
      `${base.href}manifest.json?v=top`,
    );
  });
  it("leaves addresses without a version, or outside the library, as they are", () => {
    expect(versioned(`${base.href}cello/36.mp3`, base, versions)).toBe(
      `${base.href}cello/36.mp3`,
    );
    expect(
      versioned("https://elsewhere.test/piano/60.mp3", base, versions),
    ).toBe("https://elsewhere.test/piano/60.mp3");
    expect(versioned(`${base.href}piano/60.mp3`, base, {})).toBe(
      `${base.href}piano/60.mp3`,
    );
  });
});

describe("samples that can't be fetched (E-12 of professionalization pass 3)", () => {
  afterEach(() => resetSampleFailure());

  it("tells the host once, however many loads fail, while a synth stands in", async () => {
    serve({
      instruments: {
        piano: { name: "Piano", release: 1, notes: [60] },
        organ: { name: "Organ", release: 1, notes: [60] },
      },
      drums: {},
    });
    const told = vi.fn();
    onSampleFailure(told);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const library = createSampleLibrary(
      () => ({}) as never,
      new URL("https://sandbox.test/broken/"),
    );
    expect(await library.load("piano")).toBe(false);
    expect(await library.loadNotes("organ", [60])).toBe(false);
    expect(told).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("doesn't count an empty list of notes as asking for the instrument", async () => {
    serve({ instruments: { organ: { "60": "organ/60.mp3" } }, drums: {} });
    const library = createSampleLibrary(
      () => ({}) as never,
      new URL("https://sandbox.test/none/"),
    );
    expect(await library.loadNotes("organ", [])).toBe(true);
    // lab.sound fetches an instrument nobody has asked for when it is first played.
    expect(library.asked("organ")).toBe(false);
  });

  it("counts an unreachable sound library (offline), but not an instrument it doesn't have", async () => {
    const told = vi.fn();
    onSampleFailure(told);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    serve({ instruments: {}, drums: {} });
    const missing = createSampleLibrary(
      () => ({}) as never,
      new URL("https://sandbox.test/empty/"),
    );
    expect(await missing.load("piano")).toBe(false);
    expect(told).not.toHaveBeenCalled();

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const offline = createSampleLibrary(
      () => ({}) as never,
      new URL("https://sandbox.test/offline/"),
    );
    expect(await offline.loadDrums(["kick"])).toBe(false);
    expect(told).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe("instrument sounds (Settings › Instrument sounds)", () => {
  const violin = {
    name: "Violin",
    release: 0.4,
    notes: [55, 58, 61],
    set: "vsco",
    label: "Recorded (VSCO 2)",
    sets: {
      "ms-basic": {
        label: "MuseScore Basic",
        release: 0.3,
        notes: [55, 60],
        dir: "sets/violin/ms-basic",
      },
      gone: {
        label: "A set whose files are missing",
        release: 0.3,
        notes: [55],
        dir: "sets/violin/broken",
      },
    },
  };
  afterEach(() => setSoundChoices({}));

  it("picks the chosen set, else the default, and finds each set's files", () => {
    expect(resolveSoundSet(violin, undefined).id).toBe("vsco");
    expect(resolveSoundSet(violin, "vsco").id).toBe("vsco");
    expect(resolveSoundSet(violin, "nothing-like-it").id).toBe("vsco");
    expect(resolveSoundSet(violin, "ms-basic").id).toBe("ms-basic");
    expect(resolveSoundSet(violin, "ms-basic", () => true).id).toBe("vsco");
    // A manifest from before sets: its one set is the default.
    expect(
      resolveSoundSet(
        { ...violin, sets: undefined, set: undefined },
        "ms-basic",
      ).id,
    ).toBe("default");
    expect(samplePath("violin", violin, 58)).toBe("violin/58.mp3");
    expect(samplePath("violin", violin.sets["ms-basic"], 60)).toBe(
      "sets/violin/ms-basic/60.mp3",
    );
    expect(
      samplePath(
        "guitar",
        { ...violin, files: { "55": "guitar/soft/55-1.mp3" } },
        55,
      ),
    ).toBe("guitar/soft/55-1.mp3");
  });

  it("fetches only the chosen set's samples", async () => {
    serve({ instruments: { violin }, drums: {} });
    setSoundChoices({ violin: "ms-basic" });
    const library = createSampleLibrary(
      () => ({}) as never,
      new URL("https://sandbox.test/chosen/"),
    );
    expect(await library.loadNotes("violin", [59])).toBe(true);
    const fetched = (await fetchedSamples()).filter((url) =>
      url.includes("/chosen/"),
    );
    expect(fetched).toEqual([
      "https://sandbox.test/chosen/sets/violin/ms-basic/60.mp3",
    ]);
  });

  it("moves a loaded instrument over to a new choice the next time it plays", async () => {
    serve({ instruments: { violin }, drums: {} });
    const library = createSampleLibrary(
      () => ({}) as never,
      new URL("https://sandbox.test/switch/"),
    );
    await library.loadNotes("violin", [58]);
    const sampler = library.sampler("violin")!;
    setSoundChoices({ violin: "ms-basic" });
    // The same sampler keeps playing (the old samples until the new ones are in).
    expect(library.sampler("violin")).toBe(sampler);
    await vi.waitFor(async () =>
      expect(await fetchedSamples()).toContain(
        "https://sandbox.test/switch/sets/violin/ms-basic/60.mp3",
      ),
    );
    await vi.waitFor(() =>
      expect(
        (sampler as unknown as { _buffers?: unknown })._buffers,
      ).toBeDefined(),
    );
    expect(library.sampler("violin")).toBe(sampler);
    expect(library.hasNote("violin", 60)).toBe(true);
  });

  it("asks for a sample once more when the server didn't send it", async () => {
    serve({ instruments: { violin }, drums: {} });
    const tone = await import("tone");
    vi.mocked(tone.ToneAudioBuffer.fromUrl).mockRejectedValueOnce(
      new Error("could not load url: https://sandbox.test/busy/violin/55.mp3"),
    );
    const library = createSampleLibrary(
      () => ({}) as never,
      new URL("https://sandbox.test/busy/"),
    );
    expect(await library.loadNotes("violin", [55])).toBe(true);
    expect(
      (await fetchedSamples()).filter((url) => url.includes("/busy/")),
    ).toHaveLength(2);
  });

  it("plays the default when the chosen set can't be fetched", async () => {
    serve({ instruments: { violin }, drums: {} });
    setSoundChoices({ violin: "gone" });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const library = createSampleLibrary(
      () => ({}) as never,
      new URL("https://sandbox.test/fallback/"),
    );
    expect(await library.loadNotes("violin", [55])).toBe(true);
    expect(await fetchedSamples()).toContain(
      "https://sandbox.test/fallback/violin/55.mp3",
    );
    expect(library.sampler("violin")).toBeDefined();
    warn.mockRestore();
  });
});
