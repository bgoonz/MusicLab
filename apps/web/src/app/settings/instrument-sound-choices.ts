import { apiFetch } from "@practice-lab/protocol";
import {
  nearestSample,
  resolveSoundSet,
  samplePath,
  type ManifestInstrument,
} from "@practice-lab/sdk/sound-sets";
import { SANDBOX_ORIGIN } from "../../config";
import { preferPlayback } from "../../services/sound/audio-session";

/** The sound library, served by the sandbox (apps/sandbox/public/sounds/ms-basic). */
export const SOUND_LIBRARY = `${SANDBOX_ORIGIN}/sounds/ms-basic/`;

export interface SoundChoice {
  /** The instrument's id in the library ("electric-guitar"). */
  id: string;
  name: string;
  /** The default set's id. */
  defaultSet: string;
  /** Every set it can play, the default first. */
  sets: { id: string; label: string }[];
  entry: ManifestInstrument;
}

/** The instruments that have more than one set, in the library's order. Pure. */
export function soundChoices(manifest: unknown): SoundChoice[] {
  const instruments = (manifest as { instruments?: unknown } | null)
    ?.instruments;
  if (!instruments || typeof instruments !== "object") return [];
  return Object.entries(instruments as Record<string, ManifestInstrument>)
    .filter(([, entry]) => entry?.sets && Object.keys(entry.sets).length > 0)
    .map(([id, entry]) => {
      const defaultSet = entry.set ?? "default";
      return {
        id,
        name: entry.name,
        defaultSet,
        sets: [
          { id: defaultSet, label: entry.label ?? defaultSet },
          ...Object.entries(entry.sets!)
            .filter(([set]) => set !== defaultSet)
            .map(([set, value]) => ({ id: set, label: value.label ?? set })),
        ],
        entry,
      };
    });
}

let manifest: Promise<SoundChoice[]> | null = null;

/**
 * The instruments with a choice of sound, from the sandbox's manifest (asked for again each visit to
 * Settings, past the year-long cache the sandbox gives its sounds). Rejects when it can't be fetched.
 */
export function loadSoundChoices(): Promise<SoundChoice[]> {
  manifest ??= apiFetch("read", `${SOUND_LIBRARY}manifest.json`, {
    cache: "no-cache",
  })
    .then((response) => {
      if (!response.ok) throw new Error(`manifest ${response.status}`);
      return response.json();
    })
    .then(soundChoices)
    .catch((error: unknown) => {
      manifest = null;
      throw error;
    });
  return manifest;
}

/** The notes of the preview: a rising arpeggio in the middle of the instrument's range. */
const PHRASE = [0, 4, 7, 12, 7];
const STEP = 0.28;

/**
 * What the preview of `set` plays: each note with the sample it is played from and how much faster.
 * Pure.
 */
export function previewNotes(
  choice: SoundChoice,
  set: string,
): { at: number; path: string; rate: number; length: number }[] {
  const { set: sound } = resolveSoundSet(choice.entry, set);
  const notes = sound.notes;
  if (!notes.length) return [];
  const low = notes[0]!;
  const high = notes.at(-1)!;
  // The root a little below the middle, so the octave above stays in range.
  const root = Math.max(low, Math.round((low + high) / 2) - 6);
  return PHRASE.map((step, index) => {
    const midi = root + step;
    const sample = nearestSample(notes, midi) ?? low;
    return {
      at: index * STEP,
      path: samplePath(choice.id, sound, sample),
      rate: 2 ** ((midi - sample) / 12),
      length: index === PHRASE.length - 1 ? 1.2 : STEP * 1.6,
    };
  });
}

/**
 * Plays a short phrase on one set of an instrument, so the musician can hear it before choosing. Only
 * that set's few samples are fetched, and only when asked. One audio context, made on the first press
 * and closed with `close`.
 */
export function createSoundPreview() {
  let context: AudioContext | null = null;
  let playing: { stop(): void } | null = null;
  /** Counts the presses: one still loading when the next comes stays silent. */
  let presses = 0;
  const decoded = new Map<string, Promise<AudioBuffer>>();

  const buffer = (ctx: AudioContext, path: string) => {
    let found = decoded.get(path);
    if (!found) {
      found = apiFetch("read", new URL(path, SOUND_LIBRARY).href, {
        cache: "no-cache",
      })
        .then((response) => {
          if (!response.ok) throw new Error(`${path} ${response.status}`);
          return response.arrayBuffer();
        })
        .then((bytes) => ctx.decodeAudioData(bytes));
      decoded.set(path, found);
      found.catch(() => decoded.delete(path));
    }
    return found;
  };

  return {
    /** Play the phrase; resolves once it has started (rejects when the samples can't be fetched). */
    async play(choice: SoundChoice, set: string) {
      const press = ++presses;
      playing?.stop();
      playing = null;
      preferPlayback();
      // Made and resumed inside the press (an iPhone keeps a context made later suspended).
      context ??= new AudioContext();
      const ctx = context;
      void ctx.resume().catch(() => {});
      const notes = previewNotes(choice, set);
      const buffers = await Promise.all(
        notes.map((note) => buffer(ctx, note.path)),
      );
      if (ctx.state === "closed" || press !== presses) return;
      const now = ctx.currentTime + 0.05;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.7, now);
      out.connect(ctx.destination);
      const sources = notes.map((note, index) => {
        const source = ctx.createBufferSource();
        source.buffer = buffers[index]!;
        source.playbackRate.setValueAtTime(note.rate, now);
        const gain = ctx.createGain();
        const start = now + note.at;
        const end = start + note.length;
        gain.gain.setValueAtTime(1, start);
        gain.gain.setValueAtTime(1, end);
        gain.gain.linearRampToValueAtTime(0, end + 0.15);
        source.connect(gain).connect(out);
        source.start(start);
        source.stop(end + 0.2);
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
        };
        return source;
      });
      const last =
        now + Math.max(...notes.map((note) => note.at + note.length));
      const timer = window.setTimeout(
        () => out.disconnect(),
        (last - ctx.currentTime + 0.5) * 1000,
      );
      playing = {
        stop() {
          window.clearTimeout(timer);
          const t = ctx.currentTime;
          out.gain.cancelScheduledValues(t);
          out.gain.setValueAtTime(out.gain.value, t);
          out.gain.linearRampToValueAtTime(0, t + 0.03);
          for (const source of sources)
            try {
              source.stop(t + 0.05);
            } catch {
              /* already stopped */
            }
        },
      };
    },
    close() {
      playing?.stop();
      playing = null;
      if (context && context.state !== "closed")
        void context.close().catch(() => {});
      context = null;
      decoded.clear();
    },
  };
}
