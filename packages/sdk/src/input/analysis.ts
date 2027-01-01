/**
 * Pure analysis for musical input: pitch detection, onset detection, MIDI parsing and scoring.
 * No browser APIs here, so all of it is unit-tested and the onset detector can also run inside
 * an AudioWorklet.
 */

const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

export interface PitchReading {
  /** Detected frequency in Hz. */
  hz: number;
  /** Nearest MIDI note. */
  midi: number;
  /** Nearest note name with octave, e.g. "A4". */
  note: string;
  /** How far from that note, -50 to +50 cents. */
  cents: number;
  /** 0–1: how clearly pitched the sound is. */
  clarity: number;
}

/** Name, MIDI number and cents offset for a frequency. */
export function describePitch(hz: number, clarity = 1): PitchReading {
  const exact = 69 + 12 * Math.log2(hz / 440);
  const midi = Math.round(exact);
  return {
    hz,
    midi,
    note: `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`,
    cents: Math.round((exact - midi) * 100),
    clarity,
  };
}

/** Cents between a frequency and a target MIDI note (positive = sharp). */
export function centsFrom(hz: number, targetMidi: number) {
  return Math.round(
    1200 * Math.log2(hz / (440 * 2 ** ((targetMidi - 69) / 12))),
  );
}

export function rms(samples: Float32Array) {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i]! * samples[i]!;
  return Math.sqrt(sum / Math.max(1, samples.length));
}

export { detectPitch } from "./pitch";

export interface Onset {
  /** Audio-clock time of the attack. */
  time: number;
  /** Loudness of the attack, 0–1 (RMS at its peak, the first 5 ms). */
  level: number;
  /**
   * How much of the attack is above about 1 kHz, 0–1: a clap or a click is bright (0.5 and up), a
   * marimba, piano or bass note dull. Tells a clap from the tool's own note through the speaker.
   */
  bright?: number;
}

/**
 * Finds note attacks (claps, plucks, taps, tongued notes) in a stream of audio blocks: a jump in
 * short-term energy well above the recent average, in the whole signal or in its top end.
 *
 * The top end (above about 1 kHz, where a clap's energy is and a marimba, piano or bass note's
 * mostly isn't) finds a clap while the tool's own notes ring through the speaker, which hid the clap
 * from the whole-signal average. Both bands also need to clear a noise floor that follows the
 * quietest recent level, so a noisy room doesn't trigger by itself; each fires once as it rises and
 * re-arms only well under its threshold, on an envelope that rises at once and falls over 10 ms, so
 * the ragged tail of a clap doesn't fire again.
 *
 * A busy device loses some of the sound: Chromium then puts exact zeros where one or two of the microphone's
 * 10 ms buffers were, and the note coming back counted as an attack nobody played. Zeros of that length are
 * a hole, and the detector goes on as it was before it. Of any other length they are silence: a gated
 * microphone and an instrument plugged straight in have exact zeros between real notes.
 *
 * Self-contained so it can be copied into an AudioWorklet as source text.
 */
export class OnsetDetector {
  sampleRate: number;
  ratio: number;
  minLevel: number;
  refractory: number;
  /** How far above the noise floor an attack must be. */
  floorRatio: number;
  /** The top band: its cutoff (Hz) and how far above its recent average an attack must be. */
  highCut: number;
  highRatio: number;
  highFloorRatio: number;
  slow = 0;
  slowHigh = 0;
  floor = 0;
  floorHigh = 0;
  envelope = 0;
  envelopeHigh = 0;
  /** Two one-pole high-pass stages (about 1.2 kHz): their last input and output samples. */
  highPass = [0, 0, 0, 0];
  armed = true;
  armedHigh = true;
  lastOnset = -Infinity;
  /** The last attack's peak in each band, for telling its tail from a new attack. */
  lastPeak = 0;
  lastPeakHigh = 0;
  /** An attack being measured: its peak over the first 5 ms is its level. */
  pending: {
    time: number;
    peak: number;
    peakHigh: number;
    hops: number;
  } | null = null;
  /** Exact zeros in a row up to now, and the state as they began. */
  zeros = 0;
  before = [0, 0, 0, 0, 0, 0, 0, 0];
  /** When the first block arrived: the averages need about 100 ms of the room before they mean anything. */
  began: number | null = null;

