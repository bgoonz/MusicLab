import { apiFetch, isTemporaryError, withRetry } from "@practice-lab/protocol";
import * as Tone from "tone";
import {
  SAMPLED_INSTRUMENTS,
  SOUND_LIBRARY_PATH,
  type SampledDrum,
  type SampledInstrumentId,
} from "./sound-catalog";
import { parseRecordedGroove, type RecordedGroove } from "../music/drums/recorded";
import { parseRecordedComp, type RecordedComp } from "../music/comping/recorded-comp";
import { parseBassPhrases, type BassPhrases } from "../music/bass/walking-phrases";
import {
  DEFAULT_SOUND_SET,
  nearestSample,
  resolveSoundSet,
  samplePath,
  type ManifestInstrument,
  type SoundSet,
} from "./sound-sets";

export {
  DEFAULT_SOUND_SET,
  nearestSample,
  resolveSoundSet,
  samplePath,
  type ManifestInstrument,
  type SoundSet,
};

/** Instrument id → the set the musician chose (Settings › Instrument sounds), for every library on the page. */
let soundChoices: Readonly<Record<string, string>> = {};

/**
 * Play these sets instead of the defaults (instrument id → set id; unknown ones are ignored). A
 * loaded instrument changes over the next time it plays, keeping its old samples until the new ones are in.
 */
export function setSoundChoices(
  choices: Readonly<Record<string, string>> | null | undefined,
) {
  soundChoices = Object.freeze({ ...(choices ?? {}) });
}

