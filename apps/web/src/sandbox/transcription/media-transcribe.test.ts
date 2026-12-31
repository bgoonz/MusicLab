import type { MediaState } from "@practice-lab/protocol";
import { describe, expect, it, vi } from "vitest";
import {
  MEDIA_TRANSCRIBE_MAX_BYTES,
  NO_PARTS_MESSAGE,
  createMediaAnalyser,
  createMediaTranscriber,
  decodeOnce,
  separatedTakes,
  type MediaTranscribeEnv,
} from "./media-transcribe";
import type { PartsRange } from "./local-parts";

const player = (over: Partial<MediaState> = {}): MediaState => ({
  loaded: true,
  name: "song.mp3",
  duration: 200,
  time: 0,
  playing: false,
  rate: 1,
  start: 0,
  end: 200,
  loop: true,
  kind: "audio",
  transpose: 0,
  focus: "full",
  gap: 0,
  trainer: null,
  mirror: false,
  passes: 0,
  markers: [],
  ...over,
});

function setup(state: MediaState | null, file: Blob | null = new Blob(["x"])) {
  const decode = vi.fn(async () => new Float32Array(10));
  const transcribe = vi.fn(
    async (_samples: Float32Array, range: { from?: number; to?: number }) => ({
      notes: [],
      seconds: (range.to ?? 0) - (range.from ?? 0),
      truncated: false,
    }),
  );
  let open = file;
  const run = createMediaTranscriber(
    () => open,
    () => state,
    { decode, transcribe },
  );
  return {
    run,
    decode,
    transcribe,
    swap: (next: Blob) => {
      open = next;
    },
  };
}

describe("lab.media.transcribe with the instruments named (MuScriptor on this computer)", () => {
  it("is refused where the app has no parts engine (every build but a developer's)", async () => {
    const { run } = setup(player());
    await expect(run({ instruments: ["electric_bass"] })).rejects.toThrow(
      NO_PARTS_MESSAGE,
    );
  });

  it("is refused for a tool that isn't the app's own, before the song is even decoded", async () => {
    const decode = vi.fn(async () => new Float32Array(22_050 * 10));
    const parts = vi.fn();
    let ours = false;
    const run = createMediaTranscriber(
      () => new Blob(["x"]),
      () => player(),
      { decode, transcribe: vi.fn(), parts, mayHearParts: () => ours },
    );
    await expect(run({ instruments: ["electric_bass"] })).rejects.toThrow(
      NO_PARTS_MESSAGE,
    );
    expect(decode).not.toHaveBeenCalled();
    expect(parts).not.toHaveBeenCalled();

    // Asked again at each request, so the app's own tool still gets it.
    ours = true;
    parts.mockResolvedValue({
      parts: [],
      drums: [],
      beats: [],
      downbeats: [],
      meter: 4,
      seconds: 10,
    });
    await run({ instruments: ["electric_bass"] });
    expect(parts).toHaveBeenCalledTimes(1);
  });

  it("is refused for a video link's recording, which stays on the device", async () => {
    const decode = vi.fn(async () => new Float32Array(22_050 * 10));
    const parts = vi.fn();
    const transcribe = vi.fn(async () => ({
      notes: [],
      seconds: 10,
      truncated: false,
    }));
    const run = createMediaTranscriber(
      () => new Blob(["x"]),
      () => player({ source: "link" }),
      { decode, transcribe, parts, mayHearParts: () => true },
    );
    await expect(
      run({ from: 0, to: 200, instruments: ["electric_bass", "drums"] }),
    ).rejects.toThrow(NO_PARTS_MESSAGE);
    expect(parts).not.toHaveBeenCalled();
    // Written on the device still, the usual way.
    await run({ from: 0, to: 200, lines: true });
    expect(transcribe).toHaveBeenCalledTimes(1);
  });

  it("sends the whole song once, and answers every part, the drums and the grid", async () => {
    const decode = vi.fn(async () => new Float32Array(22_050 * 10));
    const transcribe = vi.fn();
    const parts = vi.fn(
      async (
        _samples: Float32Array,
        _rate: number,
        _range: { from: number; to: number; instruments: readonly string[] },
      ) => ({
        parts: [
          {
            instrument: "flutes",
            notes: [{ midi: 72, time: 2, duration: 0.5, velocity: 0.8 }],
          },
          {
            instrument: "electric_bass",
            notes: [{ midi: 40, time: 1, duration: 1, velocity: 0.8 }],
          },
        ],
        drums: [{ drum: "kick" as const, time: 1, strength: 1 }],
        beats: [1, 1.5],
        downbeats: [1],
        meter: 4,
        seconds: 200,
      }),
    );
    const run = createMediaTranscriber(
      () => new Blob(["x"]),
      () => player({ start: 10, end: 20 }),
      { decode, transcribe, parts, rate: 22_050 },
    );
    const heard = await run({
      from: 0,
      to: 200,
      instruments: ["flutes", "electric_bass", "drums"],
    });
    expect(transcribe).not.toHaveBeenCalled();
    expect(parts.mock.calls[0]![1]).toBe(22_050);
    expect(parts.mock.calls[0]![2]).toEqual({
      from: 0,
      to: 200,
      instruments: ["flutes", "electric_bass", "drums"],
    });
    expect(heard.notes.map((n) => n.midi)).toEqual([40, 72]);
    expect(heard.parts!.map((p) => p.instrument)).toEqual([
      "flutes",
      "electric_bass",
    ]);
    expect(heard.drums).toHaveLength(1);
    expect(heard.grid).toEqual({ beats: [1, 1.5], downbeats: [1], meter: 4 });
    // More than six minutes at once is refused.
    await expect(
      run({ from: 0, to: 400, instruments: ["flutes"] }),
    ).rejects.toThrow("6 minutes");
  });
});

