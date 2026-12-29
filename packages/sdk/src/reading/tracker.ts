import type { HeardNote } from "./match";

/**
 * Turns the microphone's pitch readings (about 40 a second) and attacks into notes, for checking a
 * melody: a note starts when the pitch settles on a new value (or at an attack) and ends at a
 * silence, a clear change of pitch, or a new attack on the same pitch (repeated notes). Single
 * stray readings (a scrape, an octave slip at the start of a note) don't make notes. Its pitch
 * is the median of its readings, so vibrato and a scoop into the note don't move it.
 *
 * Plain rules rather than a model: hysteresis around the note's pitch, a minimum number of steady
 * readings, and onset splitting, as pYIN/Tony-style note trackers do. Pure, so it's unit-tested.
 */

export interface TrackerOptions {
  /** Semitones the pitch must move to start a new note (default 0.6). */
  change?: number;
  /** Readings in a row at the new pitch before it counts (default 2, about 50 ms). */
  steady?: number;
  /** Seconds without a reading that end a note (default 0.12). */
  gap?: number;
  /** A note must last this long to split it at an attack (default 0.09 s). */
  split?: number;
  /** Readings a note needs to count, unless it began with an attack (default 3). */
  minReadings?: number;
}

interface Reading {
  time: number;
  pitch: number;
}

interface Open {
  start: number;
  attack: boolean;
  readings: Reading[];
  candidate: Reading[];
}

/** Seconds two times of the same moment can differ once each is converted to the audio clock. */
const CLOCK_SLACK = 0.01;

const median = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

export class NoteTracker {
  readonly change: number;
  readonly steady: number;
  readonly gap: number;
  readonly split: number;
  readonly minReadings: number;
  #done: HeardNote[] = [];
  #open: Open | null = null;
  #attack: number | null = null;
  #listeners = new Set<(note: HeardNote) => void>();

  constructor(options: TrackerOptions = {}) {
    this.change = options.change ?? 0.6;
    this.steady = options.steady ?? 2;
    this.gap = options.gap ?? 0.12;
    this.split = options.split ?? 0.09;
    this.minReadings = options.minReadings ?? 3;
  }

  /** Called with each note once it's finished. */
  onNote(listener: (note: HeardNote) => void) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** A pitch reading: `pitch` as fractional MIDI (69.12 = A4, 12 cents sharp). */
  pitch(time: number, pitch: number) {
    if (!Number.isFinite(pitch)) return;
    const open = this.#open;
    const last = open?.readings.at(-1) ?? open?.candidate.at(-1);
    if (open && last && time - last.time > this.gap) this.#close(last.time + 0.025);
    const reading = { time, pitch };
    if (!this.#open) {
      // The microphone gives a pitch some 85 ms after the moment it describes, but an attack at once:
      // readings from before the attack are still the note it ended, not a new one. One taken with the
      // attack counts, though converting both to the audio clock can put it a moment earlier: losing it
      // finds the note 25 ms late (Wait for me then took the next one for the tool's own left hand).
      if (this.#attack !== null && time < this.#attack - CLOCK_SLACK) return;
      const attack = this.#attack !== null && time - this.#attack < 0.2 ? this.#attack : null;
      this.#attack = null;
      this.#open = { start: attack ?? time, attack: attack !== null, readings: [reading], candidate: [] };
      return;
    }
    const current = this.#open;
    const centre = median(current.readings.map((r) => r.pitch));
    if (Math.abs(pitch - centre) <= this.change) {
      current.readings.push(reading);
      current.candidate = [];
      return;
    }
    // Away from the note: a new note only once the new pitch holds steady.
    const previous = current.candidate.at(-1);
    if (previous && Math.abs(previous.pitch - pitch) > this.change) current.candidate = [];
    current.candidate.push(reading);
    if (current.candidate.length >= this.steady) {
      const fresh = current.candidate;
      current.candidate = [];
      // One last reading of the old pitch at the attack isn't a note: the attack is this one's.
      const struck = this.#attack ?? (current.attack && current.readings.length < 2 ? current.start : null);
      const attack = struck !== null && fresh[0]!.time - struck < 0.2 ? struck : null;
      this.#close(fresh[0]!.time);
      this.#attack = null;
      this.#open = { start: attack ?? fresh[0]!.time, attack: attack !== null, readings: fresh, candidate: [] };
    }
  }

  /** An attack (`lab.mic.onOnset`): splits a held pitch into a new note, for repeated notes. */
  onset(time: number) {
    const open = this.#open;
    if (open && time - open.start >= this.split && open.readings.length >= 2) {
      this.#close(time);
    }
    this.#attack = time;
  }

  /** The time now: ends a note when nothing has been heard for a while. */
  tick(now: number) {
    const open = this.#open;
    const last = open?.readings.at(-1);
    if (open && last && now - last.time > this.gap) this.#close(last.time + 0.025);
  }

  /** Finished notes, plus the one sounding now when it's long enough to count. */
  notes(now?: number): HeardNote[] {
    if (now !== undefined) this.tick(now);
    const open = this.#open && this.#describe(this.#open, this.#open.readings.at(-1)?.time ?? this.#open.start);
    return open ? [...this.#done, open] : [...this.#done];
  }

  /** End the note sounding now (at the end of a passage). */
  flush() {
    const open = this.#open;
    if (open) this.#close((open.readings.at(-1)?.time ?? open.start) + 0.025);
  }

  clear() {
    this.#done = [];
    this.#open = null;
    this.#attack = null;
  }

  #describe(open: Open, end: number): HeardNote | null {
    const readings = open.readings;
    if (readings.length < (open.attack ? 2 : this.minReadings)) return null;
    // The first reading often catches the attack or the slide into the note.
    const settled = readings.length >= 4 ? readings.slice(1) : readings;
    return {
      time: open.start,
      pitch: Math.round(median(settled.map((r) => r.pitch)) * 1000) / 1000,
      duration: Math.max(0, Math.round((end - open.start) * 1000) / 1000),
    };
  }

  #close(end: number) {
    const open = this.#open;
    this.#open = null;
    if (!open) return;
    const note = this.#describe(open, end);
    if (!note) return;
    this.#done.push(note);
    for (const listener of this.#listeners) listener(note);
  }
}
