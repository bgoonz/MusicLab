import type { MediaState } from "@practice-lab/protocol";
import { describe, expect, it, vi } from "vitest";
import {
  MEDIA_TRANSCRIBE_MAX_BYTES,
  NO_PARTS_MESSAGE,
  createMediaAnalyser,
  createMediaTranscriber,
  decodeOnce,
} from "./media-transcribe";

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

  it("sends the whole song once, and answers every part, the drums and the grid", async () => {
    const decode = vi.fn(async () => new Float32Array(22_050 * 10));
    const transcribe = vi.fn();
    const parts = vi.fn(async (_samples: Float32Array, _rate: number, _range: { from: number; to: number; instruments: readonly string[] }) => ({
      parts: [
        { instrument: "flutes", notes: [{ midi: 72, time: 2, duration: 0.5, velocity: 0.8 }] },
        { instrument: "electric_bass", notes: [{ midi: 40, time: 1, duration: 1, velocity: 0.8 }] },
      ],
      drums: [{ drum: "kick" as const, time: 1, strength: 1 }],
      beats: [1, 1.5],
      downbeats: [1],
      meter: 4,
      seconds: 200,
    }));
    const run = createMediaTranscriber(
      () => new Blob(["x"]),
      () => player({ start: 10, end: 20 }),
      { decode, transcribe, parts, rate: 22_050 },
    );
    const heard = await run({ from: 0, to: 200, instruments: ["flutes", "electric_bass", "drums"] });
    expect(transcribe).not.toHaveBeenCalled();
    expect(parts.mock.calls[0]![1]).toBe(22_050);
    expect(parts.mock.calls[0]![2]).toEqual({ from: 0, to: 200, instruments: ["flutes", "electric_bass", "drums"] });
    expect(heard.notes.map((n) => n.midi)).toEqual([40, 72]);
    expect(heard.parts!.map((p) => p.instrument)).toEqual(["flutes", "electric_bass"]);
    expect(heard.drums).toHaveLength(1);
    expect(heard.grid).toEqual({ beats: [1, 1.5], downbeats: [1], meter: 4 });
    // More than six minutes at once is refused.
    await expect(run({ from: 0, to: 400, instruments: ["flutes"] })).rejects.toThrow("6 minutes");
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
    const whole = Float32Array.from({ length: 4000 }, (_, i) => 0.5 * Math.sin(i / 7));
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