interface Manifest {
  instruments: Record<string, ManifestInstrument>;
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

declare const __SOUND_VERSIONS__: Readonly<Record<string, string>> | undefined;

/**
 * A short hash of each folder of the sound library ("" for the files at its top, manifest.json
 * among them), written into the sandbox's build (apps/sandbox/vite.config.ts). Empty elsewhere.
 */
const SOUND_VERSIONS: Readonly<Record<string, string>> =
  typeof __SOUND_VERSIONS__ === "object" && __SOUND_VERSIONS__
    ? __SOUND_VERSIONS__
    : {};

/**
 * A file of the sound library with its folder's version on it (`piano/60.mp3?v=3f2a9c1b04`), so the
 * host can let browsers keep it for a year: a changed file is a new address. Other addresses, and
 * any without a version, are returned as they are. Pure.
 */
export function versioned(
  url: string,
  base: URL,
  versions: Readonly<Record<string, string>> = SOUND_VERSIONS,
): string {
  if (!url.startsWith(base.href) || url.includes("?")) return url;
  const path = url.slice(base.href.length);
  const slash = path.indexOf("/");
  const version = versions[slash < 0 ? "" : path.slice(0, slash)];
  return version ? `${url}?v=${version}` : url;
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

/** Who is told that samples couldn't be loaded (the host, which says so to the musician), and whether it was. */
let onFailure: (() => void) | null = null;
let failureTold = false;

/**
 * Call `listener` the first time an instrument's or the drums' samples can't be fetched on this page
 * (a synth then stands in for them), once only: a musician needs to hear why it sounds different, not
 * be told again on every retry. Velocity layers that fail aren't counted (the plain samples still play).
 */
export function onSampleFailure(listener: (() => void) | null) {
  onFailure = listener;
}

function sampleFailed() {
  if (failureTold || !onFailure) return;
  failureTold = true;
  try {
    onFailure();
  } catch {
    /* the host's notice is a courtesy: never let it break sound */
  }
}

/** For tests: forget that the failure was told. */
export function resetSampleFailure() {
  failureTold = false;
  onFailure = null;
}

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

  /**
   * Play from these samples from now on (another set of the instrument). Notes sounding play on; the
   * old buffers are shared with other samplers, so they are let go, not disposed.
   */
  replaceSamples(
    urls: Record<number, Tone.ToneAudioBuffer>,
    release: number,
    layers: LoadedLayer[],
  ) {
    (this as unknown as { _buffers: Tone.ToneAudioBuffers })._buffers =
      new Tone.ToneAudioBuffers({ urls: {} });
    for (const [note, buffer] of Object.entries(urls))
      this.add(Number(note) as Tone.Unit.MidiNote, buffer);
    this.release = release;
    this.setLayers(layers);
  }

  get layered() {
    return this.layers.length > 0;
  }

  /**
   * Notes sounding whose end is already set. Tone forgets a note once its release is scheduled (as
   * triggerAttackRelease does at once), so releaseAll() missed them: a held note went on under the music
   * bus Stop had faded, and was heard again when the bus opened (19 December 2026). With when each one's
   * release begins: Tone's stop() first undoes the one before, so a note already fading would jump back to full.
   */
  private ending = new Map<Tone.ToneBufferSource, number>();

  triggerRelease(
    notes: Tone.Unit.Frequency | Tone.Unit.Frequency[],
    time?: Tone.Unit.Time,
  ): this {
    const active = (
      this as unknown as {
        _activeSources: Map<number, Tone.ToneBufferSource[]>;
      }
    )._activeSources;
    const releasedAt = this.toSeconds(time);
    for (const note of Array.isArray(notes) ? notes : [notes])
      for (const source of active.get(Tone.Frequency(note).toMidi()) ?? []) {
        this.ending.set(source, releasedAt);
        const ended = source.onended;
        source.onended = (one) => {
          this.ending.delete(source);
          ended(one);
        };
      }
    return super.triggerRelease(notes, time);
  }

  releaseAll(time?: Tone.Unit.Time): this {
    const at = this.toSeconds(time);
    for (const [source, releasedAt] of this.ending)
      if (releasedAt > at) source.stop(at);
    this.ending.clear();
    for (const source of this.holding) source.stop(at);
    this.holding.clear();
    return super.releaseAll(time);
  }

  /** Notes held down like a key (hold), which only their own release or Stop ends. */
  private holding = new Set<Tone.ToneBufferSource>();

  /**
   * Start a note that sounds until the returned function ends it. Tone ends every note of a pitch at once,
   * so it is kept apart from the others: the same pitch played meanwhile ends without it.
   */
  hold(
    note: Tone.Unit.Frequency,
    time: number,
    velocity: number,
  ): (at: number) => void {
    const active = (
      this as unknown as {
        _activeSources: Map<number, Tone.ToneBufferSource[]>;
      }
    )._activeSources;
    const midi = Math.round(Tone.Frequency(note).toMidi());
    const others = active.get(midi) ?? [];
    active.set(midi, []);
    this.triggerAttack(note, time, velocity);
    const own = active.get(midi) ?? [];
    active.set(midi, others);
    for (const source of own) {
      this.holding.add(source);
      const ended = source.onended;
      source.onended = (one) => {
        this.holding.delete(source);
        ended(one);
      };
    }
    return (at) => {
      for (const source of own)
        if (this.holding.delete(source)) source.stop(at);
    };
  }

  triggerAttack(
    notes: Tone.Unit.Frequency | Tone.Unit.Frequency[],
    time?: Tone.Unit.Time,
    velocity: Tone.Unit.NormalRange = 1,
  ): this {
    const picked = pickLayer(this.layers, velocity);
    if (!picked) return super.triggerAttack(notes, time, velocity);
    const self = this as unknown as {
      _buffers: Tone.ToneAudioBuffers;
      _findClosest(midi: number): number;
    };
    const own = self._buffers;
    try {
      for (const note of Array.isArray(notes) ? notes : [notes]) {
        const takes = picked.layer.takes;
        const take = takes[this.turn++ % takes.length]!;
        // The plain sample this note would play from. Layers arrive after the plain samples and
        // note by note (samples load on demand), so a take may not have it yet: play it plain.
        const midi = Math.round(Tone.Frequency(note).toMidi());
        const closest = midi - self._findClosest(midi);
        if (!take.has(closest)) {
          super.triggerAttack(note, time, velocity);
          continue;
        }
        self._buffers = take;
        try {
          super.triggerAttack(note, time, Math.min(2, picked.gain));
        } finally {
          self._buffers = own;
        }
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
    manifest = apiFetch("once", versioned(url, base))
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
      const response = await apiFetch(
        "once",
        versioned(new URL(path, base).href, base),
      );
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
      const response = await apiFetch(
        "once",
        versioned(new URL(path, base).href, base),
      );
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
      const response = await apiFetch(
        "once",
        versioned(new URL(path, base).href, base),
      );
      return response.ok ? parseRecordedComp(await response.json()) : null;
    })().catch(() => null);
    comps.set(key, comp);
    void comp.then((found) => {
      if (!found) comps.delete(key);
    });
  }
  return comp;
}

/**
 * What a sample library has loaded or asked for: whole instruments, and the sample notes and drums
 * already in (`notes`, `drums`) or still on their way (`pendingNotes`, `pendingDrums`).
 */
export interface SampleCarry {
  whole: (SampledInstrumentId | "drums")[];
  notes: Partial<Record<SampledInstrumentId, number[]>>;
  pendingNotes: Partial<Record<SampledInstrumentId, number[]>>;
  drums: SampledDrum[];
  pendingDrums: SampledDrum[];
}

export function createSampleLibrary(
  output: () => Tone.ToneAudioNode,
  base = new URL(SOUND_LIBRARY_PATH, import.meta.url),
) {
  const samplers = new Map<string, LayeredSampler>();
  // Every sampler made for an instrument (the main one and each effects bus's copy), for its layers.
  const copies = new Map<string, Set<LayeredSampler>>();
  const layersOf = new Map<string, LoadedLayer[]>();
  // What each loaded sampler is built from (it grows as notes arrive), so an effects bus can have its own copy.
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
  /** Plain samples asked for, by instrument and sample note; each resolves once it is in the samplers. */
  const notesLoading = new Map<string, Map<number, Promise<boolean>>>();
  /** Velocity-layer files asked for, by instrument and sample note. */
  const layerNotes = new Map<string, Set<number>>();
  /** Plain drum samples asked for, by drum; and how many are still on their way. */
  const drumsLoading = new Map<string, Promise<boolean>>();
  let drumsPending = 0;
  const drumLayersAsked = new Set<string>();
  /** Each instrument's sample notes, once its manifest entry has been read. */
  const manifestNotes = new Map<string, readonly number[]>();
  /** Instruments and "drums" a load has been asked for, from the moment it's asked. */
  const requested = new Set<string>();

  const getManifest = () => fetchManifest(base);

  const fetchBuffer = (path: string) => {
    const url = versioned(new URL(path, base).href, base);
    let buffer = buffers.get(url);
    if (!buffer) {
      buffer = withRetry("once", () => Tone.ToneAudioBuffer.fromUrl(url), {
        // Tone's words for an answer that isn't the sound (a 503); it doesn't say which status.
        temporary: (error) =>
          isTemporaryError(error) ||
          /could not load url/.test(String((error as Error)?.message)),
      }).then(trimLeadingSilence);
      buffers.set(url, buffer);
      buffer.catch(() => buffers.delete(url));
    }
    return buffer;
  };

  /** The set each instrument's samples are from (Settings › Instrument sounds), once one was loaded. */
  const active = new Map<string, string>();
  /** The set each sampler plays from: one still on an older set is moved over once the new one is in. */
  const samplerSet = new WeakMap<LayeredSampler, string>();
  /** Sets that couldn't be loaded on this page ("violin/ms-basic"): the default plays instead. */
  const failedSets = new Set<string>();
  /** A change of set on its way, by instrument, so it is started once. */
  const switching = new Map<string, string>();
  /** The manifest, once read, so a change of set can be noticed without waiting. */
  let manifestRead: Manifest | null = null;

  const setFor = (id: string, entry: ManifestInstrument) =>
    resolveSoundSet(entry, soundChoices[id], (set) =>
      failedSets.has(`${id}/${set}`),
    );

  /**
   * From now on `id` loads from `set`. What was asked of the old set is forgotten (its samplers keep
   * playing it until the new samples are in: see moveSamplers).
   */
  const useSet = (id: string, set: string) => {
    const before = active.get(id);
    active.set(id, set);
    if (before === undefined || before === set) return;
    notesLoading.delete(id);
    layerNotes.delete(id);
    layersOf.delete(id);
    made.delete(id);
    manifestNotes.delete(id);
  };

  /** Move every sampler of `id` still on an older set onto the samples loaded now. */
  const moveSamplers = (id: string) => {
    const set = active.get(id);
    const source = made.get(id);
    if (set === undefined || !source) return;
    for (const sampler of copies.get(id) ?? [])
      if (samplerSet.get(sampler) !== set) {
        sampler.replaceSamples(
          source.urls,
          source.release,
          layersOf.get(id) ?? [],
        );
        samplerSet.set(sampler, set);
      }
  };

  const make = (id: string, destination: Tone.InputNode) => {
    const source = made.get(id)!;
    const sampler = new LayeredSampler({
      urls: { ...source.urls },
      release: source.release,
      volume:
        -6 +
        ((SAMPLED_INSTRUMENTS as readonly { id: string; gain?: number }[]).find(
          (instrument) => instrument.id === id,
        )?.gain ?? 0),
    }).connect(destination);
    const layers = layersOf.get(id);
    if (layers) sampler.setLayers(layers);
    samplerSet.set(sampler, active.get(id) ?? DEFAULT_SOUND_SET);
    let all = copies.get(id);
    if (!all) copies.set(id, (all = new Set()));
    all.add(sampler);
    return sampler;
  };

  /**
   * Load the plain samples of `id` that `midis` play from (all of its notes when `midis` is
   * undefined), from the set the musician chose, and make or grow its samplers. Resolves false when
   * the instrument isn't in the library; rejects when a sample can't be fetched. A chosen set that
   * can't be fetched gives way to the default. The velocity layers for these notes follow: awaited
   * with `withLayers`, else in the background.
   */
  async function loadNotes(
    id: SampledInstrumentId,
    midis: readonly number[] | undefined,
    withLayers: boolean,
  ): Promise<boolean> {
    const manifest = await getManifest();
    // No manifest is a failed fetch (offline, say), not an instrument the library lacks.
    if (!manifest) throw new Error("The sound library couldn't be fetched.");
    manifestRead = manifest;
    const entry = manifest.instruments[id];
    if (!entry) return false;
    const chosen = setFor(id, entry);
    try {
      return await loadSet(id, chosen.id, chosen.set, midis, withLayers);
    } catch (error) {
      if (chosen.id === (entry.set ?? DEFAULT_SOUND_SET)) throw error;
      failedSets.add(`${id}/${chosen.id}`);
      console.warn(
        `Couldn't load the ${id} sound "${chosen.id}"; playing its default instead.`,
        error,
      );
      return loadNotes(id, midis, withLayers);
    }
  }

  async function loadSet(
    id: SampledInstrumentId,
    setId: string,
    set: SoundSet,
    midis: readonly number[] | undefined,
    withLayers: boolean,
  ): Promise<boolean> {
    useSet(id, setId);
    manifestNotes.set(id, set.notes);
    const wanted = [
      ...new Set(
        midis === undefined
          ? set.notes
          : midis
              .filter(Number.isFinite)
              .map((midi) => nearestSample(set.notes, Math.round(midi)))
              .filter((note): note is number => note !== undefined),
      ),
    ];
    let asked = notesLoading.get(id);
    if (!asked) notesLoading.set(id, (asked = new Map()));
    const waits = wanted.map((note) => {
      let pending = asked.get(note);
      if (!pending) {
        pending = fetchBuffer(samplePath(id, set, note)).then((buffer) => {
          // Another set took over while this one was on its way.
          if (active.get(id) !== setId) return true;
          let source = made.get(id);
          if (!source)
            made.set(id, (source = { urls: {}, release: set.release }));
          source.urls[note] = buffer;
          for (const sampler of copies.get(id) ?? [])
            if (samplerSet.get(sampler) === setId)
              sampler.add(note as Tone.Unit.MidiNote, buffer);
          return true;
        });
        asked.set(note, pending);
        // A failed fetch can be tried again next time.
        pending.catch(() => asked.delete(note));
      }
      return pending;
    });
    await Promise.all(waits);
    if (active.get(id) !== setId) return true;
    // Playable from here on; the layers only make it sound better.
    moveSamplers(id);
    if (!samplers.has(id) && made.has(id)) samplers.set(id, make(id, output()));
    const layers = loadLayers(id, setId, set, wanted);
    if (withLayers) await layers;
    return true;
  }

  /** The velocity layers of these sample notes, as a bonus: a file that fails leaves them plain. */
  async function loadLayers(
    id: SampledInstrumentId,
    setId: string,
    set: SoundSet,
    notes: readonly number[],
  ) {
    if (!set.layers?.length) return;
    let asked = layerNotes.get(id);
    if (!asked) layerNotes.set(id, (asked = new Set()));
    const fresh = notes.filter(
      (note) =>
        !asked.has(note) && set.layers!.some((layer) => layer.files[note]),
    );
    if (!fresh.length) return;
    for (const note of fresh) asked.add(note);
    // One set of buffers per take of each layer, filled note by note as files arrive.
    let loaded = layersOf.get(id);
    if (!loaded) {
      loaded = set.layers.map((layer) => {
        const count = Math.max(
          1,
          ...Object.values(layer.files).map((paths) => paths.length),
        );
        return {
          velocity: layer.velocity,
          takes: Array.from(
            { length: count },
            () => new Tone.ToneAudioBuffers({ urls: {} }),
          ),
        };
      });
      layersOf.set(id, loaded);
    }
    const layers = loaded;
    try {
      const files = await Promise.all(
        set.layers.map((layer) =>
          Promise.all(
            fresh.map(async (note) => {
              const paths = layer.files[note] ?? [];
              return {
                note,
                takes: await Promise.all(
                  paths.map((path) => fetchBuffer(path)),
                ),
              };
            }),
          ),
        ),
      );
      if (active.get(id) !== setId) return;
      files.forEach((layerFiles, index) => {
        const takes = layers[index]!.takes;
        for (const { note, takes: buffers } of layerFiles) {
          if (!buffers.length) continue;
          // A note with fewer takes repeats its last one.
          takes.forEach((take, t) =>
            take.add(note, buffers[Math.min(t, buffers.length - 1)]!),
          );
        }
      });
      for (const sampler of copies.get(id) ?? [])
        if (samplerSet.get(sampler) === setId) sampler.setLayers(layers);
    } catch (error) {
      for (const note of fresh) asked.delete(note);
      console.warn(
        `Couldn't load the ${id} velocity layers; using one sample per note.`,
        error,
      );
    }
  }

  /**
   * Load the plain samples of these drums (the whole kit when `names` is undefined). Their velocity
   * layers follow: awaited with `withLayers`, else in the background.
   */
  async function loadDrums(
    names: readonly string[] | undefined,
    withLayers: boolean,
  ) {
    const manifest = await getManifest();
    if (!manifest) throw new Error("The sound library couldn't be fetched.");
    const kit = manifest.drums ?? {};
    const wanted = (names ?? Object.keys(kit)).filter((name) => kit[name]);
    if (!Object.keys(kit).length) return false;
    await Promise.all(
      wanted.map((name) => {
        let pending = drumsLoading.get(name);
        if (!pending) {
          drumsPending += 1;
          pending = fetchBuffer(kit[name]!)
            .then((buffer) => {
              drums.set(name, buffer);
              return true;
            })
            .finally(() => (drumsPending -= 1));
          drumsLoading.set(name, pending);
          pending.catch(() => drumsLoading.delete(name));
        }
        return pending;
      }),
    );
    const layers = Promise.all(
      wanted
        .filter(
          (name) => manifest.drumLayers?.[name] && !drumLayersAsked.has(name),
        )
        .map(async (name) => {
          drumLayersAsked.add(name);
          try {
            const loaded = await Promise.all(
              manifest.drumLayers![name]!.map(async (layer) => ({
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
            drumLayersAsked.delete(name);
            console.warn(
              `Couldn't load the ${name} velocity layers; using one sample.`,
              error,
            );
          }
        }),
    );
    if (withLayers) await layers;
    return true;
  }

  /**
   * `work`, with a failure warned about and turned into false (the synth stands in); a load that
   * failed or found nothing can be asked for again.
   */
  const softly = (name: string, work: Promise<boolean>) =>
    work
      .catch((error: unknown) => {
        console.warn(
          `Couldn't load the ${name} samples; using a synth instead.`,
          error,
        );
        sampleFailed();
        return false;
      })
      .then((ok) => {
        if (!ok) requested.delete(name);
        return ok;
      });

  /**
   * When the musician chose another set for a loaded instrument (setSoundChoices), start loading it:
   * the same notes from the new set, or all of it when all was asked for. The old samples play until then.
   */
  const followChoice = (id: SampledInstrumentId) => {
    const entry = manifestRead?.instruments[id];
    const now = active.get(id);
    if (!entry || now === undefined) return;
    const wanted = setFor(id, entry).id;
    if (wanted === now) {
      switching.delete(id);
      return;
    }
    if (switching.get(id) === wanted) return;
    switching.set(id, wanted);
    const notes = [...(notesLoading.get(id)?.keys() ?? [])];
    let work: Promise<boolean>;
    if (loading.has(id)) {
      loading.delete(id);
      work = api.load(id);
    } else work = softly(id, loadNotes(id, notes, false));
    void work.finally(() => {
      if (switching.get(id) === wanted) switching.delete(id);
    });
  };

  /** Instruments being loaded from the note that was played outwards (see playedFirst). */
  const filling = new Set<string>();

  /**
   * A whole instrument, the notes being played first: waiting for every file before any could sound
   * took 9 s on a slow phone. Then an octave either side, where the next notes likely are, then the rest.
   * A file that fails (fetchBuffer has tried it twice by then) keeps none of the others back and isn't
   * asked for again here: the note asks for it the next time it is played.
   */
  async function playedFirst(
    id: SampledInstrumentId,
    midis: readonly number[],
  ) {
    const missing = new Set<number>();
    let failure: unknown;
    const ask = async (wanted: readonly number[]) => {
      try {
        return await loadNotes(id, wanted, false);
      } catch (error) {
        const all = manifestNotes.get(id);
        if (!all) throw error; // the list of files itself didn't come
        failure ??= error;
        const files = wanted.map((midi) => nearestSample(all, midi)!);
        const asked = notesLoading.get(id);
        await Promise.allSettled(files.map((file) => asked?.get(file)));
        for (const file of files) if (!asked?.has(file)) missing.add(file);
        return true;
      }
    };
    filling.add(id);
    try {
      if (!(await ask(midis))) return false;
      const all = manifestNotes.get(id)!;
      const near = midis.flatMap((midi) =>
        Array.from(
          { length: 25 },
          (_, i) => nearestSample(all, midi - 12 + i)!,
        ),
      );
      await ask(near.filter((note) => !missing.has(note)));
      if (!missing.size) return await loadNotes(id, undefined, true);
      const rest = all.filter((note) => !missing.has(note));
      if (rest.length) await loadNotes(id, rest, true);
      throw failure;
    } finally {
      filling.delete(id);
    }
  }

  const api = {
    /**
     * Start (or join) loading a whole instrument or the whole drum kit, velocity layers included; the
     * samples `first` plays from come before the others, and can be played as soon as they are in.
     * Resolves to whether it's available.
     */
    load(
      name: SampledInstrumentId | "drums",
      first: readonly number[] = [],
    ): Promise<boolean> {
      requested.add(name);
      let pending = loading.get(name);
      if (!pending) {
        pending = softly(
          name,
          name === "drums"
            ? loadDrums(undefined, true)
            : first.length
              ? playedFirst(name, first)
              : loadNotes(name, undefined, true),
        );
        loading.set(name, pending);
        void pending.then((ok) => {
          if (!ok) loading.delete(name);
        });
      }
      return pending;
    },
    /**
     * Load only the samples these MIDI notes play from (the nearest sample of each), so a tool can
     * play them right without the rest of the instrument; their velocity layers follow in the
     * background. Resolves to whether they're available.
     */
    loadNotes(id: SampledInstrumentId, midis: readonly number[]) {
      // None (an empty chart): nothing is asked for, so the first note played still fetches it.
      if (!midis.length) return Promise.resolve(true);
      requested.add(id);
      return softly(id, loadNotes(id, midis, false));
    },
    /** Load only these drums' samples; their velocity layers follow in the background. */
    loadDrums(names: readonly SampledDrum[]) {
      requested.add("drums");
      return softly("drums", loadDrums(names, false));
    },
    /**
     * Whether the sample `midi` plays from is loaded or on its way (true when the instrument isn't
     * known yet, so nothing is asked twice). Ask for it with loadNotes otherwise.
     */
    hasNote(id: SampledInstrumentId, midi: number) {
      const asked = notesLoading.get(id);
      const all = manifestNotes.get(id);
      if (!asked || !all) return true;
      const note = nearestSample(all, Math.round(midi));
      return note === undefined || asked.has(note);
    },
    /**
     * Whether `midi` sounds right from what is loaded. False only while an instrument is filling up from
     * the first note played and this one would be another note's sample, stretched over half an octave.
     */
    reaches(id: SampledInstrumentId, midi: number) {
      const source = made.get(id);
      if (!filling.has(id) || !source) return true;
      const loaded = nearestSample(Object.keys(source.urls).map(Number), midi);
      return (
        loaded === undefined ||
        Math.abs(loaded - midi) <= 6 ||
        loaded === nearestSample(manifestNotes.get(id) ?? [], midi)
      );
    },
    /** Whether any load (of any part) of an instrument or the drums has been asked for. */
    asked(name?: SampledInstrumentId | "drums") {
      return name === undefined ? requested.size > 0 : requested.has(name);
    },
    sampler(id: SampledInstrumentId) {
      followChoice(id);
      return samplers.get(id);
    },
    /** What this library has loaded or asked for (see restore). */
    snapshot(): SampleCarry {
      const notes: SampleCarry["notes"] = {};
      const pendingNotes: SampleCarry["pendingNotes"] = {};
      for (const [id, asked] of notesLoading) {
        const urls = made.get(id)?.urls ?? {};
        const all = [...asked.keys()];
        notes[id as SampledInstrumentId] = all.filter((note) => note in urls);
        pendingNotes[id as SampledInstrumentId] = all.filter(
          (note) => !(note in urls),
        );
      }
      return {
        whole: [...loading.keys()] as (SampledInstrumentId | "drums")[],
        notes,
        pendingNotes,
        drums: [...drums.keys()] as SampledDrum[],
        pendingDrums: [...drumsLoading.keys()].filter(
          (name) => !drums.has(name),
        ) as SampledDrum[],
      };
    },
    /**
     * Ask for what another library had (the files come from the shared cache). What it had is in at
     * once, and the returned promise waits for that; what it was still waiting for follows (whoever
     * asked for it is still waiting on the old library's promise for the same files).
     */
    restore(carry: SampleCarry): Promise<unknown> {
      for (const name of carry.whole) void this.load(name);
      const ready = Promise.all([
        ...Object.entries(carry.notes).map(([id, notes]) =>
          notes?.length
            ? this.loadNotes(id as SampledInstrumentId, notes)
            : undefined,
        ),
        carry.drums.length ? this.loadDrums(carry.drums) : undefined,
      ]);
      void ready.then(() => {
        for (const [id, notes] of Object.entries(carry.pendingNotes))
          if (notes?.length)
            void this.loadNotes(id as SampledInstrumentId, notes);
        if (carry.pendingDrums.length) void this.loadDrums(carry.pendingDrums);
      });
      return ready;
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
      followChoice(id);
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
    /** Whether drum samples have loaded and none asked for is still on its way. */
    drumsLoaded() {
      return drums.size > 0 && drumsPending === 0;
    },
    releaseAll() {
      for (const sampler of samplers.values()) sampler.releaseAll();
    },
  };
  return api;
}

export type SampleLibrary = ReturnType<typeof createSampleLibrary>;
