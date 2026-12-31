import * as Tone from "tone";
import {
  createAudioSession,
  type AudioSession,
  type ContextLike,
} from "./audio-session";
import { Chord, Note } from "tonal";
import { plainSymbol } from "../chords/chord-symbol";
import { createCancelable } from "../timing/cancelable";
import { spellMidi } from "../theory/spelling";
import {
  createEffects,
  type Effects,
  type EffectsInput,
  type FxFactory,
} from "./effects";
import { fadeCopy, loopPlan, sampleFor } from "./drone-loop";
import {
  createSampleLibrary,
  LayeredSampler,
  type SampleCarry,
} from "./samples";
import {
  DRUM_KIT,
  SAMPLED_INSTRUMENTS,
  type SampledDrum,
  type SampledInstrumentId,
} from "./sound-catalog";

/** A pitch: a note name ("C4", "F#3", "Bb"), a MIDI number (0–127) or a frequency in Hz (≥ 128). */
export type Pitch = string | number;

/** Synthesized instruments: always available instantly, and used while samples load. */
export const SYNTH_INSTRUMENTS = ["keys", "synth", "bass"] as const;
export type SynthInstrument = (typeof SYNTH_INSTRUMENTS)[number];
/** Synths the SDK plays itself: the public ones, plus "pad", the stand-in for held instruments. */
type SynthVoice = SynthInstrument | "pad";

/**
 * Instruments taken out of the pickers that a tool or saved setting may still name, and what plays
 * instead. "pad" was cut in the sound review (December 2026; kept in docs/archive/retired-sounds).
 */
export const RETIRED_INSTRUMENTS: Readonly<Record<string, Instrument>> = {
  pad: "strings",
};

/** Every instrument name: sampled ones first (the default is "piano"), then the synths. */
export const INSTRUMENTS = [
  ...SAMPLED_INSTRUMENTS.map((instrument) => instrument.id),
  ...SYNTH_INSTRUMENTS,
] as const;
export type Instrument = SampledInstrumentId | SynthInstrument;

export const DRUMS = Object.keys(DRUM_KIT) as SampledDrum[];
export type Drum = SampledDrum;

/**
 * The SDK's own hooks on lab.sound (lab.band uses them), kept off the tools' API: `track` makes
 * lab.clock.start wait for a load (see whenLoaded), `prefetch` loads notes quietly, waited for by nothing.
 */
export const SOUND_INTERNAL = Symbol("lab.sound internal");
export interface SoundInternal {
  track(work: Promise<unknown>): void;
  prefetch(instrument: Instrument, midis: number[]): void;
  prefetchDrums(names: Drum[]): void;
  /** What the sample library has loaded or asked for, so a renewed sound can ask again (sound-recovery.ts). */
  snapshot(): SampleCarry;
  restore(carry: SampleCarry): void;
}

/**
 * Loads a tool or the band asked for so play can start right (loadNotes, loadDrums), until each
 * settles. lab.clock.start waits for them (whenLoaded) behind the play button's loading cue. Shared by
 * every sound on the page: a renewed sound (sound-recovery.ts) still waits for what the old one asked.
 */
const essentials = new Set<Promise<unknown>>();
function essential<T>(work: Promise<T>): Promise<T> {
  essentials.add(work);
  const done = () => essentials.delete(work);
  work.then(done, done);
  return work;
}

/** How long after the first press the default piano's middle is warmed, unless the tool asked for sounds. */
export const WARM_PIANO_AFTER_MS = 1000;

/** What plays a sampled instrument until its samples have loaded. */
const STAND_IN: Record<SampledInstrumentId, SynthVoice> = {
  piano: "keys",
  "electric-piano": "keys",
  vibraphone: "keys",
  marimba: "keys",
  "nylon-guitar": "synth",
  "steel-guitar": "synth",
  "electric-guitar": "synth",
  "acoustic-bass": "bass",
  "electric-bass": "bass",
  organ: "pad",
  violin: "pad",
  cello: "pad",
  strings: "pad",
  choir: "pad",
  trumpet: "pad",
  trombone: "pad",
  "alto-sax": "pad",
  clarinet: "pad",
  flute: "pad",
  piccolo: "pad",
  oboe: "pad",
  bassoon: "pad",
  "soprano-sax": "pad",
  "tenor-sax": "pad",
  "baritone-sax": "pad",
  "french-horn": "pad",
  tuba: "pad",
  viola: "pad",
  contrabass: "pad",
  banjo: "synth",
};

type SynthDrum = "kick" | "snare" | "hat" | "openhat" | "rim" | "clap";
/** What plays a drum until the sampled kit has loaded. */
const DRUM_STAND_IN: Record<SampledDrum, SynthDrum> = {
  kick: "kick",
  snare: "snare",
  hat: "hat",
  openhat: "openhat",
  rim: "rim",
  clap: "clap",
  "pedal-hat": "hat",
  "tom-low": "kick",
  "tom-mid": "kick",
  "tom-high": "rim",
  crash: "openhat",
  ride: "hat",
  "ride-bell": "rim",
  tambourine: "hat",
  cowbell: "rim",
  shaker: "hat",
  claves: "rim",
  "woodblock-high": "rim",
  "woodblock-low": "rim",
};

/** Sampled instruments that hold a note, so a drone can loop them: bowed, blown, organ and voices. */
export const DRONE_INSTRUMENTS = SAMPLED_INSTRUMENTS.filter(
  (instrument) => instrument.sustain,
).map((instrument) => instrument.id);

const isSynthInstrument = (name: string): name is SynthInstrument =>
  (SYNTH_INSTRUMENTS as readonly string[]).includes(name);
const isSampledInstrument = (name: string): name is SampledInstrumentId =>
  SAMPLED_INSTRUMENTS.some((i) => i.id === name);
/** The instrument that plays for `name`: itself, or what replaced it if it was retired. */
const current = (name: string): string =>
  Object.hasOwn(RETIRED_INSTRUMENTS, name) ? RETIRED_INSTRUMENTS[name]! : name;

export interface NoteOptions {
  instrument?: Instrument;
  /** 0–1, default 0.8. */
  velocity?: number;
  /** An effects bus to play through (lab.parts and lab.band set it); dry if it has never had an effect. */
  bus?: string;
  /**
   * Slide the note's pitch to `to` (a bend, slide or slur): it starts `after` seconds into the note
   * (default 0) and takes `over` seconds (default 0.08). `lab.sound.note` only; chords ignore it.
   */
  glide?: Glide;
  /** A dead (muted) note: a short percussive scratch with only a hint of pitch, as a guitarist's "x". */
  muted?: boolean;
}

