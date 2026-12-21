import { describe, expect, it } from "vitest";
import {
  createLocalSeparator,
  LOCAL_STEMS_DEFAULT,
  LOCAL_STEMS_DOWN,
  localStemsOrigin,
  stereoWav,
  type DecodedSound,
} from "./local-stems";
import { storedZip } from "./stored-zip.test-helper";

describe("localStemsOrigin: the local separation stays off unless a developer turns it on", () => {
  it("is off in a production build, whatever the browser holds", () => {
    expect(localStemsOrigin(() => "1", false)).toBeNull();
    expect(localStemsOrigin(() => LOCAL_STEMS_DEFAULT, false)).toBeNull();
  });
  it("is off in development until the key is set", () => {
    expect(localStemsOrigin(() => null, true)).toBeNull();
    expect(localStemsOrigin(() => "", true)).toBeNull();
  });
  it('"1" is the default address; another must be on this computer', () => {
    expect(localStemsOrigin(() => "1", true)).toBe("http://127.0.0.1:8791");
    expect(localStemsOrigin(() => "http://localhost:9001/x", true)).toBe(
      "http://localhost:9001",
    );
    expect(localStemsOrigin(() => "https://example.com", true)).toBeNull();
    expect(localStemsOrigin(() => "http://10.0.0.2:8791", true)).toBeNull();
  });
});

const sound = (channels: Float32Array[], rate = 48_000): DecodedSound => ({
  numberOfChannels: channels.length,
  sampleRate: rate,
  length: channels[0]!.length,
  getChannelData: (i) => channels[i]!,
});

describe("stereoWav", () => {
  it("interleaves two channels as 16-bit at the sound's own rate", async () => {
    const wav = stereoWav(
      sound([new Float32Array([0.5, 2]), new Float32Array([-0.5, 0])], 44_100),
    );
    const view = new DataView(await wav.arrayBuffer());
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(44_100);
    expect(view.getUint32(40, true)).toBe(2 * 2 * 2);
    expect(view.getInt16(44, true)).toBe(Math.round(0.5 * 32767));
    expect(view.getInt16(46, true)).toBe(Math.round(-0.5 * 32767));
    expect(view.getInt16(48, true)).toBe(32767); // clipped
  });
  it("puts a mono file on both sides", async () => {
    const view = new DataView(
      await stereoWav(sound([new Float32Array([0.25])])).arrayBuffer(),
    );
    expect(view.getInt16(44, true)).toBe(view.getInt16(46, true));
  });
});

describe("createLocalSeparator", () => {
  const decode = async () => sound([new Float32Array(4), new Float32Array(4)]);
  const file = new Blob([new Uint8Array([1, 2, 3])]);
  const parts = Object.fromEntries(
    ["vocals", "drums", "bass", "other", "guitar", "piano", "rest"].map(
      (n, i) => [`${n}.m4a`, new Uint8Array([i + 1])],
    ),
  );

  it("sends the song as a WAV and reads the seven parts", async () => {
    const asked: { url: string; type: string | null }[] = [];
    const separate = createLocalSeparator(
      LOCAL_STEMS_DEFAULT,
      async (url, init) => {
        asked.push({
          url: String(url),
          type: new Headers(init?.headers).get("Content-Type"),
        });
        return new Response(storedZip(parts));
      },
      decode,
    );
    const set = await separate(file);
    expect(asked).toEqual([
      { url: "http://127.0.0.1:8791/separate", type: "audio/wav" },
    ]);
    expect(Object.keys(set).sort()).toEqual(
      ["bass", "drums", "guitar", "other", "piano", "rest", "vocals"].sort(),
    );
  });

  it("says how to start the server when nothing answers", async () => {
    const separate = createLocalSeparator(
      LOCAL_STEMS_DEFAULT,
      async () => {
        throw new TypeError("Failed to fetch");
      },
      decode,
    );
    await expect(separate(file)).rejects.toThrow(LOCAL_STEMS_DOWN);
  });

  it("shows the server's own sentence, or a plain one", async () => {
    const said = createLocalSeparator(
      LOCAL_STEMS_DEFAULT,
      async () =>
        new Response(
          JSON.stringify({
            error: "Songs up to six and a half minutes can be separated.",
          }),
          { status: 400 },
        ),
      decode,
    );
    await expect(said(file)).rejects.toThrow("six and a half minutes");
    const plain = createLocalSeparator(
      LOCAL_STEMS_DEFAULT,
      async () => new Response("boom", { status: 500 }),
      decode,
    );
    await expect(plain(file)).rejects.toThrow(
      "couldn't be separated on this computer",
    );
  });

  it("refuses a file it can't decode, and a damaged zip", async () => {
    const unreadable = createLocalSeparator(
      LOCAL_STEMS_DEFAULT,
      async () => new Response(storedZip(parts)),
      async () => {
        throw new Error("EncodingError");
      },
    );
    await expect(unreadable(file)).rejects.toThrow("couldn't be read");
    const damaged = createLocalSeparator(
      LOCAL_STEMS_DEFAULT,
      async () => new Response(new Uint8Array([1, 2, 3])),
      decode,
    );
    await expect(damaged(file)).rejects.toThrow("came back damaged");
  });
});
