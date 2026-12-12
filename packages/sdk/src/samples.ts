import * as Tone from "tone";
import {
  SAMPLED_INSTRUMENTS,
  SOUND_LIBRARY_PATH,
  type SampledDrum,
  type SampledInstrumentId,
} from "./sound-catalog";
import { parseRecordedGroove, type RecordedGroove } from "./music/recorded";
import { parseRecordedComp, type RecordedComp } from "./music/recorded-comp";
import { parseBassPhrases, type BassPhrases } from "./music/walking-phrases";

/** One velocity layer of an instrument: MIDI note → the paths of its takes. */
interface InstrumentLayer {
  velocity: number;
  files: Record<string, string[]>;
}

interface Manifest {
  instruments: Record<
    string,
    {
      name: string;
      release: number;
      notes: number[];
      /** Optional velocity layers with several takes of each note; `notes` stays the fallback. */
      layers?: InstrumentLayer[];
    }
  >;
  drums: Record<string, string>;
  /** Optional velocity layers per drum (velocity 0–1, nearest wins); `drums` stays the fallback. */
  drumLayers?: Record<string, { velocity: number; path: string }[]>;
  /** Recorded drum grooves by lab.patterns groove name (see music/recorded.ts). */
  grooves?: Record<string, string>;
  /** Recorded comping by name (see music/recorded-comp.ts). */
  comping?: Record<string, string>;
  /** Walking-bass phrases by style, "walking" and "two-feel" (see music/walking-phrases.ts). */
  bassPhrases?: Record<string, string>;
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

/** A velocity layer, decoded: one set of buffers per take. */
export interface LoadedLayer {
  velocity: number;
  takes: Tone.ToneAudioBuffers[];
}

/**
 * The layer for a note at `velocity` (0–1), nearest wins, and the gain that keeps loudness
 * proportional to velocity (each layer is recorded at its own velocity's loudness). Pure.
 */
export function pickLayer<T extends { velocity: number }>(
  layers: readonly T[],
  velocity: number,
): { layer: T; gain: number } | undefined {
  let best = layers[0];
  if (!best) return undefined;
  for (const layer of layers)
    if (
      Math.abs(layer.velocity - velocity) < Math.abs(best.velocity - velocity)
    )
      best = layer;
  return { layer: best, gain: velocity / Math.max(best.velocity, 0.05) };
}

/**
 * A Tone.Sampler that, once given velocity layers, plays each note from the layer nearest its
 * velocity (a softly played string sounds different, not only quieter) and takes turns between the
 * recorded takes of a note, so a repeated note is never the same recording twice in a row. Without
 * layers it is a plain sampler.
 */
export class LayeredSampler extends Tone.Sampler {
  private layers: LoadedLayer[] = [];
  private turn = 0;

  setLayers(layers: LoadedLayer[]) {
    this.layers = layers.filter((layer) => layer.takes.length);
  }

  get layered() {
    return this.layers.length > 0;
  }

