import * as Tone from "tone";
import { SOUND_LIBRARY_PATH, type SampledDrum, type SampledInstrumentId } from "./sound-catalog";

interface Manifest {
  instruments: Record<string, { name: string; release: number; notes: number[] }>;
  drums: Record<string, string>;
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
  return first > 0 && first < data.length ? buffer.slice(first / buffer.sampleRate) : buffer;
}

/**
 * The sampled instrument library served by the sandbox (rendered from MuseScore's MS Basic
 * SoundFont). Everything loads on demand and is cached by the browser after the first time.
 */
export function createSampleLibrary(output: () => Tone.ToneAudioNode, base = new URL(SOUND_LIBRARY_PATH, import.meta.url)) {
  let manifest: Promise<Manifest | null> | null = null;
  const samplers = new Map<string, Tone.Sampler>();
  const drums = new Map<string, Tone.ToneAudioBuffer>();
  const loading = new Map<string, Promise<boolean>>();

  const getManifest = () =>
    (manifest ??= fetch(new URL("manifest.json", base))
      .then((response) => (response.ok ? (response.json() as Promise<Manifest>) : null))
      .catch(() => null));

  const fetchBuffer = async (path: string) => trimLeadingSilence(await Tone.ToneAudioBuffer.fromUrl(new URL(path, base).href));

  async function loadInstrument(id: SampledInstrumentId) {
    const entry = (await getManifest())?.instruments[id];
    if (!entry) return false;
    const urls: Record<number, Tone.ToneAudioBuffer> = {};
    await Promise.all(entry.notes.map(async (note) => {
      urls[note] = await fetchBuffer(`${id}/${note}.mp3`);
    }));
    samplers.set(id, new Tone.Sampler({ urls, release: entry.release, volume: -6 }).connect(output()));
    return true;
  }

  async function loadDrums() {
    const entries = Object.entries((await getManifest())?.drums ?? {});
    if (!entries.length) return false;
    await Promise.all(entries.map(async ([name, path]) => {
      drums.set(name, await fetchBuffer(path));
    }));
    return true;
  }

  return {
    /** Start (or join) loading an instrument or the drum kit. Resolves to whether it's available. */
    load(name: SampledInstrumentId | "drums"): Promise<boolean> {
      let pending = loading.get(name);
      if (!pending) {
        pending = (name === "drums" ? loadDrums() : loadInstrument(name)).catch((error: unknown) => {
          console.warn(`Couldn't load the ${name} samples; using a synth instead.`, error);
          loading.delete(name);
          return false;
        });
        loading.set(name, pending);
      }
      return pending;
    },
    sampler(id: SampledInstrumentId) {
      return samplers.get(id);
    },
    drum(name: SampledDrum) {
      return drums.get(name);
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