  constructor(options: {
    sampleRate: number;
    ratio?: number;
    minLevel?: number;
    refractory?: number;
    floorRatio?: number;
    highCut?: number;
    highRatio?: number;
    highFloorRatio?: number;
  }) {
    this.sampleRate = options.sampleRate;
    this.ratio = options.ratio ?? 2.5;
    // Let a soft lead-in through in quiet. In a noisy room the measured floor dominates.
    this.minLevel = options.minLevel ?? 0.006;
    // Long enough for a clap's two palms (a flam), short enough for a clap 50 ms after the tool's note.
    this.refractory = options.refractory ?? 0.04;
    this.floorRatio = options.floorRatio ?? 4.75;
    this.highFloorRatio = options.highFloorRatio ?? 2;
    this.highCut = options.highCut ?? 2000;
    this.highRatio = options.highRatio ?? 2;
  }

  /** One or two lost buffers of 10 ms, to two samples: a gap between real notes is hardly ever that exact. */
  isHole(zeros: number) {
    const buffer = this.sampleRate / 100;
    return Math.abs(zeros - buffer) <= 2 || Math.abs(zeros - 2 * buffer) <= 2;
  }

  /** Note the state as zeros begin (into the same array: this runs on the audio thread). */
  remember() {
    const { before } = this;
    before[0] = this.slow;
    before[1] = this.slowHigh;
    before[2] = this.floor;
    before[3] = this.floorHigh;
    before[4] = this.envelope;
    before[5] = this.envelopeHigh;
    before[6] = Number(this.armed);
    before[7] = Number(this.armedHigh);
  }

  /** Go on as if the zeros hadn't been. */
  goBack() {
    const { before } = this;
    this.slow = before[0]!;
    this.slowHigh = before[1]!;
    this.floor = before[2]!;
    this.floorHigh = before[3]!;
    this.envelope = before[4]!;
    this.envelopeHigh = before[5]!;
    this.armed = before[6] === 1;
    this.armedHigh = before[7] === 1;
  }

  /** The top band: two one-pole high-pass stages. */
  high(sample: number, a: number) {
    const state = this.highPass;
    const first = a * (state[1]! + sample - state[0]!);
    const second = a * (state[3]! + first - state[2]!);
    state[0] = sample;
    state[1] = first;
    state[2] = first;
    state[3] = second;
    return second;
  }