  triggerAttack(
    notes: Tone.Unit.Frequency | Tone.Unit.Frequency[],
    time?: Tone.Unit.Time,
    velocity: Tone.Unit.NormalRange = 1,
  ): this {
    const picked = pickLayer(this.layers, velocity);
    if (!picked) return super.triggerAttack(notes, time, velocity);
    const self = this as unknown as { _buffers: Tone.ToneAudioBuffers };
    const own = self._buffers;
    try {
      for (const note of Array.isArray(notes) ? notes : [notes]) {
        const takes = picked.layer.takes;
        self._buffers = takes[this.turn++ % takes.length]!;
        super.triggerAttack(note, time, Math.min(2, picked.gain));
      }
    } finally {
      self._buffers = own;
    }
    return this;
  }
}

const fetchManifest = (base: URL) => {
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

const grooves = new Map<string, Promise<RecordedGroove | null>>();

/**
 * A real drummer's bars for a groove ("rock", "funk", "shuffle"...), or null when there are none or
 * they can't be fetched: the band then plays the groove's programmed pattern. Never rejects.
 */
export function loadRecordedGroove(
  name: string,
  base = new URL(SOUND_LIBRARY_PATH, import.meta.url),
): Promise<RecordedGroove | null> {
  let key: string;
  try {
    key = new URL(`grooves/#${name}`, base).href;
  } catch {
    return Promise.resolve(null);
  }
  let groove = grooves.get(key);
  if (!groove) {
    groove = (async () => {
      const path = (await fetchManifest(base))?.grooves?.[name];
      if (!path) return null;
      const response = await fetch(new URL(path, base).href);
      return response.ok ? parseRecordedGroove(await response.json()) : null;
    })().catch(() => null);
    grooves.set(key, groove);
    void groove.then((found) => {
      if (!found) grooves.delete(key);
    });
  }
  return groove;
}

const comps = new Map<string, Promise<RecordedComp | null>>();
const phrases = new Map<string, Promise<BassPhrases | null>>();

/**
 * Real walking-bass phrases ("walking" or "two-feel"), or null when there are none or they can't be
 * fetched: the bass then walks by rule. Never rejects.
 */
export function loadBassPhrases(
  name: string,
  base = new URL(SOUND_LIBRARY_PATH, import.meta.url),
): Promise<BassPhrases | null> {
  let key: string;
  try {
    key = new URL(`bass-phrases/#${name}`, base).href;
  } catch {
    return Promise.resolve(null);
  }
  let found = phrases.get(key);
  if (!found) {
    found = (async () => {
      const path = (await fetchManifest(base))?.bassPhrases?.[name];
      if (!path) return null;
      const response = await fetch(new URL(path, base).href);
      return response.ok ? parseBassPhrases(await response.json()) : null;
    })().catch(() => null);
    phrases.set(key, found);
    void found.then((result) => {
      if (!result) phrases.delete(key);
    });
  }
  return found;
}

/**
 * A real guitarist's comping by name ("rock", "bossa", "jazz"...; see compNameFor), or null when there
 * is none or it can't be fetched: the band then plays its written rhythms. Never rejects.
 */
export function loadRecordedComp(
  name: string,
  base = new URL(SOUND_LIBRARY_PATH, import.meta.url),
): Promise<RecordedComp | null> {
  let key: string;
  try {
    key = new URL(`comping/#${name}`, base).href;
  } catch {
    return Promise.resolve(null);
  }
  let comp = comps.get(key);
  if (!comp) {
    comp = (async () => {
      const path = (await fetchManifest(base))?.comping?.[name];
      if (!path) return null;
      const response = await fetch(new URL(path, base).href);
      return response.ok ? parseRecordedComp(await response.json()) : null;
    })().catch(() => null);
    comps.set(key, comp);
    void comp.then((found) => {
      if (!found) comps.delete(key);
    });
  }
  return comp;
}

export function createSampleLibrary(
  output: () => Tone.ToneAudioNode,
  base = new URL(SOUND_LIBRARY_PATH, import.meta.url),
) {
  const samplers = new Map<string, LayeredSampler>();
  // Every sampler made for an instrument (the main one and each effects bus's copy), for its layers.
  const copies = new Map<string, Set<LayeredSampler>>();
  const layersOf = new Map<string, LoadedLayer[]>();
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

  const getManifest = () => fetchManifest(base);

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

  const make = (id: string, destination: Tone.InputNode) => {
    const source = made.get(id)!;
    const sampler = new LayeredSampler({
      urls: source.urls,
      release: source.release,
      volume:
        -6 +
        ((SAMPLED_INSTRUMENTS as readonly { id: string; gain?: number }[]).find(
          (instrument) => instrument.id === id,
        )?.gain ?? 0),
    }).connect(destination);
    const layers = layersOf.get(id);
    if (layers) sampler.setLayers(layers);
    let all = copies.get(id);
    if (!all) copies.set(id, (all = new Set()));
    all.add(sampler);
    return sampler;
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
    // Playable from here on; the layers below only make it sound better.
    samplers.set(id, make(id, output()));
    if (entry.layers?.length) {
      // Velocity layers are a bonus: if any file fails, the instrument stays on its plain samples.
      try {
        const loaded = await Promise.all(
          entry.layers.map(async (layer) => {
            const count = Math.max(
              ...Object.values(layer.files).map((paths) => paths.length),
            );
            const takes = await Promise.all(
              Array.from({ length: count }, async (_, take) => {
                const set: Record<number, Tone.ToneAudioBuffer> = {};
                await Promise.all(
                  Object.entries(layer.files).map(async ([note, paths]) => {
                    // A note with fewer takes repeats its last one.
                    set[Number(note)] = await fetchBuffer(
                      paths[Math.min(take, paths.length - 1)]!,
                    );
                  }),
                );
                return new Tone.ToneAudioBuffers({ urls: set });
              }),
            );
            return { velocity: layer.velocity, takes };
          }),
        );
        layersOf.set(id, loaded);
        for (const sampler of copies.get(id) ?? []) sampler.setLayers(loaded);
      } catch (error) {
        console.warn(
          `Couldn't load the ${id} velocity layers; using one sample per note.`,
          error,
        );
      }
    }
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
    /** A loaded instrument's rendered notes and their decoded samples (a drone plays them), or undefined. */
    samples(id: SampledInstrumentId) {
      const source = made.get(id);
      if (!source) return undefined;
      return {
        notes: Object.keys(source.urls)
          .map(Number)
          .sort((a, b) => a - b),
        buffer: (note: number) => source.urls[note]!,
      };
    },
    /** A new sampler for a loaded instrument (sharing its decoded samples), or undefined if not loaded. */
    copy(id: SampledInstrumentId, destination: Tone.InputNode) {
      return made.has(id) ? make(id, destination) : undefined;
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
