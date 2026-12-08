import type { MediaState } from "@practice-lab/protocol";
import { describe, expect, it, vi } from "vitest";
import {
  MEDIA_TRANSCRIBE_MAX_BYTES,
  createMediaTranscriber,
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