  /** Feed one block of samples starting at `startTime`; returns any attacks in it. */
  process(block: Float32Array, startTime: number): Onset[] {
    const onsets: Onset[] = [];
    const hop = 64;
    if (this.began === null) this.began = startTime;
    const a = 1 / (1 + (2 * Math.PI * this.highCut) / this.sampleRate);
    const state = this.highPass;
    for (let offset = 0; offset < block.length; offset += hop) {
      let sum = 0;
      let sumHigh = 0;
      const end = Math.min(block.length, offset + hop);
      for (let i = offset; i < end; i++) {
        const sample = block[i]!;
        if (sample === 0) {
          if (this.zeros++ === 0) this.remember();
          continue;
        }
        if (this.zeros === 1) this.high(0, a);
        else if (this.zeros > 1) {
          if (this.isHole(this.zeros)) {
            this.goBack();
            // The sound jumps here: a click the top band would take for an attack.
            state[0] = sample;
          } else state.fill(0);
        }
        this.zeros = 0;
        const second = this.high(sample, a);
        sum += sample * sample;
        sumHigh += second * second;
      }
      const level = Math.sqrt(sum / (end - offset));
      const levelHigh = Math.sqrt(sumHigh / (end - offset));
      const time = startTime + offset / this.sampleRate;
      const seconds = (end - offset) / this.sampleRate;
      const release = Math.exp(-seconds / 0.01);
      const previous = this.envelope;
      const previousHigh = this.envelopeHigh;
      this.envelope = Math.max(level, this.envelope * release);
      this.envelopeHigh = Math.max(levelHigh, this.envelopeHigh * release);

      if (this.pending) {
        this.pending.peak = Math.max(this.pending.peak, level);
        this.pending.peakHigh = Math.max(this.pending.peakHigh, levelHigh);
        if (++this.pending.hops >= 4) {
          const { peak, peakHigh } = this.pending;
          this.lastPeak = peak;
          this.lastPeakHigh = peakHigh;
          onsets.push({
            time: this.pending.time,
            level: peak,
            bright: peak > 0 ? Math.min(1, peakHigh / peak) : 0,
          });
          this.pending = null;
        }
      }

      const threshold = Math.max(
        this.minLevel,
        this.slow * this.ratio,
        this.floor * this.floorRatio,
      );
      const thresholdHigh = Math.max(
        this.minLevel * 0.5,
        this.slowHigh * this.highRatio,
        this.floorHigh * this.highFloorRatio,
      );
      // Ringing percussion can swell again around 50 ms. Require a hit as strong as the
      // first at that point, easing off quickly for faster passages. A sharp rise out of a
      // dip (three times the preceding envelope) can still be a distinct, softer note.
      const since = time - this.lastOnset;
      const fade = Math.exp((0.05 - since) / 0.016);
      const rose =
        (this.armed &&
          this.envelope > threshold &&
          (this.envelope > this.lastPeak * fade || level > previous * 3)) ||
        (this.armedHigh &&
          this.envelopeHigh > thresholdHigh &&
          (this.envelopeHigh > this.lastPeakHigh * fade ||
            levelHigh > previousHigh * 3));
      // Re-armed only well under the threshold, so a decaying note hovering at it doesn't chatter.
      if (this.envelope > threshold) this.armed = false;
      else if (this.envelope < threshold * 0.5) this.armed = true;
      if (this.envelopeHigh > thresholdHigh) this.armedHigh = false;
      else if (this.envelopeHigh < thresholdHigh * 0.5) this.armedHigh = true;
      // Only a dull first attack can give way early to a brighter one. Otherwise the
      // main burst of a clap can look like a second hit after its quiet lead-in.
      // A soft clap after a metronome click may never exceed the click's peak, so
      // also listen for a fresh rise in treble once the click has died down.
      const freshTreble =
        previousHigh < this.lastPeakHigh * 0.4 &&
        levelHigh > previousHigh * 2 &&
        levelHigh > level * 0.3;
      const jump =
        since > 0.008 &&
        this.envelopeHigh > thresholdHigh &&
        this.lastPeakHigh < this.lastPeak * 0.27 &&
        (this.envelopeHigh > this.lastPeakHigh * 3 || freshTreble);
      if (
        ((rose && since > this.refractory) || jump) &&
        !this.pending &&
        time - this.began >= 0.1
      ) {
        this.pending = { time, peak: level, peakHigh: levelHigh, hops: 0 };
        this.lastOnset = time;
      }

      // Slow-moving average of the recent level (about 100 ms).
      const alpha = 1 - Math.exp(-seconds / 0.1);
      this.slow += (level - this.slow) * alpha;
      this.slowHigh += (levelHigh - this.slowHigh) * alpha;
      // The noise floor drops to a quiet moment within 50 ms and creeps up over about 3 s; while it
      // settles, it follows the room both ways.
      const down = 1 - Math.exp(-seconds / 0.05);
      const up = 1 - Math.exp(-seconds / (time - this.began < 0.1 ? 0.03 : 3));
      this.floor += (level - this.floor) * (level < this.floor ? down : up);
      this.floorHigh +=
        (levelHigh - this.floorHigh) * (levelHigh < this.floorHigh ? down : up);
    }
    return onsets;
  }
}

export interface MidiNoteEvent {
  /** "note-on" or "note-off" (a note-on with velocity 0 counts as off). */
  type: "note-on" | "note-off";
  midi: number;
  note: string;
  /** 0–1. */
  velocity: number;
  channel: number;
}

/** Parse a raw MIDI message; returns null for anything other than note on/off. */
export function parseMidiMessage(
  data: ArrayLike<number>,
): MidiNoteEvent | null {
  if (data.length < 3) return null;
  const status = data[0]! & 0xf0;
  const channel = (data[0]! & 0x0f) + 1;
  const midi = data[1]! & 0x7f;
  const velocity = data[2]! & 0x7f;
  if (status !== 0x90 && status !== 0x80) return null;
  const on = status === 0x90 && velocity > 0;
  return {
    type: on ? "note-on" : "note-off",
    midi,
    note: describePitch(440 * 2 ** ((midi - 69) / 12)).note,
    velocity: velocity / 127,
    channel,
  };
}