export interface Glide {
  to: Pitch;
  /** Seconds after the note starts. Default 0. */
  after?: number;
  /** Seconds the slide takes. Default 0.08. */
  over?: number;
}

export interface ChordOptions extends NoteOptions {
  /** Octave of the chord's root, default 3. */
  octave?: number;
}

export interface SequenceOptions extends NoteOptions {
  /** Time between notes: a Tone time like "8n" or seconds. Default "8n". */
  gap?: string | number;
  /** Length of each note. Default "8n". */
  duration?: string | number;
  /** Start time, default now. */
  time?: number;
}

export interface DroneOptions {
  waveform?: "sine" | "triangle" | "sawtooth" | "square";
  /**
   * A sustaining sampled instrument (organ, strings, cello, choir, flute, …: see DRONE_INSTRUMENTS)
   * instead of a waveform. Its sample loops with a crossfade so it never runs out, re-pitched to the
   * exact frequency. Until the samples load (or if they can't) the waveform plays.
   */
  instrument?: SampledInstrumentId;
  /** 0–1, default 0.4. */
  volume?: number;
  /** Fade-in seconds, default 0.15. */
  fade?: number;
}

export interface Drone {
  setPitch(pitch: Pitch, glideSeconds?: number): void;
  setVolume(volume: number): void;
  stop(fadeSeconds?: number): void;
}

function withOctave(name: string, octave = 4) {
  const parsed = Note.get(name);
  if (parsed.empty) return null;
  return parsed.oct === undefined ? `${parsed.pc}${octave}` : parsed.name;
}

export function toFrequency(pitch: Pitch): number {
  if (typeof pitch === "number") {
    if (!Number.isFinite(pitch) || pitch < 0)
      throw new RangeError(`Invalid pitch ${pitch}`);
    return pitch < 128 ? Tone.Frequency(pitch, "midi").toFrequency() : pitch;
  }
  // "41.2Hz" is a frequency. Numbers below 128 are MIDI notes, so bass pitches need this.
  const hz = /^(\d+(?:\.\d+)?) ?hz$/i.exec(pitch.trim());
  if (hz) {
    const value = Number(hz[1]);
    if (value > 0 && value < 20000) return value;
  }
  const named = withOctave(pitch);
  const frequency = named ? Note.freq(named) : null;
  if (frequency === null || frequency === undefined)
    throw new RangeError(`Unknown note "${pitch}"`);
  return frequency;
}

/** Notes of a chord symbol ("B♭", "CΔ7" too), voiced upward from the root, e.g. ("Cmaj7", 3) → ["C3","E3","G3","B3"]. */
export function voiceChord(symbol: string, octave = 3): string[] {
  const chord = Chord.get(plainSymbol(symbol));
  if (chord.empty || chord.notes.length === 0)
    throw new RangeError(`Unknown chord "${symbol}"`);
  const voiced: string[] = [];
  let previous = -Infinity;
  for (const pc of chord.notes) {
    let midi = Note.midi(`${pc}${octave}`) ?? 60;
    while (midi <= previous) midi += 12;
    previous = midi;
    voiced.push(spellMidi(pc, midi));
  }
  return voiced;
}

/**
 * How far past the audio clock a sound answering a press (a key, a fret) starts: a few render
 * quanta, so it isn't already late when it reaches the audio thread. `Tone.now()` adds Tone's 0.1 s
 * look-ahead, which a player hears as a slow key.
 */
export const PRESS_LEAD = 0.01;

const clamp01 = (value: number | undefined, fallback: number) =>
  value === undefined || !Number.isFinite(value)
    ? fallback
    : Math.min(1, Math.max(0, value));

/** How long a drum sample cut short fades out (seconds): long enough not to click, short enough to choke. */
export const SAMPLE_STOP_FADE = 0.008;

/** Up to this level the soft clipper passes the sound untouched. */
export const SOFT_CLIP_KNEE = 0.8;
/** The level it bends towards and never passes, just under full scale. */
export const SOFT_CLIP_CEILING = 0.995;
/** The loudest input the soft clipper's curve covers (louder input stays at its ceiling). */
const SOFT_CLIP_RANGE = 8;

/**
 * The soft clipper's curve: unchanged up to SOFT_CLIP_KNEE, then bending smoothly (with the same slope
 * at the knee) towards SOFT_CLIP_CEILING, so the sum of many voices rounds off instead of hard-clipping
 * at the speakers, which crackles.
 */
export function softClip(x: number): number {
  const size = Math.abs(x);
  if (size <= SOFT_CLIP_KNEE) return x;
  const room = SOFT_CLIP_CEILING - SOFT_CLIP_KNEE;
  return (
    Math.sign(x) *
    (SOFT_CLIP_KNEE + room * Math.tanh((size - SOFT_CLIP_KNEE) / room))
  );
}

/**
 * Free a node that has finished playing, but not in an offline render (lab.render.wav). Tone runs its
 * timers there before any audio is made, so disposing would cut off a sound that hasn't been rendered
 * yet. The node's own context says which it is: by then the current one is the live one again.
 */
export function disposeLive(node: {
  readonly context: { readonly isOffline: boolean };
  dispose(): unknown;
}) {
  if (!node.context.isOffline) node.dispose();
}

/** The part of a gain the stop gate uses. */
interface GateGain {
  getValueAtTime(time: number): number;
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
  cancelScheduledValues(time: number): unknown;
}

/** How long Stop fades the music (seconds), and how long it keeps it silent with nothing new to play. */
const STOP_FADE = 0.03;
/** A drone's old copies fade out over this long (s) when new ones take over for another pitch. */
const DRONE_HANDOVER_S = 0.3;
const STOP_SILENCE = 2.5;

/**
 * Stop's silence on the music bus: `close` fades it out, `open` opens it for a sound at `at`, or it
 * opens by itself after STOP_SILENCE (by then the longest release has died away). Sounds aren't asked
 * for in the order they are heard, so each earlier one opens it earlier. All times are audio times.
 *
 * Chromium (159) drops a planned change when the sound ends before it is due: the gain stays where it was,
 * and every sound after it is silent. So `keepAwake` must feed the gain something until the time it is given, and
 * `settle`, called as each sound is handed over, sets the gain open itself once its time has passed.
 */