describe("lab.media.transcribe with the instruments named, on a separated song", () => {
  const heardNothing = async () => ({
    parts: [],
    drums: [],
    beats: [],
    downbeats: [],
    meter: null,
    seconds: 200,
  });
  const setupParts = (
    stems: Record<string, Float32Array> | null,
    fail = false,
  ) => {
    const parts = vi.fn<NonNullable<MediaTranscribeEnv["parts"]>>(heardNothing);
    const read = vi.fn(async (stem: string) => {
      if (fail) throw new Error("gone");
      return stems![stem]!;
    });
    const run = createMediaTranscriber(
      () => new Blob(["x"]),
      () => player(),
      {
        decode: async () => new Float32Array(8),
        transcribe: vi.fn(),
        parts,
        rate: 22_050,
      },
      () => (stems ? read : null),
    );
    return { run, parts, read };
  };
  const stems = {
    bass: new Float32Array([1, 1, 1, 1]),
    vocals: new Float32Array([0.5, 0.5]),
    other: new Float32Array([0.25, 0.25, 0.25]),
    drums: new Float32Array([2, 2, 2, 2]),
  };

  it("writes the bass part with the bass, the rest with the others, and the drums part with the drums", async () => {
    const { run, parts } = setupParts(stems);
    await run({
      from: 0,
      to: 200,
      instruments: ["electric_piano", "electric_bass", "drums", "voice"],
    });
    const takes = parts.mock.calls[0]![2].takes!;
    expect(takes.map((t) => t.instruments)).toEqual([
      ["electric_bass"],
      ["electric_piano", "voice"],
      ["drums"],
    ]);
    expect([...takes[0]!.samples]).toEqual([1, 1, 1, 1]);
    expect([...takes[1]!.samples]).toEqual([0.75, 0.75, 0.25]); // vocals and other together
    expect([...takes[2]!.samples]).toEqual([2, 2, 2, 2]);
  });

  it("sends the six parts apart to this computer's server, and the usual takes when a song has only four", async () => {
    const band = ["electric_piano", "electric_bass"];
    const fine = {
      ...stems,
      guitar: new Float32Array([3]),
      piano: new Float32Array([4]),
      rest: new Float32Array([5]),
    };
    for (const [set, six] of [
      [fine, true],
      [stems, false],
    ] as const) {
      const parts = vi.fn(heardNothing);
      const run = createMediaTranscriber(
        () => new Blob(["x"]),
        () => player(),
        {
          decode: async () => new Float32Array(8),
          transcribe: vi.fn(),
          parts,
          sixParts: () => true,
        },
        () => async (stem) => {
          const part = (set as Record<string, Float32Array>)[stem];
          if (!part) throw new Error(`no ${stem}`);
          return part;
        },
      );
      await run({ from: 0, to: 200, instruments: band });
      const sent = (parts.mock.calls[0] as unknown[])[2] as PartsRange;
      expect(sent.six?.map((p) => p[0])).toEqual(
        six ? [1, 0.5, 3, 4, 5, 2] : undefined,
      );
      expect(Boolean(sent.takes)).toBe(!six);
    }
  });

  it("has a piano alone written from the whole recording, separated or not, every note as firm as the next", async () => {
    const rate = 1000;
    // Loud for a second, then soft.
    const samples = Float32Array.from({ length: 2000 }, (_, i) =>
      i < 1000 ? 0.8 : 0.2,
    );
    const ask = async (instruments: string[], can: boolean) => {
      const parts = vi.fn(async (..._: unknown[]) => ({
        ...(await heardNothing()),
        parts: [
          {
            instrument: "acoustic_piano",
            notes: [0.2, 1.2].map((time) => ({
              midi: 60,
              time,
              duration: 0.3,
              velocity: 0.8,
            })),
          },
        ],
      }));
      const run = createMediaTranscriber(
        () => new Blob(["x"]),
        () => player(),
        {
          decode: async () => samples,
          transcribe: vi.fn(),
          parts: parts as never,
          sixParts: () => true,
          pianoAlone: () => can,
          rate,
        },
        () => async () => new Float32Array(2000),
      );
      const heard = await run({ from: 0, to: 200, instruments });
      return { heard, sent: parts.mock.calls[0]![2] as PartsRange };
    };
    const { heard, sent } = await ask(["acoustic_piano"], true);
    expect(sent.piano).toBe(true);
    expect([sent.six, sent.takes]).toEqual([undefined, undefined]);
    expect(heard.notes.map((n) => n.loudness)).toEqual([undefined, undefined]);
    // A band with a piano in it, or a service that writes none alone: as before.
    expect(
      (await ask(["acoustic_piano", "electric_bass"], true)).sent.piano,
    ).toBeUndefined();
    expect((await ask(["acoustic_piano"], false)).sent.piano).toBeUndefined();
  });

  it("hears the drums part for the beat only when the drums weren't named", async () => {
    expect(
      separatedTakes(["acoustic_bass", "organ"])!.map((t) => t.instruments),
    ).toEqual([["acoustic_bass"], ["organ"], []]);
  });

  it("writes the whole song, as before, without a bass and something else, unseparated, or when a part won't read", async () => {
    expect(separatedTakes(["electric_piano", "drums"])).toBeNull();
    expect(separatedTakes(["electric_bass", "drums"])).toBeNull();
    for (const [stemSet, fail] of [
      [stems, false],
      [null, false],
      [stems, true],
    ] as const) {
      const { run, parts } = setupParts(stemSet, fail);
      const band =
        stemSet && !fail ? ["electric_bass"] : ["electric_bass", "organ"];
      await run({ from: 0, to: 200, instruments: band });
      expect(parts.mock.calls[0]![2]).toEqual({
        from: 0,
        to: 200,
        instruments: band,
      });
    }
  });
});

