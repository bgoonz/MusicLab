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
  Sampler: vi.fn(),
}));

const { createSampleLibrary } = await import("./samples");

function serve(manifest: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => manifest })),
  );
}

afterEach(() => vi.unstubAllGlobals());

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