export function createStopGate(keepAwake: (until: number) => void) {
  let fadedAt = 0;
  let opensAt = 0;
  let closed = false;
  return {
    close(gain: GateGain, now: number) {
      closed = true;
      keepAwake(now + STOP_SILENCE + 0.1);
      const level = gain.getValueAtTime(now);
      fadedAt = now + STOP_FADE;
      opensAt = now + STOP_SILENCE;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(level, now);
      gain.linearRampToValueAtTime(0, fadedAt);
      gain.setValueAtTime(0, opensAt);
      gain.linearRampToValueAtTime(1, opensAt + 0.02);
    },
    open(gain: GateGain, now: number, at: number) {
      if (opensAt <= now || at >= opensAt) return;
      opensAt = at;
      const from = Math.max(now, at - 0.01);
      const level = gain.getValueAtTime(now);
      gain.cancelScheduledValues(now);
      // Still fading: finish that first, or what Stop silenced comes back until `at`.
      if (now < fadedAt && from > now) {
        gain.setValueAtTime(level, now);
        gain.linearRampToValueAtTime(0, Math.min(fadedAt, from));
      }
      gain.setValueAtTime(0, from);
      gain.linearRampToValueAtTime(1, Math.max(now + 0.01, at));
    },
    settle(gain: GateGain, now: number) {
      if (!closed || now < opensAt + 0.02) return;
      closed = false;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(1, now);
    },
  };
}

/** A WaveShaper only shapes -1..1, so the input is scaled down first and the curve covers ±8. No delay. */
function softClipper(): [Tone.Gain, Tone.WaveShaper] {
  return [
    new Tone.Gain(1 / SOFT_CLIP_RANGE),
    new Tone.WaveShaper(
      (x) => softClip(x * SOFT_CLIP_RANGE),
      8192 * SOFT_CLIP_RANGE + 1,
    ),
  ];
}

/**
 * Round-robin voices: Tone rejects two notes on one monophonic voice at the same instant,
 * which happens whenever a tool layers sounds on a beat.
 */
function pool<T>(create: () => T, size: number) {
  const voices: T[] = [];
  let next = 0;
  return () => {
    if (voices.length < size) {
      const voice = create();
      voices.push(voice);
      return voice;
    }
    const voice = voices[next % size] as T;
    next += 1;
    return voice;
  };
}

/**
 * Notes on a synth, from the moment they start. PolySynth keeps an end still ahead in a timer that Stop
 * can't reach, and ends whichever note of that pitch sounds by then: one of the next run. So the end waits
 * in the queue Stop empties.
 */
export function playSynth(
  queued: Pick<ReturnType<typeof createCancelable>, "run">,
  synth: Pick<Tone.PolySynth, "triggerAttack" | "triggerRelease">,
  notes: number | number[],
  seconds: number,
  at: number,
  velocity: number,
) {
  synth.triggerAttack(notes, at, velocity);
  queued.run(
    at + seconds,
    () => synth.triggerRelease(notes, at + seconds),
    true,
  );
}

/**
 * Start a note on a synth that sounds until the returned function ends it. PolySynth ends the first note of a
 * pitch it finds, so this one is kept under no pitch: the same one played meanwhile ends itself, not this.
 */
export function holdSynth(
  synth: Pick<Tone.PolySynth, "triggerAttack" | "triggerRelease">,
  note: number,
  at: number,
  velocity: number,
): (at: number) => void {
  const { _activeVoices: active = [] } = synth as unknown as {
    _activeVoices?: {
      midi: number;
      released: boolean;
      voice: { triggerRelease(time: number): void };
    }[];
  };
  const before = active.length;
  synth.triggerAttack(note, at, velocity);
  // No voice was left for it (or another Tone): as any other note.
  const own = active.length > before ? active.at(-1) : undefined;
  if (!own) return (end) => void synth.triggerRelease(note, end);
  own.midi = NaN;
  return (end) => {
    if (own.released) return; // Stop ended it, and its voice may be playing another note by now
    own.released = true;
    own.voice.triggerRelease(end);
  };
}

/**
 * End every note on a synth. PolySynth's releaseAll() doesn't note that they are over, so a note of the
 * same pitch started while one fades would never end: its end would go to the old one.
 */
export function releaseSynth(synth: Pick<Tone.PolySynth, "releaseAll">) {
  synth.releaseAll();
  const { _activeVoices: active } = synth as unknown as {
    _activeVoices?: { released: boolean }[];
  };
  for (const note of active ?? []) note.released = true;
}