describe("lab.media.transcribe on the app's side", () => {
  it("hears the looped passage when no range is given, and decodes the file once", async () => {
    const { run, decode, transcribe } = setup(player({ start: 31.5, end: 36 }));
    await run({});
    await run({ from: 40, to: 50 });
    expect(transcribe.mock.calls.map((call) => call[1])).toEqual([
      { from: 31.5, to: 36 },
      { from: 40, to: 50 },
    ]);
    expect(decode).toHaveBeenCalledTimes(1);
  });

  it("says how loud a separated part is against the whole recording: an empty part is near nothing", async () => {
    // One guitar, separated: nothing under vocals, the low strings under bass.
    const whole = Float32Array.from(
      { length: 4000 },
      (_, i) => 0.5 * Math.sin(i / 7),
    );
    const parts = {
      vocals: Float32Array.from(whole, (v) => v * 0.001),
      bass: Float32Array.from(whole, (v) => v * 0.7),
    };
    const run = createMediaTranscriber(
      () => new Blob(["x"]),
      () => player({ start: 0, end: 10 }),
      {
        decode: async () => whole,
        transcribe: async () => ({ notes: [], seconds: 10, truncated: false }),
      },
      () => async (stem) => parts[stem as "vocals" | "bass"],
    );
    expect((await run({ stem: "vocals" })).level).toBeCloseTo(0.001, 3);
    expect((await run({ stem: "bass" })).level).toBeCloseTo(0.7, 2);
    // The whole recording has no level: it is the measure.
    expect((await run({})).level).toBeUndefined();
  });

  it("decodes again when another file opens", async () => {
    const t = setup(player({ start: 0, end: 10 }));
    await t.run({});
    t.swap(new Blob(["y"]));
    await t.run({});
    expect(t.decode).toHaveBeenCalledTimes(2);
  });

  it("asks for a passage instead of hearing a whole long file", async () => {
    const { run, transcribe } = setup(player());
    await expect(run({})).rejects.toThrow(/passage of up to 90 seconds/);
    // A short file is fine whole.
    const short = setup(player({ duration: 60, end: 60 }));
    await short.run({});
    expect(short.transcribe).toHaveBeenCalledWith(expect.any(Float32Array), {
      from: 0,
      to: 60,
    });
    expect(transcribe).not.toHaveBeenCalled();
  });

  it("needs an open file, not too big, that the browser can read", async () => {
    await expect(setup(null).run({})).rejects.toThrow(/Open a recording/);
    await expect(setup(player({ loaded: false })).run({})).rejects.toThrow(
      /Open a recording/,
    );
    const big = { size: MEDIA_TRANSCRIBE_MAX_BYTES + 1 } as Blob;
    await expect(setup(player({ end: 10 }), big).run({})).rejects.toThrow(
      /too big/,
    );
    const long = setup(player({ duration: 4 * 60 * 60, end: 10 }));
    await expect(long.run({})).rejects.toThrow(/too big/);
    expect(long.decode).not.toHaveBeenCalled();
    const broken = setup(player({ end: 10 }));
    broken.decode.mockRejectedValueOnce(new Error("EncodingError"));
    await expect(broken.run({})).rejects.toThrow(/can't read the sound/);
    // A failed decode is tried again next time.
    await broken.run({});
    expect(broken.decode).toHaveBeenCalledTimes(2);
  });
});

describe("lab.media.analyze on the app's side", () => {
  const analysis = {
    seconds: 10,
    offset: 0,
    tuning: 0,
    tempo: 100,
    beats: [],
    chroma: [],
    bass: [],
    energy: [],
  };
  function analyser(
    state: MediaState | null,
    file: Blob | null = new Blob(["x"]),
  ) {
    const decode = vi.fn(async () => new Float32Array(10));
    const analyse = vi.fn(
      async (
        _samples: Float32Array,
        _range: { from: number; to: number },
        onProgress: (fraction: number) => void,
      ) => {
        onProgress(0.5);
        return analysis;
      },
    );
    const cancel = vi.fn();
    const run = createMediaAnalyser(
      () => file,
      () => state,
      { decode, analyse, cancel },
    );
    return { run, decode, analyse, cancel };
  }

  it("analyses the loop, or the whole song up to 6 minutes, with progress", async () => {
    const { run, analyse } = analyser(player({ start: 12, end: 40 }));
    const progress: number[] = [];
    await expect(run.analyze({}, (f) => progress.push(f))).resolves.toBe(
      analysis,
    );
    expect(analyse.mock.calls[0]![1]).toEqual({ from: 12, to: 40 });
    expect(progress).toEqual([0.5]);
    const song = analyser(player({ duration: 300, end: 300 }));
    await song.run.analyze({}, () => {});
    expect(song.analyse.mock.calls[0]![1]).toEqual({ from: 0, to: 300 });
  });

  it("says what to do when a passage is too long or too short, or the file can't be read", async () => {
    await expect(
      analyser(player({ duration: 400, end: 400 })).run.analyze({}, () => {}),
    ).rejects.toThrow(/longer than 6 minutes/);
    await expect(
      analyser(player({ start: 10, end: 12 })).run.analyze({}, () => {}),
    ).rejects.toThrow(/under 4 seconds/);
    await expect(analyser(null).run.analyze({}, () => {})).rejects.toThrow(
      /Open a recording/,
    );
    const broken = analyser(player({ end: 10 }));
    broken.decode.mockRejectedValueOnce(new Error("EncodingError"));
    await expect(broken.run.analyze({}, () => {})).rejects.toThrow(
      /can't read the sound/,
    );
    const big = analyser(player({ end: 10 }));
    big.decode.mockRejectedValueOnce(
      new RangeError("Array buffer allocation failed"),
    );
    await expect(big.run.analyze({}, () => {})).rejects.toThrow(
      /out of memory/,
    );
  });

  it("passes Cancel on, and stops one that is still decoding", async () => {
    const { run, cancel, analyse } = analyser(player({ end: 30 }));
    const running = run.analyze({}, () => {});
    run.cancel();
    expect(cancel).toHaveBeenCalledOnce();
    await expect(running).rejects.toThrow(/^Stopped/);
    expect(analyse).not.toHaveBeenCalled();
  });

  it("decodes a file once for the notes and the chords", async () => {
    const decode = vi.fn(async () => new Float32Array(4));
    const once = decodeOnce(decode);
    const file = new Blob(["a"]);
    await once(file);
    await once(file);
    expect(decode).toHaveBeenCalledTimes(1);
    await once(new Blob(["b"]));
    expect(decode).toHaveBeenCalledTimes(2);
  });
});
