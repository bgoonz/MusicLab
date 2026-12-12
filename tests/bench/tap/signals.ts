/**
 * What the tap bench plays into the onset detector: clicks and claps at known sample positions, over
 * the sounds a microphone picks up beside them. Deterministic from a seed.
 *
 * An attack's true time is the first sample whose level reaches a tenth of the attack's own peak. The
 * same rule serves every attack, synthetic or recorded (a recording starts with a little silence from
 * its mp3), and a tap is placed so that sample lands where the plan says.
 */
import { clapAudio } from "../../../packages/sdk/src/input/clap-audio";
import { phoneMic, pinkNoise } from "../tuner/conditions";
import { loadNote, RATE } from "../tuner/samples";

export interface Attack {
  name: string;
  /** A recorded sample from the band's kit (needs a decoder), or made here. */
  recorded: boolean;
  /** The metronome's own clicks, which aren't a player's taps. */
  metronome?: boolean;
  /** The attack on its own, peak 1, at RATE. */
  render(seed: number): Float32Array;
}

function normalize(samples: Float32Array) {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  return samples.map((v) => v / (peak || 1));
}

/** Tone's envelope as the SDK's click synths use it: a 1 ms linear attack, an exponential fall. */
function click(hz: number, decay: number, wave: (phase: number) => number) {
  const out = new Float32Array(Math.round(0.08 * RATE));
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const envelope = t < 0.001 ? t / 0.001 : Math.exp(-(t - 0.001) / decay);
    out[i] = envelope * wave(2 * Math.PI * hz * t);
  }
  return out;
}

const triangle = (phase: number) => (2 / Math.PI) * Math.asin(Math.sin(phase));

const sample = (file: string) => () =>
  normalize(loadNote(file).slice(0, Math.round(0.35 * RATE)));

export const ATTACKS: readonly Attack[] = [
  // lab.sound.click "beep" (a sine at 1175 Hz, 40 ms decay) and "wood" (a triangle, 25 ms).
  {
    name: "beep click",
    recorded: false,
    metronome: true,
    render: () => normalize(click(1175, 0.008, Math.sin)),
  },
  {
    name: "wood click",
    recorded: false,
    metronome: true,
    render: () => normalize(click(900, 0.005, triangle)),
  },
  {
    name: "clap (made)",
    recorded: false,
    render: (seed) =>
      normalize(
        clapAudio({
          sampleRate: RATE,
          seconds: 0.25,
          claps: [{ time: 0, level: 0.5 }],
          seed,
        }),
      ),
  },
  { name: "clap (kit)", recorded: true, render: sample("drums/clap.mp3") },
  { name: "claves", recorded: true, render: sample("drums/claves.mp3") },
  { name: "rim", recorded: true, render: sample("drums/rim.mp3") },
  {
    name: "woodblock",
    recorded: true,
    render: sample("drums/woodblock-high.mp3"),
  },
];

export function onsetIndex(samples: Float32Array) {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  return samples.findIndex((v) => Math.abs(v) >= peak * 0.1);
}

export const CONDITIONS = [
  "quiet room",
  "noisy room",
  "click running",
  "phone mic",
] as const;
export type Condition = (typeof CONDITIONS)[number];

/** Attack peaks at the microphone: loud, ordinary, quiet. The detector needs 0.02 RMS. */
export const LEVELS = [0.5, 0.2, 0.06] as const;

/** A tap every BEAT, as when playing along at 120 BPM, each off the beat by up to MAX_OFFSET. */
export const BEAT = 0.5;
export const MAX_OFFSET = 0.06;
const LEAD = 0.5;
/** The running metronome's peak at the microphone. */
export const CLICK_LEVEL = 0.15;

function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Track {
  audio: Float32Array;
  /** True attack time of each tap, seconds. */
  taps: number[];
  /** How far each tap is off its beat, seconds (what a tool is trying to measure). */
  offsets: number[];
  /** Times of the metronome's clicks in the audio. */
  clicks: number[];
}

export function track(options: {
  attack: Attack;
  condition: Condition;
  level: number;
  taps: number;
  seed: number;
}): Track {
  const { attack, condition, level, taps, seed } = options;
  const next = random(seed);
  const out = new Float32Array(Math.round((LEAD + taps * BEAT + 0.5) * RATE));
  const add = (samples: Float32Array, at: number, gain: number) => {
    for (let i = 0; i < samples.length; i++) {
      const k = at + i;
      if (k >= 0 && k < out.length) out[k]! += gain * samples[i]!;
    }
  };
  const times: number[] = [];
  const offsets: number[] = [];
  for (let n = 0; n < taps; n++) {
    const sound = attack.render(seed * 1000 + n);
    const beat = Math.round((LEAD + n * BEAT) * RATE);
    const at = beat + Math.round((next() * 2 - 1) * MAX_OFFSET * RATE);
    add(sound, at - onsetIndex(sound), level);
    times.push(at / RATE);
    offsets.push((at - beat) / RATE);
  }
  const clicks: number[] = [];
  if (condition === "click running") {
    const beep = ATTACKS[0]!.render(0);
    const lag = onsetIndex(beep);
    for (let n = 0; n < taps; n++) {
      const beat = Math.round((LEAD + n * BEAT) * RATE);
      add(beep, beat - lag, CLICK_LEVEL);
      clicks.push(beat / RATE);
    }
  }
  // A room is never silent: pink noise, a little in a quiet room and more in a noisy one.
  const noise = pinkNoise(
    out.length,
    condition === "noisy room" ? 0.02 : 0.002,
    seed,
  );
  for (let i = 0; i < out.length; i++) out[i]! += noise[i]!;
  return {
    audio: condition === "phone mic" ? phoneMic(out, RATE) : out,
    taps: times,
    offsets,
    clicks,
  };
}