export function createSound(
  session: AudioSession = createAudioSession({
    context: () => Tone.getContext().rawContext as unknown as ContextLike,
  }),
) {
  let output: Tone.Volume | null = null;
  /**
   * Master volume, then the speakers through a soft clipper (Bryan, 10 December: Improv Jam's band,
   * drums, bass and a four-note chord together, reached 1.37 and the speakers clipped it hard). Drones
   * play here.
   */
  const master = () =>
    (output ??= new Tone.Volume(0).chain(
      ...softClipper(),
      Tone.getDestination(),
    ));
  let musicBus: Tone.Gain | null = null;
  /** Everything else plays through this, so Stop can silence what's already sounding or on its way. */
  const out = () => (musicBus ??= new Tone.Gain(1).connect(master()));
  /** Something without a sound for the music bus to work on while it is closed (see createStopGate). */
  let awake: Tone.Signal | null = null;
  let asleep = 0;
  const stopGate = createStopGate((until) => {
    awake ??= new Tone.Signal(0).connect(out());
    context().clearTimeout(asleep);
    asleep = context().setTimeout(() => {
      if (awake) disposeLive(awake);
      awake = null;
    }, until - Tone.immediate());
  });
  // lab.render.wav builds an engine inside Tone's offline context, whose timers never fire while it
  // renders: there, every sound is handed over straight away (nothing can press Stop mid-render).
  // The context is read when first needed, not when lab.sound is made (S-6 of professionalization pass 3).
  let ownContext: Tone.BaseContext | null = null;
  const context = () => (ownContext ??= Tone.getContext());
  const queued = createCancelable({
    now: () => (context().isOffline ? Infinity : context().now()),
    setTimeout: (callback, seconds) => context().setTimeout(callback, seconds),
    clearTimeout: (id) => void context().clearTimeout(id),
  });

  /** Play a sound at `at`, through the queue Stop can cancel, opening the music bus after a Stop. */
  function play(at: number, start: () => void, whenDue = false) {
    if (musicBus) stopGate.open(musicBus.gain, Tone.immediate(), at);
    queued.run(
      at,
      () => {
        if (musicBus) stopGate.settle(musicBus.gain, Tone.immediate());
        start();
      },
      whenDue,
    );
  }

  /** Play notes at `at` on a sampler or a synth. `before` runs just before they start. */
  function playNotes(
    instrument: Tone.PolySynth | Tone.Sampler,
    notes: number | number[],
    duration: string | number,
    at: number,
    velocity: number,
    before?: () => void,
  ) {
    const poly = instrument instanceof Tone.PolySynth;
    play(
      at,
      () => {
        before?.();
        if (!poly) {
          instrument.triggerAttackRelease(notes, duration, at, velocity);
          return;
        }
        const seconds = Tone.Time(duration).toSeconds();
        playSynth(queued, instrument, notes, seconds, at, velocity);
      },
      poly,
    );
  }

  /** Release every note, drop queued ones and fade the music bus out (drones carry on). */
  function cancelScheduled() {
    queued.cancel();
    for (const synth of instruments.values()) releaseSynth(synth);
    for (const voices of busVoices.values()) {
      for (const voice of voices.values())
        if (voice instanceof Tone.PolySynth) releaseSynth(voice);
        else if (!(voice instanceof Tone.Volume)) voice.releaseAll();
    }
    library.releaseAll();
    for (const source of openHats) source.stop();
    openHats.clear();
    for (const note of gliding) note.stop();
    gliding.clear();
    // Notes already handed to Web Audio, release tails and effect echoes.
    if (musicBus) stopGate.close(musicBus.gain, Tone.immediate());
  }

  const instruments = new Map<SynthVoice, Tone.PolySynth>();
  const drones = new Set<Drone>();
  const library = createSampleLibrary(out);
  const drumBus = () => (drumOutput ??= new Tone.Volume(-3).connect(out()));
  let drumOutput: Tone.Volume | null = null;
  const openHats = new Set<Tone.ToneBufferSource>();
  /** Notes with a glide play on a voice of their own; Stop silences these too. */
  const gliding = new Set<{ stop(time?: number): void }>();
  let scratchBuffer: Tone.ToneAudioBuffer | null = null;
  let scratchFilter: Tone.Filter | null = null;

  // Effects buses (lab.parts / lab.band effects). Built only when a tool first turns an effect on.
  const toneFx: FxFactory<Tone.ToneAudioNode> = {
    master: () => out(),
    gain: (value) => new Tone.Gain(value),
    setGain: (node, value) => (node as Tone.Gain).gain.rampTo(value, 0.03),
    eq: ({ low, mid, high }) => new Tone.EQ3({ low, mid, high }),
    setEq: (node, { low, mid, high }) => {
      const eq = node as Tone.EQ3;
      eq.low.value = low;
      eq.mid.value = mid;
      eq.high.value = high;
    },
    // No oversampling: the cheap waveshaper is plenty for a backing part, and easy on phones.
    drive: (amount) =>
      new Tone.Distortion({ distortion: amount * 0.8, oversample: "none" }),
    setDrive: (node, amount) => {
      (node as Tone.Distortion).distortion = amount * 0.8;
    },
    delay: (seconds, feedback) =>
      new Tone.FeedbackDelay({
        delayTime: seconds,
        feedback,
        maxDelay: 1.5,
        wet: 1,
      }),
    setDelay: (node, seconds, feedback) => {
      const delay = node as Tone.FeedbackDelay;
      delay.delayTime.value = seconds;
      delay.feedback.value = feedback;
    },
    // One short room shared by every bus: a short impulse keeps the convolver cheap.
    reverb: () => {
      const reverb = new Tone.Reverb({ decay: 1.8, preDelay: 0.01, wet: 1 });
      return { node: reverb, ready: reverb.ready };
    },
    seconds: (time) => Tone.Time(time).toSeconds(),
  };
  const effects = createEffects(toneFx);
  /** Each bus's own instruments and drum gain (a shared voice can only feed one place). */
  const busVoices = new Map<
    string,
    Map<string, Tone.PolySynth | Tone.Sampler | Tone.Volume>
  >();

  /** A voice of its own for `bus`, or undefined when the bus has never had an effect (play the shared one). */
  function busVoice(
    bus: string | undefined,
    key: string,
    make: (
      input: Tone.ToneAudioNode,
    ) => Tone.PolySynth | Tone.Sampler | Tone.Volume | undefined,
  ) {
    const input = bus === undefined ? undefined : effects.input(bus);
    if (bus === undefined || !input) return undefined;
    let voices = busVoices.get(bus);
    if (!voices) busVoices.set(bus, (voices = new Map()));
    let made = voices.get(key);
    if (!made) {
      made = make(input);
      if (made) voices.set(key, made);
    }
    return made;
  }

  /** Whatever can play `frequencies` on `name` right now: its samples once loaded, a synth stand-in until then. */
  function voice(
    asked: string = "piano",
    bus: string | undefined,
    frequencies: number[],
  ): Tone.PolySynth | Tone.Sampler {
    const name = current(asked);
    if (isSynthInstrument(name)) return synthVoice(name, bus);
    if (!isSampledInstrument(name))
      throw new RangeError(
        `Unknown instrument "${name}". Use one of: ${INSTRUMENTS.join(", ")}`,
      );
    const midis = frequencies.map((f) => Tone.Frequency(f).toMidi());
    const sampler = library.sampler(name);
    if (sampler && midis.every((midi) => library.reaches(name, midi)))
      return (
        (busVoice(bus, name, (input) => library.copy(name, input)) as
          | Tone.Sampler
          | undefined) ?? sampler
      );
    // Some of its notes may be on their way already (loadNotes); otherwise fetch the whole instrument,
    // these notes first.
    if (!library.asked(name)) void library.load(name, midis);
    return synthVoice(STAND_IN[name], bus);
  }

  function synthVoice(name: SynthVoice, bus?: string): Tone.PolySynth {
    return (
      (busVoice(bus, name, (input) => makeSynth(name).connect(input)) as
        | Tone.PolySynth
        | undefined) ?? synthInstrument(name)
    );
  }

  /** Play a one-shot from the sampled kit. Returns false when the kit isn't loaded yet. */
  function playSample(
    name: SampledDrum,
    at: number,
    velocity: number,
    gain = 1,
    bus?: string,
  ) {
    const hit = library.drumHit(name, velocity);
    if (!hit) return false;
    // A closed or pedal hi-hat cuts off a ringing open hi-hat, as on a real kit.
    if (name === "hat" || name === "pedal-hat") {
      for (const source of openHats) source.stop(at);
      openHats.clear();
    }
    const into =
      busVoice(bus, "drums", (input) => new Tone.Volume(-3).connect(input)) ??
      drumBus();
    const source = new Tone.ToneBufferSource({
      url: hit.buffer,
      // A hit cut short (an open hi-hat choked by the closed one) fades instead of stopping dead.
      fadeOut: SAMPLE_STOP_FADE,
      onended: () => {
        openHats.delete(source);
        disposeLive(source);
      },
    }).connect(into);
    if (name === "openhat") openHats.add(source);
    source.start(at, 0, undefined, Math.min(4, hit.gain * gain));
    return true;
  }

  /**
   * One note whose pitch slides. A sampler or PolySynth shares its voices between notes, so the
   * gliding note gets its own: a buffer source whose playback rate ramps, or a one-off synth voice.
   */
  function playGlide(
    instrument: Tone.PolySynth | Tone.Sampler,
    frequency: number,
    glide: Glide,
    duration: string | number,
    at: number,
    velocity: number,
  ) {
    const seconds = Tone.Time(duration).toSeconds();
    const target = toFrequency(glide.to);
    const from = at + Math.max(0, glide.after ?? 0);
    const until = from + Math.max(0.005, glide.over ?? 0.08);
    // Tone keeps its output node protected; both instruments end in one, carrying their volume.
    const output = (instrument as unknown as { output: Tone.ToneAudioNode })
      .output;
    if (instrument instanceof Tone.Sampler) {
      const sampler = instrument as unknown as {
        _buffers: Tone.ToneAudioBuffers;
        _findClosest(midi: number): number;
        attack: number;
        release: number;
        curve: "linear" | "exponential";
      };
      const midi = Math.round(Tone.Frequency(frequency).toMidi());
      const closest = midi - sampler._findClosest(midi);
      const buffer = sampler._buffers.get(closest);
      const base = Tone.Frequency(closest, "midi").toFrequency();
      const source = new Tone.ToneBufferSource({
        url: buffer,
        curve: sampler.curve,
        fadeIn: sampler.attack,
        fadeOut: sampler.release,
        playbackRate: frequency / base,
      }).connect(output);
      source.playbackRate.setValueAtTime(frequency / base, from);
      source.playbackRate.exponentialRampToValueAtTime(target / base, until);
      // The release comes after this, as a plain note's does.
      const held = Math.min(seconds, buffer.duration);
      // Already fading: stopping it again would bring it back to full first (see LayeredSampler).
      const note = {
        stop: () => {
          if (at + held > Tone.now()) source.stop();
        },
      };
      source.onended = () => {
        gliding.delete(note);
        disposeLive(source);
      };
      gliding.add(note);
      source.start(at, 0, held, velocity);
      return;
    }
    const Voice = (
      instrument as unknown as { voice: new (options: object) => Tone.Synth }
    ).voice;
    const voice = new Voice(instrument.get()).connect(output);
    voice.triggerAttackRelease(frequency, seconds, at, velocity);
    voice.frequency.setValueAtTime(frequency, from);
    voice.frequency.exponentialRampToValueAtTime(target, until);
    const note = { stop: (time?: number) => voice.triggerRelease(time) };
    gliding.add(note);
    const release = Tone.Time(
      (instrument.get() as { envelope?: { release?: Tone.Unit.Time } }).envelope
        ?.release ?? 1,
    ).toSeconds();
    Tone.getContext().setTimeout(
      () => {
        gliding.delete(note);
        disposeLive(voice);
      },
      Math.max(0, at - Tone.immediate()) + seconds + release + 0.2,
    );
  }

  /**
   * A dead note's hint of pitch stays as quiet as on a -10 dB synth: the keys went up 10 dB in sound
   * review round 1, and their 1.1 s release would otherwise ring on after the scratch.
   */
  function hintLevel(instrument: Tone.PolySynth | Tone.Sampler) {
    if (!(instrument instanceof Tone.PolySynth)) return 1;
    return Math.min(1, 10 ** ((-10 - instrument.volume.value) / 20));
  }

  /** A dead note's scratch: a short burst of band-passed noise. */
  function playScratch(at: number, velocity: number, bus?: string) {
    if (!scratchBuffer) {
      const rate = Tone.getContext().sampleRate;
      const samples = new Float32Array(Math.round(rate * 0.06));
      for (let i = 0; i < samples.length; i++)
        samples[i] = (Math.random() * 2 - 1) * Math.exp(-i / (rate * 0.012));
      scratchBuffer = Tone.ToneAudioBuffer.fromArray(samples);
    }
    const into =
      busVoice(bus, "scratch", (input) => new Tone.Volume(-4).connect(input)) ??
      (scratchFilter ??= new Tone.Filter({
        frequency: 2200,
        type: "bandpass",
        Q: 0.9,
      }).connect(out()));
    const source = new Tone.ToneBufferSource({
      url: scratchBuffer,
      onended: () => disposeLive(source),
    }).connect(into);
    source.start(at, 0, undefined, Math.min(2, velocity * 1.6));
  }

  function synthInstrument(name: SynthVoice): Tone.PolySynth {
    let synth = instruments.get(name);
    if (synth) return synth;
    synth = makeSynth(name);
    synth.connect(out());
    instruments.set(name, synth);
    return synth;
  }

  function makeSynth(name: SynthVoice): Tone.PolySynth {
    let synth: Tone.PolySynth;
    switch (name) {
      case "keys":
        synth = new Tone.PolySynth(Tone.FMSynth, {
          harmonicity: 3,
          modulationIndex: 1.8,
          oscillator: { type: "sine" },
          modulation: { type: "sine" },
          envelope: { attack: 0.004, decay: 0.9, sustain: 0.15, release: 1.1 },
          modulationEnvelope: {
            attack: 0.004,
            decay: 0.4,
            sustain: 0.1,
            release: 0.6,
          },
          // 10 dB up from -10 (sound review round 1: "Too quiet"), level with the grand piano it stands in for.
          volume: 0,
        });
        break;
      case "synth":
        synth = new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: "triangle8" },
          envelope: { attack: 0.02, decay: 0.25, sustain: 0.3, release: 0.8 },
          volume: -12,
        });
        break;
      case "bass":
        synth = new Tone.PolySynth(Tone.MonoSynth, {
          oscillator: { type: "sawtooth" },
          filter: { type: "lowpass", Q: 2 },
          envelope: { attack: 0.005, decay: 0.3, sustain: 0.5, release: 0.4 },
          filterEnvelope: {
            attack: 0.005,
            decay: 0.25,
            sustain: 0.3,
            release: 0.4,
            baseFrequency: 120,
            octaves: 2.6,
          },
          volume: -12,
        });
        break;
      case "pad":
        synth = new Tone.PolySynth(Tone.AMSynth, {
          harmonicity: 1.5,
          envelope: { attack: 0.35, decay: 0.4, sustain: 0.7, release: 2 },
          volume: -16,
        });
        break;
    }
    synth.maxPolyphony = 32;
    return synth;
  }

  const beep = pool(
    () =>
      new Tone.Synth({
        oscillator: { type: "sine" },
        envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 },
        volume: -4,
      }).connect(out()),
    4,
  );
  const wood = pool(
    () =>
      new Tone.Synth({
        oscillator: { type: "triangle" },
        envelope: { attack: 0.001, decay: 0.025, sustain: 0, release: 0.01 },
        volume: 0,
      }).connect(out()),
    4,
  );

  const hatFilter = () => new Tone.Filter(7000, "highpass").connect(out());
  const clapFilter = () =>
    new Tone.Filter({ frequency: 1400, type: "bandpass", Q: 0.8 }).connect(
      out(),
    );
  const kick = pool(
    () =>
      new Tone.MembraneSynth({
        pitchDecay: 0.04,
        octaves: 6,
        envelope: { attack: 0.001, decay: 0.35, sustain: 0, release: 0.1 },
        volume: -2,
      }).connect(out()),
    2,
  );
  const snare = pool(
    () =>
      new Tone.NoiseSynth({
        noise: { type: "white" },
        envelope: { attack: 0.001, decay: 0.16, sustain: 0, release: 0.05 },
        volume: -8,
      }).connect(out()),
    2,
  );
  const hat = pool(
    () =>
      new Tone.NoiseSynth({
        noise: { type: "white" },
        envelope: { attack: 0.001, decay: 0.045, sustain: 0, release: 0.01 },
        volume: -12,
      }).connect(hatFilter()),
    3,
  );
  const openhat = pool(
    () =>
      new Tone.NoiseSynth({
        noise: { type: "white" },
        envelope: { attack: 0.001, decay: 0.35, sustain: 0, release: 0.1 },
        volume: -14,
      }).connect(hatFilter()),
    2,
  );
  const clap = pool(
    () =>
      new Tone.NoiseSynth({
        noise: { type: "pink" },
        envelope: { attack: 0.002, decay: 0.12, sustain: 0, release: 0.05 },
        volume: -6,
      }).connect(clapFilter()),
    2,
  );
  const rim = pool(
    () =>
      new Tone.MembraneSynth({
        pitchDecay: 0.005,
        octaves: 1.5,
        envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.01 },
        volume: -6,
      }).connect(out()),
    2,
  );

  /** The piano's middle two octaves, warmed after the first press for tools that play it unasked. */
  const WARM_PIANO = Array.from({ length: 25 }, (_, i) => 48 + i);
  let warmed = false;
  function warmPiano() {
    if (warmed || library.asked()) return;
    warmed = true;
    globalThis.setTimeout(() => {
      // A piano that lost a file is no longer "asked for", but it plays: the note asks for that file itself.
      if (!library.asked() && !library.sampler("piano"))
        void library.loadNotes("piano", WARM_PIANO);
    }, WARM_PIANO_AFTER_MS);
  }

  /**
   * A sampler that's playing only some of its notes so far: ask for the samples these pitches play
   * from, so the next time they play right (this time the nearest loaded sample is stretched).
   */
  function wantNotes(asked: string | undefined, frequencies: number[]) {
    const name = current(asked ?? "piano");
    if (!isSampledInstrument(name) || !library.sampler(name)) return;
    const missing = frequencies
      .map((frequency) => Tone.Frequency(frequency).toMidi())
      .filter((midi) => !library.hasNote(name, midi));
    if (missing.length) void library.loadNotes(name, missing);
  }

  const sound = {
    /**
     * Resume audio. The SDK calls this on the first click or key press. A second later, if the tool
     * hasn't asked for any sampled sound by then, the default piano's middle starts loading (tools
     * that never make a sound, or play only other sounds, don't download it).
     */
    async unlock() {
      // iPhone: play through the silent switch, like a music app, but never while a microphone is
      // open on the page: "playback" would turn it off (audio-session.ts).
      session.apply();
      warmPiano();
      await Tone.start();
      session.unlocked();
    },

    /** Master volume from 0 to 1. */
    get volume() {
      return Tone.dbToGain(master().volume.value);
    },
    set volume(value: number) {
      master().volume.value = Tone.gainToDb(clamp01(value, 1));
    },

    /**
     * A metronome click. "beep" (default) and "wood" are synthesized; "woodblock", "claves" and
     * "rim" are sampled (the synth wood click stands in while the kit loads).
     */
    click(
      time?: number,
      options: {
        accent?: boolean;
        volume?: number;
        sound?: "beep" | "wood" | "woodblock" | "claves" | "rim";
      } = {},
    ) {
      const at = time ?? Tone.now();
      const velocity = clamp01(options.volume, 1) * (options.accent ? 1 : 0.6);
      const sampled = {
        woodblock: options.accent ? "woodblock-high" : "woodblock-low",
        claves: "claves",
        rim: "rim",
      } as const;
      const kind = options.sound ?? "beep";
      play(at, () => {
        if (kind === "woodblock" || kind === "claves" || kind === "rim") {
          // These are quiet in a drum mix; lift them so they work as a click.
          if (playSample(sampled[kind], at, velocity, 3)) return;
          void library.loadDrums(
            kind === "woodblock"
              ? ["woodblock-high", "woodblock-low"]
              : [sampled[kind]],
          );
          wood().triggerAttackRelease(
            options.accent ? 1250 : 900,
            0.03,
            at,
            velocity,
          );
        } else if (kind === "wood") {
          wood().triggerAttackRelease(
            options.accent ? 1250 : 900,
            0.03,
            at,
            velocity,
          );
        } else {
          beep().triggerAttackRelease(
            options.accent ? 1760 : 1175,
            0.03,
            at,
            velocity,
          );
        }
      });
    },

    /**
     * Play one note. Duration is a Tone time ("8n", "2n") or seconds. The default instrument is
     * the sampled "piano"; see `lab.sound.instruments` for all of them.
     */
    note(
      pitch: Pitch,
      duration: string | number = "8n",
      time?: number,
      options: NoteOptions = {},
    ) {
      const frequency = toFrequency(pitch);
      const instrument = voice(options.instrument, options.bus, [frequency]);
      wantNotes(options.instrument, [frequency]);
      const at = time ?? Tone.now();
      const velocity = clamp01(options.velocity, 0.8);
      if (options.muted) {
        const quiet = velocity * 0.35 * hintLevel(instrument);
        playNotes(instrument, frequency, 0.03, at, quiet, () =>
          playScratch(at, velocity, options.bus),
        );
        return;
      }
      if (options.glide) {
        const glide = options.glide;
        toFrequency(glide.to); // an unknown note throws now, not inside the queue
        play(at, () =>
          playGlide(instrument, frequency, glide, duration, at, velocity),
        );
        return;
      }
      playNotes(instrument, frequency, duration, at, velocity);
    },

    /** Play several notes together. */
    notes(
      pitches: Pitch[],
      duration: string | number = "2n",
      time?: number,
      options: NoteOptions = {},
    ) {
      if (pitches.length === 0) return;
      const frequencies = pitches.map(toFrequency);
      const instrument = voice(options.instrument, options.bus, frequencies);
      wantNotes(options.instrument, frequencies);
      const at = time ?? Tone.now();
      const velocity = clamp01(options.velocity, 0.7);
      if (options.muted) {
        const quiet = velocity * 0.3 * hintLevel(instrument);
        playNotes(instrument, frequencies, 0.03, at, quiet, () =>
          playScratch(at, velocity, options.bus),
        );
        return;
      }
      playNotes(instrument, frequencies, duration, at, velocity);
    },

    /**
     * Audio time for a sound that answers a press: now, not Tone's look-ahead later. The SDK's
     * keyboard and fretboard play at it; sound inside a clock callback uses the callback's `time`.
     */
    pressTime() {
      return Tone.immediate() + PRESS_LEAD;
    },

    /**
     * Start a note that sounds until you release it, like a key held down. Returns the release
     * function (calling it again does nothing). Stop releases held notes too. It starts at the
     * press, like a key.
     */
    hold(
      pitch: Pitch,
      options: Omit<NoteOptions, "glide" | "muted"> = {},
    ): () => void {
      const frequency = toFrequency(pitch);
      const instrument = voice(options.instrument, options.bus, [frequency]);
      wantNotes(options.instrument, [frequency]);
      const velocity = clamp01(options.velocity, 0.8);
      const at = Tone.immediate() + PRESS_LEAD;
      let end: ((at: number) => void) | undefined;
      play(at, () => {
        end =
          instrument instanceof LayeredSampler
            ? instrument.hold(frequency, at, velocity)
            : holdSynth(instrument as Tone.PolySynth, frequency, at, velocity);
      });
      return () => {
        end?.(Math.max(at + 0.02, Tone.immediate() + PRESS_LEAD));
        end = undefined;
      };
    },

    /** Every instrument name: the sampled ones, then the synths. */
    get instruments(): readonly Instrument[] {
      return INSTRUMENTS;
    },

    /** Every drum name. */
    get drums(): readonly Drum[] {
      return DRUMS;
    },

    /**
     * Load sampled instruments (and/or "drums") ahead of time, e.g. when a tool opens, so the
     * first notes don't use the synth stand-in. Resolves when they're ready.
     */
    async load(...names: (Instrument | "drums")[]) {
      await Promise.all(
        names
          .map((name) => (name === "drums" ? name : current(name)))
          .filter((name) => name === "drums" || isSampledInstrument(name))
          .map((name) => library.load(name as SampledInstrumentId | "drums")),
      );
    },

    /**
     * Load only the samples these pitches play from (each sampled note covers the notes around it),
     * so they play right without fetching the whole instrument: a band's chart, a tuner's reference.
     * Other notes still play (stretched from the nearest loaded sample) and load as they're asked
     * for. Resolves when they're ready; lab.clock.start waits for it (see whenLoaded).
     */
    async loadNotes(instrument: Instrument, pitches: Pitch[]) {
      const name = current(instrument);
      if (!isSampledInstrument(name)) return;
      const midis = pitches.map((pitch) =>
        Tone.Frequency(toFrequency(pitch)).toMidi(),
      );
      await essential(library.loadNotes(name, midis));
    },

    /** Load only these drums from the kit (see loadNotes). */
    async loadDrums(names: Drum[]) {
      await essential(
        library.loadDrums(names.filter((name) => name in DRUM_KIT)),
      );
    },

    /** Whether samples asked for with loadNotes or loadDrums are still on their way. */
    get loading() {
      return essentials.size > 0;
    },

    /**
     * Resolves once nothing asked for with loadNotes or loadDrums is still loading: true, or false
     * after `timeoutMs` (then the synth stands in for what hasn't arrived).
     */
    async whenLoaded(timeoutMs = 10_000): Promise<boolean> {
      const deadline = Date.now() + timeoutMs;
      while (essentials.size > 0) {
        const left = deadline - Date.now();
        if (left <= 0) return false;
        await Promise.race([
          Promise.allSettled([...essentials]),
          new Promise((done) => globalThis.setTimeout(done, left)),
        ]);
      }
      return true;
    },

    [SOUND_INTERNAL]: {
      track(work: Promise<unknown>) {
        essential(work.catch(() => undefined));
      },
      prefetch(instrument: Instrument, midis: number[]) {
        const name = current(instrument);
        if (isSampledInstrument(name)) void library.loadNotes(name, midis);
      },
      prefetchDrums(names: Drum[]) {
        void library.loadDrums(names.filter((name) => name in DRUM_KIT));
      },
      snapshot: () => library.snapshot(),
      restore(carry: SampleCarry) {
        void essential(library.restore(carry));
      },
    } satisfies SoundInternal,

    /** Whether a sampled instrument (or "drums") has finished loading. Synths are always ready. */
    isLoaded(name: Instrument | "drums") {
      if (name === "drums") return library.drumsLoaded();
      const playing = current(name);
      return (
        isSynthInstrument(playing) ||
        (isSampledInstrument(playing) && library.sampler(playing) !== undefined)
      );
    },

    /** Play a chord from a symbol ("Cmaj7", "F#m7b5") or from a list of notes. */
    chord(
      chord: string | Pitch[],
      duration: string | number = "2n",
      time?: number,
      options: ChordOptions = {},
    ) {
      const pitches =
        typeof chord === "string"
          ? voiceChord(chord, options.octave ?? 3)
          : chord;
      sound.notes(pitches, duration, time, options);
    },

    /**
     * Play notes one after another: a melody, an arpeggio or an interval. `null` is a rest and a
     * nested array is a chord. Returns the time the sequence ends.
     */
    sequence(items: (Pitch | Pitch[] | null)[], options: SequenceOptions = {}) {
      const gap = Tone.Time(options.gap ?? "8n").toSeconds();
      let at = options.time ?? Tone.now();
      for (const item of items) {
        if (item !== null) {
          if (Array.isArray(item))
            sound.notes(item, options.duration ?? "8n", at, options);
          else sound.note(item, options.duration ?? "8n", at, options);
        }
        at += gap;
      }
      return at;
    },

    /**
     * A drum hit from the sampled kit (see `lab.sound.drums`). Until the kit has loaded, a
     * synthesized drum stands in.
     */
    drum(
      name: Drum,
      time?: number,
      options: { velocity?: number; bus?: string } = {},
    ) {
      if (!(name in DRUM_KIT))
        throw new RangeError(
          `Unknown drum "${String(name)}". Use one of: ${DRUMS.join(", ")}`,
        );
      const at = time ?? Tone.now();
      const velocity = clamp01(options.velocity, 0.9);
      play(at, () => {
        if (playSample(name, at, velocity, 1, options.bus)) return;
        // Only the drums a tool plays are fetched; sound.load("drums") fetches the whole kit.
        void library.loadDrums([name]);
        // The synth stand-ins play dry until the kit arrives.
        switch (DRUM_STAND_IN[name]) {
          case "kick":
            kick().triggerAttackRelease("C1", "8n", at, velocity);
            break;
          case "snare":
            snare().triggerAttackRelease("16n", at, velocity);
            break;
          case "hat":
            hat().triggerAttackRelease("32n", at, velocity);
            break;
          case "openhat":
            openhat().triggerAttackRelease("8n", at, velocity);
            break;
          case "clap":
            clap().triggerAttackRelease("16n", at, velocity);
            break;
          case "rim":
            rim().triggerAttackRelease("E5", "32n", at, velocity);
            break;
        }
      });
    },

    /** A sustained reference tone. Returns a handle to change or stop it. */
    drone(pitch: Pitch, options: DroneOptions = {}): Drone {
      const instrument = options.instrument;
      if (
        instrument !== undefined &&
        !(DRONE_INSTRUMENTS as readonly string[]).includes(instrument)
      )
        throw new RangeError(
          `A drone can't hold "${instrument}". Use one of: ${DRONE_INSTRUMENTS.join(", ")}`,
        );
      const fade = options.fade ?? 0.15;
      let frequency = toFrequency(pitch);
      const gain = new Tone.Gain(0).connect(master());
      // The waveform plays through its own gain, so it can fade out when an instrument's samples arrive.
      const toneGain = new Tone.Gain(1).connect(gain);
      const oscillator = new Tone.Oscillator(
        frequency,
        options.waveform ?? (instrument ? "triangle" : "sine"),
      )
        .connect(toneGain)
        .start();
      const level = (volume: number | undefined) => clamp01(volume, 0.4) * 0.6;
      gain.gain.rampTo(level(options.volume), fade);
      let stopped = false;
      let oscillatorOn = true;

      // An instrument: copies of its sample's steady middle, each fading in as the last fades out.
      // Each copy, with its sample's own frequency and when it starts.
      const playing = new Map<
        Tone.ToneBufferSource,
        { base: number; at: number; level: Tone.Gain }
      >();
      let loopTimer: number | null = null;
      /** Start fresh copies from now, for a pitch too far from the ones queued. */
      let startAgain: (() => void) | null = null;
      const startLoop = (id: SampledInstrumentId) => {
        const samples = library.samples(id);
        if (!samples || stopped) return;
        const context = Tone.getContext();
        let next = Tone.now() + 0.05;
        const schedule = () => {
          while (!stopped && next < Tone.now() + 1.5) {
            const { note, rate } = sampleFor(samples.notes, frequency);
            const buffer = samples.buffer(note);
            const plan = loopPlan(buffer.duration);
            // Its level is its own gain's: Tone's fade-out would come after the length, not within it.
            const copy = new Tone.Gain(0).connect(gain);
            fadeCopy(copy.gain, plan, next, rate);
            // Offsets are sample seconds; start and length are heard seconds.
            const source = new Tone.ToneBufferSource({
              url: buffer,
              playbackRate: rate,
            }).connect(copy);
            source.onended = () => {
              playing.delete(source);
              disposeLive(source);
              disposeLive(copy);
            };
            playing.set(source, {
              base: frequency / rate,
              at: next,
              level: copy,
            });
            source.start(next, plan.from, plan.length / rate);
            next += plan.every / rate;
          }
        };
        startAgain = () => {
          next = Tone.now() + 0.01;
          schedule();
        };
        schedule();
        loopTimer = context.setInterval(schedule, 0.4);
        toneGain.gain.rampTo(0, 0.3);
        oscillator.stop("+0.4");
        oscillatorOn = false;
      };
      if (instrument)
        void library.load(instrument).then((ok) => {
          if (ok) startLoop(instrument);
        });

      const handle: Drone = {
        setPitch(next, glide = 0.05) {
          if (stopped) return;
          const jump = Math.abs(Math.log2(toFrequency(next) / frequency));
          frequency = toFrequency(next);
          if (oscillatorOn) oscillator.frequency.rampTo(frequency, glide);
          for (const [source, { base }] of playing)
            source.playbackRate.rampTo(frequency / base, glide);
          // The queued copies' fades are timed for the pitch they were made for: played much faster they run
          // out before the next one starts. New ones take over, for a jump of more than a tone.
          if (!startAgain || jump <= 2.5 / 12) return;
          const now = Tone.now();
          for (const [source, { at, level: copyLevel }] of playing) {
            copyLevel.gain.cancelAndHoldAtTime(now);
            copyLevel.gain.linearRampToValueAtTime(0, now + DRONE_HANDOVER_S);
            source.stop(Math.max(now + DRONE_HANDOVER_S, at) + 0.02);
          }
          startAgain();
        },
        setVolume(volume) {
          if (!stopped) gain.gain.rampTo(level(volume), 0.05);
        },
        stop(fadeOut = 0.2) {
          if (stopped) return;
          stopped = true;
          drones.delete(handle);
          gain.gain.rampTo(0, fadeOut);
          if (oscillatorOn) oscillator.stop(`+${fadeOut + 0.05}`);
          if (loopTimer !== null) Tone.getContext().clearInterval(loopTimer);
          const end = Tone.now() + fadeOut + 0.05;
          for (const [source, { at }] of playing)
            source.stop(Math.max(end, at + 0.01));
          window.setTimeout(
            () => {
              disposeLive(oscillator);
              disposeLive(toneGain);
              disposeLive(gain);
            },
            (fadeOut + 0.2) * 1000,
          );
        },
      };
      drones.add(handle);
      return handle;
    },

    /**
     * EQ, drive, delay and reverb on a bus (lab.parts and lab.band each use one); see effects.ts.
     * Returns the bus's effects now; with no settings, just reads them.
     */
    effects(bus: string, settings?: EffectsInput): Effects {
      return settings === undefined
        ? effects.get(bus)
        : effects.set(bus, settings);
    },

    /** Resolves once the shared reverb's impulse is built (reverb sends are dry until then). */
    effectsReady(): Promise<void> {
      return effects.ready();
    },

    /**
     * Silence the music: drop notes queued ahead, release playing ones and fade out their tails and
     * effect echoes. Drones carry on. lab.clock's stop and pause call this.
     */
    cancelScheduled,

    /** Silence the music (cancelScheduled) and stop all drones. */
    stopAll() {
      cancelScheduled();
      for (const drone of [...drones]) drone.stop(0.05);
    },
  };

  return sound;
}

export type Sound = ReturnType<typeof createSound>;
