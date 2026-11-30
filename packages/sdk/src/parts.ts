/**
 * Backing parts: named lines of a backing track (chords, bass, drums, click…) with their own
 * volume, mute and solo. Sounds name their part (`{ part: "bass" }`) and are scaled when they are
 * scheduled, so a change can land exactly on a downbeat: each change is kept with the audio time
 * it takes effect. No audio nodes here, so this is unit-tested apart from the audio engine.
 */

export interface PartState {
  /** 0–1. */
  volume: number;
  mute: boolean;
  solo: boolean;
}

export type PartChange = Partial<PartState>;

export interface PartSetOptions {
  /** When the change is heard: "now" (default), "bar" (the next downbeat while playing), or an audio time. */
  at?: "now" | "bar" | number;
}

export interface PartsClock {
  /** The audio clock now. */
  now(): number;
  /** Audio time of the next downbeat while the clock plays, or null when stopped. */
  nextBar(): number | null;
}

interface Timeline {
  /** Changes in the order they take effect; the first is the starting state. */
  changes: { at: number; state: PartState }[];
}

const DEFAULT_STATE: PartState = { volume: 1, mute: false, solo: false };
const MAX_PARTS = 16;
/** Changes older than this (seconds) are folded into the starting state. */
const KEEP_SECONDS = 10;

const clampVolume = (volume: unknown, fallback: number) =>
  typeof volume === "number" && Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : fallback;

export function createParts(clock: PartsClock) {
  const timelines = new Map<string, Timeline>();
  const listeners = new Set<() => void>();

  function timeline(name: string): Timeline {
    let found = timelines.get(name);
    if (!found) {
      if (typeof name !== "string" || !name.trim() || name.length > 40) throw new TypeError("lab.parts: a part name is 1–40 characters");
      if (timelines.size >= MAX_PARTS) throw new RangeError(`lab.parts: at most ${MAX_PARTS} parts`);
      found = { changes: [{ at: -Infinity, state: { ...DEFAULT_STATE } }] };
      timelines.set(name, found);
    }
    return found;
  }

  function stateAt(line: Timeline, time: number): PartState {
    let state = line.changes[0]!.state;
    for (const change of line.changes) {
      if (change.at <= time) state = change.state;
      else break;
    }
    return state;
  }

  const latest = (line: Timeline) => line.changes.at(-1)!.state;

  function prune(line: Timeline) {
    const cutoff = clock.now() - KEEP_SECONDS;
    while (line.changes.length > 1 && line.changes[1]!.at <= cutoff) line.changes.shift();
    line.changes[0]!.at = -Infinity;
  }

  const emit = () => {
    for (const listener of [...listeners]) listener();
  };

  const parts = {
    /** Add parts (with optional starting values) so a mixer can list them before they play. */
    define(...names: string[]) {
      for (const name of names) timeline(name);
      emit();
    },

    /** Part names, in the order they were first used. */
    names(): string[] {
      return [...timelines.keys()];
    },

    /**
     * Change a part: { volume, mute, solo }. With { at: "bar" } the change is heard from the next
     * downbeat (right away when stopped). Returns the audio time it takes effect.
     */
    set(name: string, change: PartChange, options: PartSetOptions = {}): number {
      const line = timeline(name);
      const now = clock.now();
      const at = options.at === "bar" ? clock.nextBar() ?? now : typeof options.at === "number" && Number.isFinite(options.at) ? Math.max(now, options.at) : now;
      const base = latest(line);
      const state: PartState = {
        volume: clampVolume(change.volume, base.volume),
        mute: typeof change.mute === "boolean" ? change.mute : base.mute,
        solo: typeof change.solo === "boolean" ? change.solo : base.solo,
      };
      // Keep the list in time order; a change replaces later ones it overtakes.
      line.changes = line.changes.filter((c) => c.at < at);
      if (line.changes.length === 0) line.changes.push({ at: -Infinity, state: { ...DEFAULT_STATE } });
      line.changes.push({ at, state });
      prune(line);
      emit();
      return at;
    },

    /** A part's settings, including a change still waiting for its downbeat. */
    get(name: string): PartState {
      return { ...latest(timeline(name)) };
    },

    /**
     * How loud a part plays at an audio time, 0–1: its volume, 0 when muted, and 0 when another
     * part is soloed and this one isn't. Sounds with no part always play at 1.
     */
    gain(name?: string, time: number = clock.now()): number {
      if (name === undefined || name === null) return 1;
      const line = timelines.get(name);
      if (!line) return 1;
      const soloing = [...timelines.values()].some((other) => stateAt(other, time).solo);
      const state = stateAt(line, time);
      if (state.mute || (soloing && !state.solo)) return 0;
      return state.volume;
    },

    /** Call `listener` when any part changes. Returns an unsubscribe function. */
    onChange(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return parts;
}

export type Parts = ReturnType<typeof createParts>;
