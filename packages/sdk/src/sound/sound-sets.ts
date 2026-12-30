/**
 * The sound library's instruments and the sets of samples each can play (Settings › Instrument sounds):
 * plain data and pure functions, without Tone, so the app's Settings page can use them too.
 */

/** One velocity layer of an instrument: MIDI note → the paths of its takes. */
export interface InstrumentLayer {
  velocity: number;
  files: Record<string, string[]>;
}

/**
 * One recorded set of an instrument's samples. The plain sample of `note` is `files[note]`, else
 * `<dir>/<note>.mp3`, where `dir` defaults to the instrument's id.
 */
export interface SoundSet {
  /** What the musician sees under Settings › Instrument sounds, e.g. "Recorded (VSCO 2)". */
  label?: string;
  release: number;
  notes: number[];
  dir?: string;
  files?: Record<string, string>;
  /** Optional velocity layers with several takes of each note; the plain samples stay the fallback. */
  layers?: InstrumentLayer[];
}

/**
 * An instrument in the manifest: its default set's samples, plus the other sets a musician can
 * choose instead (`sets`, by id; `set` names the default's id). Manifests from before sets have neither.
 */
export interface ManifestInstrument extends SoundSet {
  name: string;
  set?: string;
  sets?: Record<string, SoundSet>;
}

/** The id an instrument's default set goes by when the manifest doesn't name it. */
export const DEFAULT_SOUND_SET = "default";

/**
 * The set to play for an instrument: the musician's choice when the manifest has it (and `skip`
 * doesn't rule it out, as a set that failed to load), else the default. Pure.
 */
export function resolveSoundSet(
  entry: ManifestInstrument,
  choice: string | undefined,
  skip: (set: string) => boolean = () => false,
): { id: string; set: SoundSet } {
  const fallback = entry.set ?? DEFAULT_SOUND_SET;
  const chosen =
    choice && choice !== fallback && Object.hasOwn(entry.sets ?? {}, choice)
      ? entry.sets![choice]
      : undefined;
  return chosen && !skip(choice!)
    ? { id: choice!, set: chosen }
    : { id: fallback, set: entry };
}

/** Where a set's plain sample of `note` is, relative to the library. Pure. */
export function samplePath(id: string, set: SoundSet, note: number): string {
  return set.files?.[note] ?? `${set.dir ?? id}/${note}.mp3`;
}

/**
 * The sample a sampler plays `midi` from: the nearest of `notes`, the higher one on a tie (as
 * Tone.Sampler picks). Pure.
 */
export function nearestSample(
  notes: readonly number[],
  midi: number,
): number | undefined {
  let best: number | undefined;
  for (const note of notes) {
    if (
      best === undefined ||
      Math.abs(note - midi) < Math.abs(best - midi) ||
      (Math.abs(note - midi) === Math.abs(best - midi) && note > best)
    )
      best = note;
  }
  return best;
}
