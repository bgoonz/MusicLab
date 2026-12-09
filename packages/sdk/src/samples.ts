import * as Tone from "tone";
import {
  SOUND_LIBRARY_PATH,
  type SampledDrum,
  type SampledInstrumentId,
} from "./sound-catalog";

interface Manifest {
  instruments: Record<
    string,
    { name: string; release: number; notes: number[] }
  >;
  drums: Record<string, string>;
  /** Optional velocity layers per drum (velocity 0–1, nearest wins); `drums` stays the fallback. */
  drumLayers?: Record<string, { velocity: number; path: string }[]>;
}

/**
 * MP3 encoders put ~25 ms of silence before the audio, and browsers don't all remove it. That
 * would make every sampled note late, so cut everything before the first audible sample.
 */
function trimLeadingSilence(buffer: Tone.ToneAudioBuffer) {
  const data = buffer.getChannelData(0);
  let first = 0;
  while (first < data.length && Math.abs(data[first]!) < 1e-4) first++;
  first = Math.max(0, first - 8);
  return first > 0 && first < data.length
    ? buffer.slice(first / buffer.sampleRate)
    : buffer;
}

/**
 * The sampled instrument library served by the sandbox (rendered from MuseScore's MS Basic
 * SoundFont). Everything loads on demand and is cached by the browser after the first time.
 */
/**
 * Manifests and decoded samples, shared by every library on the page: lab.render.wav builds a second
 * sound engine for its offline render, which then reuses what the live one already decoded.
 */
const manifests = new Map<string, Promise<Manifest | null>>();
const buffers = new Map<string, Promise<Tone.ToneAudioBuffer>>();

export function createSampleLibrary(
  output: () => Tone.ToneAudioNode,
  base = new URL(SOUND_LIBRARY_PATH, import.meta.url),
) {
  const samplers = new Map<string, Tone.Sampler>();
  // What each loaded sampler was built from, so an effects bus can have its own copy.
  const made = new Map<
    string,
    { urls: Record<number, Tone.ToneAudioBuffer>; release: number }
  >();
  const drums = new Map<string, Tone.ToneAudioBuffer>();
  const drumLayers = new Map<
    string,
    { velocity: number; buffer: Tone.ToneAudioBuffer }[]
  >();
  const loading = new Map<string, Promise<boolean>>();

  const getManifest = () => {
    const url = new URL("manifest.json", base).href;
    let manifest = manifests.get(url);
    if (!manifest) {
      manifest = fetch(url)
        .then((response) =>
          response.ok ? (response.json() as Promise<Manifest>) : null,
        )
        .catch(() => null);
      manifests.set(url, manifest);
      // A failed fetch can be tried again next time.
      void manifest.then((found) => {
        if (!found) manifests.delete(url);
      });
    }
    return manifest;
  };

  const fetchBuffer = (path: string) => {
    const url = new URL(path, base).href;
    let buffer = buffers.get(url);
    if (!buffer) {
      buffer = Tone.ToneAudioBuffer.fromUrl(url).then(trimLeadingSilence);
      buffers.set(url, buffer);
      buffer.catch(() => buffers.delete(url));
    }
    return buffer;
  };

  async function loadInstrument(id: SampledInstrumentId) {
    const entry = (await getManifest())?.instruments[id];
    if (!entry) return false;
    const urls: Record<number, Tone.ToneAudioBuffer> = {};
    await Promise.all(
      entry.notes.map(async (note) => {
        urls[note] = await fetchBuffer(`${id}/${note}.mp3`);
      }),
    );
    made.set(id, { urls, release: entry.release });
    samplers.set(
      id,
      new Tone.Sampler({ urls, release: entry.release, volume: -6 }).connect(
        output(),
      ),
    );
    return true;
  }

  async function loadDrums() {
    const manifest = await getManifest();
    const entries = Object.entries(manifest?.drums ?? {});
    if (!entries.length) return false;
    await Promise.all(
      entries.map(async ([name, path]) => {
        drums.set(name, await fetchBuffer(path));
      }),
    );
    // Velocity layers are a bonus: a layer that fails to load leaves that drum on its single sample.
    await Promise.all(
      Object.entries(manifest?.drumLayers ?? {}).map(async ([name, layers]) => {
        try {
          const loaded = await Promise.all(
            layers.map(async (layer) => ({
              velocity: layer.velocity,
              buffer: await fetchBuffer(layer.path),
            })),
          );
          if (loaded.length)
            drumLayers.set(
              name,
              loaded.sort((a, b) => a.velocity - b.velocity),
            );
        } catch (error) {
          console.warn(
            `Couldn't load the ${name} velocity layers; using one sample.`,
            error,
          );
        }
      }),
    );
    return true;
  }

  return {
    /** Start (or join) loading an instrument or the drum kit. Resolves to whether it's available. */
    load(name: SampledInstrumentId | "drums"): Promise<boolean> {
      let pending = loading.get(name);
      if (!pending) {
        pending = (name === "drums" ? loadDrums() : loadInstrument(name)).catch(
          (error: unknown) => {
            console.warn(
              `Couldn't load the ${name} samples; using a synth instead.`,
              error,
            );
            loading.delete(name);
            return false;
          },
        );
        loading.set(name, pending);
      }
      return pending;
    },
    sampler(id: SampledInstrumentId) {
      return samplers.get(id);
    },
    /** A new sampler for a loaded instrument (sharing its decoded samples), or undefined if not loaded. */
    copy(id: SampledInstrumentId, destination: Tone.InputNode) {
      const source = made.get(id);
      return source
        ? new Tone.Sampler({
            urls: source.urls,
            release: source.release,
            volume: -6,
          }).connect(destination)
        : undefined;
    },
    drum(name: SampledDrum) {
      return drums.get(name);
    },
    /**
     * The sample for a hit at `velocity` (0–1): the velocity layer nearest it, with the gain that
     * keeps loudness proportional to velocity; or the single sample at gain `velocity`.
     */
    drumHit(
      name: SampledDrum,
      velocity: number,
    ): { buffer: Tone.ToneAudioBuffer; gain: number } | undefined {
      const layers = drumLayers.get(name);
      if (layers?.length) {
        let best = layers[0]!;
        for (const layer of layers)
          if (
            Math.abs(layer.velocity - velocity) <
            Math.abs(best.velocity - velocity)
          )
            best = layer;
        return {
          buffer: best.buffer,
          gain: velocity / Math.max(best.velocity, 0.05),
        };
      }
      const buffer = drums.get(name);
      return buffer ? { buffer, gain: velocity } : undefined;
    },
    drumsLoaded() {
      return drums.size > 0;
    },
    releaseAll() {
      for (const sampler of samplers.values()) sampler.releaseAll();
    },
  };
}

export type SampleLibrary = ReturnType<typeof createSampleLibrary>;