/**
 * MIDI messages in, note events out, the way a keyboard player hears them: with the sustain pedal
 * (controller 64) down, a released key keeps sounding until the pedal comes up; "all notes off" and
 * "all sound off" (controllers 123 and 120) end every held note, so none sticks. Keep one per input.
 */
export function createMidiNoteStream() {
  /** Per channel: keys down, keys released under the pedal, and whether the pedal is down. */
  const channels = new Map<
    number,
    { down: Set<number>; sustained: Set<number>; pedal: boolean }
  >();
  const state = (channel: number) => {
    let found = channels.get(channel);
    if (!found)
      channels.set(
        channel,
        (found = { down: new Set(), sustained: new Set(), pedal: false }),
      );
    return found;
  };
  const off = (midi: number, channel: number): MidiNoteEvent => ({
    type: "note-off",
    midi,
    note: describePitch(440 * 2 ** ((midi - 69) / 12)).note,
    velocity: 0,
    channel,
  });
  return {
    /** The note events one raw message becomes (often none or one). */
    read(data: ArrayLike<number>): MidiNoteEvent[] {
      if (data.length < 3) return [];
      const status = data[0]! & 0xf0;
      const channel = (data[0]! & 0x0f) + 1;
      const ch = state(channel);
      if (status === 0xb0) {
        const controller = data[1]! & 0x7f;
        const value = data[2]! & 0x7f;
        if (controller === 64) {
          ch.pedal = value >= 64;
          if (ch.pedal) return [];
          const released = [...ch.sustained];
          ch.sustained.clear();
          return released.map((midi) => off(midi, channel));
        }
        if (controller === 120 || controller === 123) {
          const ended = [...new Set([...ch.down, ...ch.sustained])];
          ch.down.clear();
          ch.sustained.clear();
          return ended.map((midi) => off(midi, channel));
        }
        return [];
      }
      const note = parseMidiMessage(data);
      if (!note) return [];
      if (note.type === "note-on") {
        // A key struck again under the pedal: end the ringing note first, so on and off still pair up.
        const again = ch.sustained.delete(note.midi);
        ch.down.add(note.midi);
        return again ? [off(note.midi, channel), note] : [note];
      }
      if (!ch.down.delete(note.midi))
        return ch.sustained.has(note.midi) ? [] : [note];
      if (ch.pedal) {
        ch.sustained.add(note.midi);
        return [];
      }
      return [note];
    },
  };
}

export interface TimingResult {
  /** Each matched note: when it was due, when it was played, and the error in seconds (positive = late). */
  hits: { expected: number; played: number; error: number }[];
  /** Expected times nobody played. */
  missed: number[];
  /** Played times that matched nothing. */
  extra: number[];
  /** Mean absolute error in seconds, or null with no hits. */
  meanAbsError: number | null;
  /** Mean signed error: negative = rushing, positive = dragging. */
  meanError: number | null;
}

/** Match played times to expected ones (closest first, each used once) within `window` seconds. */
export function scoreTiming(
  expected: number[],
  played: number[],
  window = 0.1,
): TimingResult {
  const pairs: { e: number; p: number; distance: number }[] = [];
  expected.forEach((e, ei) =>
    played.forEach((p, pi) => {
      const distance = Math.abs(p - e);
      if (distance <= window) pairs.push({ e: ei, p: pi, distance });
    }),
  );
  pairs.sort((a, b) => a.distance - b.distance);
  const usedE = new Set<number>();
  const usedP = new Set<number>();
  const hits: TimingResult["hits"] = [];
  for (const pair of pairs) {
    if (usedE.has(pair.e) || usedP.has(pair.p)) continue;
    usedE.add(pair.e);
    usedP.add(pair.p);
    hits.push({
      expected: expected[pair.e]!,
      played: played[pair.p]!,
      error: played[pair.p]! - expected[pair.e]!,
    });
  }
  hits.sort((a, b) => a.expected - b.expected);
  const mean = (values: number[]) =>
    values.length ? values.reduce((s, v) => s + v, 0) / values.length : null;
  return {
    hits,
    missed: expected.filter((_, i) => !usedE.has(i)),
    extra: played.filter((_, i) => !usedP.has(i)),
    meanAbsError: mean(hits.map((h) => Math.abs(h.error))),
    meanError: mean(hits.map((h) => h.error)),
  };
}
