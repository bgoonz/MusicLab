import type { MediaState } from "@practice-lab/protocol";
import { describe, expect, it, vi } from "vitest";
import {
  createLocalGuitar,
  LOCAL_GUITAR_DEFAULT,
  LOCAL_GUITAR_DOWN,
  localGuitarOrigin,
} from "./local-guitar";
import { createMediaTranscriber } from "./media-transcribe";

describe("localGuitarOrigin: the guitar experiment stays off unless a developer turns it on", () => {
  it("is off in a production build, whatever the browser holds", () => {
    expect(localGuitarOrigin(() => "1", false)).toBeNull();
    expect(localGuitarOrigin(() => LOCAL_GUITAR_DEFAULT, false)).toBeNull();
  });
  it("in development, needs the key and an address on this computer", () => {
    expect(localGuitarOrigin(() => null, true)).toBeNull();
    expect(localGuitarOrigin(() => "1", true)).toBe(LOCAL_GUITAR_DEFAULT);
    expect(localGuitarOrigin(() => "https://example.com", true)).toBeNull();
  });
});

describe("createLocalGuitar", () => {
  const samples = new Float32Array(22_050 * 4);
  const reply = (body: unknown, status = 200) =>
    vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify(body), { status }),
    );

  it("sends the passage and answers its notes in the file's timeline, each a sure attack", async () => {
    const send = reply({
      notes: [
        { midi: 40, time: 0.5, duration: 1, velocity: 0.6 },
        { midi: 64, time: 0.5, duration: 1, velocity: 0.6 },
        { midi: 400, time: 1, duration: 1, velocity: 0.6 },
      ],
    });
    const heard = await createLocalGuitar(LOCAL_GUITAR_DEFAULT, send)(
      samples,
      22_050,
      { from: 1, to: 3 },
    );
    expect(send.mock.calls[0]![0]).toBe(`${LOCAL_GUITAR_DEFAULT}/transcribe`);
    // Two seconds of 16-bit mono and the header.
    expect((send.mock.calls[0]![1]!.body as Blob).size).toBe(44 + 2 * 44_100);
    expect(heard.notes.map((n) => [n.midi, n.time])).toEqual([
      [40, 1.5],
      [64, 1.5],
    ]);
    expect(heard.lines!.struck).toEqual(heard.notes);
    expect(heard.lines!.solo.map((n) => n.midi)).toEqual([64]);
  });

  it("says what went wrong in a sentence", async () => {
    const down = vi.fn<typeof fetch>(async () => {
      throw new TypeError("Failed to fetch");
    });
    const at = { from: 0, to: 2 };
    await expect(
      createLocalGuitar(LOCAL_GUITAR_DEFAULT, down)(samples, 22_050, at),
    ).rejects.toThrow(LOCAL_GUITAR_DOWN);
    await expect(
      createLocalGuitar(LOCAL_GUITAR_DEFAULT, reply({ error: "no" }, 500))(
        samples,
        22_050,
        at,
      ),
    ).rejects.toThrow("The guitar model: no");
  });
});

describe("lab.media.transcribe with one guitar alone", () => {
  const heard = { notes: [], seconds: 4, truncated: false };
  const state = { loaded: true, start: 0, end: 4, duration: 4 } as MediaState;
  const setup = (guitar?: () => Promise<typeof heard>) => {
    const transcribe = vi.fn(async () => heard);
    const run = createMediaTranscriber(
      () => new Blob(["x"]),
      () => state,
      {
        decode: async () => new Float32Array(4),
        transcribe,
        ...(guitar ? { guitar } : {}),
      },
    );
    return { run, transcribe };
  };

  it("goes to the guitar model only where there is one and only when asked", async () => {
    const guitar = vi.fn(async () => heard);
    const { run, transcribe } = setup(guitar);
    await run({ from: 0, to: 4, lines: true });
    expect(guitar).not.toHaveBeenCalled();
    expect(transcribe).toHaveBeenCalledTimes(1);
    await run({ from: 0, to: 4, lines: true, alone: "guitar" });
    expect(guitar).toHaveBeenCalledTimes(1);
    expect(transcribe).toHaveBeenCalledTimes(1);
  });

  it("is heard as usual where there is none (every production build)", async () => {
    const { run, transcribe } = setup();
    await run({ from: 0, to: 4, lines: true, alone: "guitar" });
    expect(transcribe).toHaveBeenCalledTimes(1);
  });
});
