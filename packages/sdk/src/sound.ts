import * as Tone from "tone";
import type { Parts } from "./parts";
import { Chord, Note } from "tonal";
import { createSampleLibrary } from "./samples";
import { DRUM_KIT, SAMPLED_INSTRUMENTS, type SampledDrum, type SampledInstrumentId } from "./sound-catalog";

/** A pitch: a note name ("C4", "F#3", "Bb"), a MIDI number (0–127) or a frequency in Hz (≥ 128). */
export type Pitch = string | number;

/** Synthesized instruments: always available instantly, and used while samples load. */
export const SYNTH_INSTRUMENTS = ["keys", "synth", "bass", "pad"] as const;
export type SynthInstrument = (typeof SYNTH_INSTRUMENTS)[number];

/** Every instrument name: sampled ones first (the default is "piano"), then the synths. */
export const INSTRUMENTS = [...SAMPLED_INSTRUMENTS.map((instrument) => instrument.id), ...SYNTH_INSTRUMENTS] as const;
export type Instrument = SampledInstrumentId | SynthInstrument;

export const DRUMS = Object.keys(DRUM_KIT) as SampledDrum[];
export type Drum = SampledDrum;

/** What plays a sampled instrument until its samples have loaded. */
const STAND_IN: Record<SampledInstrumentId, SynthInstrument> = {
  piano: "keys", "electric-piano": "keys", vibraphone: "keys", marimba: "keys",
  "nylon-guitar": "synth", "steel-guitar": "synth", "electric-guitar": "synth",
  "acoustic-bass": "bass", "electric-bass": "bass",
  organ: "pad", violin: "pad", cello: "pad", strings: "pad", choir: "pad",
  trumpet: "pad", trombone: "pad", "alto-sax": "pad", clarinet: "pad", flute: "pad",
};

type SynthDrum = "kick" | "snare" | "hat" | "openhat" | "rim" | "clap";
/** What plays a drum until the sampled kit has loaded. */
const DRUM_STAND_IN: Record<SampledDrum, SynthDrum> = {
  kick: "kick", snare: "snare", hat: "hat", openhat: "openhat", rim: "rim", clap: "clap",
  "pedal-hat": "hat", "tom-low": "kick", "tom-mid": "kick", "tom-high": "rim",
  crash: "openhat", ride: "hat", "ride-bell": "rim", tambourine: "hat", cowbell: "rim",
  shaker: "hat", claves: "rim", "woodblock-high": "rim", "woodblock-low": "rim",
};

const isSynthInstrument = (name: string): name is SynthInstrument => (SYNTH_INSTRUMENTS as readonly string[]).includes(name);
const isSampledInstrument = (name: string): name is SampledInstrumentId => SAMPLED_INSTRUMENTS.some((i) => i.id === name);

export interface NoteOptions {
  instrument?: Instrument;
  /** 0–1, default 0.8. */
  velocity?: number;
  /** The backing part this belongs to ("chords", "bass"…), for its volume, mute and solo. */
  part?: string;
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
    if (!Number.isFinite(pitch) || pitch < 0) throw new RangeError(`Invalid pitch ${pitch}`);
    return pitch < 128 ? Tone.Frequency(pitch, "midi").toFrequency() : pitch;
  }
  const named = withOctave(pitch);
  const frequency = named ? Note.freq(named) : null;
  if (frequency === null || frequency === undefined) throw new RangeError(`Unknown note "${pitch}"`);
  return frequency;
}

/** Notes of a chord symbol, voiced upward from the root, e.g. ("Cmaj7", 3) → ["C3","E3","G3","B3"]. */
export function voiceChord(symbol: string, octave = 3): string[] {
  const chord = Chord.get(symbol);
  if (chord.empty || chord.notes.length === 0) throw new RangeError(`Unknown chord "${symbol}"`);
  const voiced: string[] = [];
  let previous = -Infinity;
  for (const pc of chord.notes) {
    let midi = Note.midi(`${pc}${octave}`) ?? 60;
    while (midi <= previous) midi += 12;
    previous = midi;
    voiced.push(Note.fromMidi(midi));
  }
  return voiced;
}

const clamp01 = (value: number | undefined, fallback: number) =>
  value === undefined || !Number.isFinite(value) ? fallback : Math.min(1, Math.max(0, value));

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

export function createSound(parts?: Parts) {
  /** A part's level when the sound is heard (1 with no part). */
  const partGain = (part: string | undefined, at: number) => (parts && part !== undefined ? parts.gain(part, at) : 1);
  let output: Tone.Volume | null = null;
  const out = () => (output ??= new Tone.Volume(0).toDestination());

  const instruments = new Map<SynthInstrument, Tone.PolySynth>();
  const drones = new Set<Drone>();
  const library = createSampleLibrary(out);
  const drumBus = () => (drumOutput ??= new Tone.Volume(-3).connect(out()));
  let drumOutput: Tone.Volume | null = null;
  const openHats = new Set<Tone.ToneBufferSource>();

  /** Whatever can play `name` right now: its samples once loaded, a synth stand-in until then. */
  function voice(name: string = "piano"): Tone.PolySynth | Tone.Sampler {
    if (isSynthInstrument(name)) return synthInstrument(name);
    if (!isSampledInstrument(name)) throw new RangeError(`Unknown instrument "${name}". Use one of: ${INSTRUMENTS.join(", ")}`);
    const sampler = library.sampler(name);
    if (sampler) return sampler;
    void library.load(name);
    return synthInstrument(STAND_IN[name]);
  }

  /** Play a one-shot from the sampled kit. Returns false when the kit isn't loaded yet. */
  function playSample(name: SampledDrum, at: number, velocity: number, gain = 1) {
    const buffer = library.drum(name);
    if (!buffer) return false;
    // A closed or pedal hi-hat cuts off a ringing open hi-hat, as on a real kit.
    if (name === "hat" || name === "pedal-hat") {
      for (const source of openHats) source.stop(at);
      openHats.clear();
    }
    const source = new Tone.ToneBufferSource({ url: buffer, onended: () => { openHats.delete(source); source.dispose(); } }).connect(drumBus());
    if (name === "openhat") openHats.add(source);
    source.start(at, 0, undefined, Math.min(4, velocity * gain));
    return true;
  }

  function synthInstrument(name: SynthInstrument): Tone.PolySynth {
    let synth = instruments.get(name);
    if (synth) return synth;
    switch (name) {
      case "keys":
        synth = new Tone.PolySynth(Tone.FMSynth, {
          harmonicity: 3,
          modulationIndex: 1.8,
          oscillator: { type: "sine" },
          modulation: { type: "sine" },
          envelope: { attack: 0.004, decay: 0.9, sustain: 0.15, release: 1.1 },
          modulationEnvelope: { attack: 0.004, decay: 0.4, sustain: 0.1, release: 0.6 },
          volume: -10,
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
          filterEnvelope: { attack: 0.005, decay: 0.25, sustain: 0.3, release: 0.4, baseFrequency: 120, octaves: 2.6 },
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
    synth.connect(out());
    instruments.set(name, synth);
    return synth;
  }

  const beep = pool(() => new Tone.Synth({
    oscillator: { type: "sine" },
    envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 },
    volume: -4,
  }).connect(out()), 4);
  const wood = pool(() => new Tone.Synth({
    oscillator: { type: "triangle" },
    envelope: { attack: 0.001, decay: 0.025, sustain: 0, release: 0.01 },
    volume: 0,
  }).connect(out()), 4);

  const hatFilter = () => new Tone.Filter(7000, "highpass").connect(out());
  const clapFilter = () => new Tone.Filter({ frequency: 1400, type: "bandpass", Q: 0.8 }).connect(out());
  const kick = pool(() => new Tone.MembraneSynth({ pitchDecay: 0.04, octaves: 6, envelope: { attack: 0.001, decay: 0.35, sustain: 0, release: 0.1 }, volume: -2 }).connect(out()), 2);
  const snare = pool(() => new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.16, sustain: 0, release: 0.05 }, volume: -8 }).connect(out()), 2);
  const hat = pool(() => new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.045, sustain: 0, release: 0.01 }, volume: -12 }).connect(hatFilter()), 3);
  const openhat = pool(() => new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.35, sustain: 0, release: 0.1 }, volume: -14 }).connect(hatFilter()), 2);
  const clap = pool(() => new Tone.NoiseSynth({ noise: { type: "pink" }, envelope: { attack: 0.002, decay: 0.12, sustain: 0, release: 0.05 }, volume: -6 }).connect(clapFilter()), 2);
  const rim = pool(() => new Tone.MembraneSynth({ pitchDecay: 0.005, octaves: 1.5, envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.01 }, volume: -6 }).connect(out()), 2);

  const sound = {
    /**
     * Resume audio. The SDK calls this on the first click or key press, which is also when the
     * default piano starts loading (tools that never make a sound don't download it).
     */
    async unlock() {
      void library.load("piano");
      await Tone.start();
    },

    /** Master volume from 0 to 1. */
    get volume() {
      return Tone.dbToGain(out().volume.value);
    },
    set volume(value: number) {
      out().volume.value = Tone.gainToDb(clamp01(value, 1));
    },

    /**
     * A metronome click. "beep" (default) and "wood" are synthesized; "woodblock", "claves" and
     * "rim" are sampled (the synth wood click stands in while the kit loads).
     */
    click(time?: number, options: { accent?: boolean; volume?: number; sound?: "beep" | "wood" | "woodblock" | "claves" | "rim"; part?: string } = {}) {
      const at = time ?? Tone.now();
      const gain = partGain(options.part, at);
      if (gain <= 0) return;
      const velocity = clamp01(options.volume, 1) * (options.accent ? 1 : 0.6) * gain;
      const sampled = { woodblock: options.accent ? "woodblock-high" : "woodblock-low", claves: "claves", rim: "rim" } as const;
      const kind = options.sound ?? "beep";
      if (kind === "woodblock" || kind === "claves" || kind === "rim") {
        // These are quiet in a drum mix; lift them so they work as a click.
        if (playSample(sampled[kind], at, velocity, 3)) return;
        void library.load("drums");
        wood().triggerAttackRelease(options.accent ? 1250 : 900, 0.03, at, velocity);
      } else if (kind === "wood") {
        wood().triggerAttackRelease(options.accent ? 1250 : 900, 0.03, at, velocity);
      } else {
        beep().triggerAttackRelease(options.accent ? 1760 : 1175, 0.03, at, velocity);
      }
    },

    /**
     * Play one note. Duration is a Tone time ("8n", "2n") or seconds. The default instrument is
     * the sampled "piano"; see `lab.sound.instruments` for all of them.
     */
    note(pitch: Pitch, duration: string | number = "8n", time?: number, options: NoteOptions = {}) {
      const at = time ?? Tone.now();
      const gain = partGain(options.part, at);
      if (gain <= 0) return;
      voice(options.instrument).triggerAttackRelease(toFrequency(pitch), duration, at, clamp01(options.velocity, 0.8) * gain);
    },

    /** Play several notes together. */
    notes(pitches: Pitch[], duration: string | number = "2n", time?: number, options: NoteOptions = {}) {
      if (pitches.length === 0) return;
      const at = time ?? Tone.now();
      const gain = partGain(options.part, at);
      if (gain <= 0) return;
      voice(options.instrument).triggerAttackRelease(pitches.map(toFrequency), duration, at, clamp01(options.velocity, 0.7) * gain);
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
      await Promise.all(names.filter((name) => name === "drums" || isSampledInstrument(name)).map((name) => library.load(name as SampledInstrumentId | "drums")));
    },

    /** Whether a sampled instrument (or "drums") has finished loading. Synths are always ready. */
    isLoaded(name: Instrument | "drums") {
      if (name === "drums") return library.drumsLoaded();
      return isSynthInstrument(name) || library.sampler(name) !== undefined;
    },

    /** Play a chord from a symbol ("Cmaj7", "F#m7b5") or from a list of notes. */
    chord(chord: string | Pitch[], duration: string | number = "2n", time?: number, options: ChordOptions = {}) {
      const pitches = typeof chord === "string" ? voiceChord(chord, options.octave ?? 3) : chord;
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
          if (Array.isArray(item)) sound.notes(item, options.duration ?? "8n", at, options);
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
    drum(name: Drum, time?: number, options: { velocity?: number; part?: string } = {}) {
      if (!(name in DRUM_KIT)) throw new RangeError(`Unknown drum "${String(name)}". Use one of: ${DRUMS.join(", ")}`);
      const at = time ?? Tone.now();
      const gain = partGain(options.part, at);
      if (gain <= 0) return;
      const velocity = clamp01(options.velocity, 0.9) * gain;
      if (playSample(name, at, velocity)) return;
      void library.load("drums");
      switch (DRUM_STAND_IN[name]) {
        case "kick": kick().triggerAttackRelease("C1", "8n", at, velocity); break;
        case "snare": snare().triggerAttackRelease("16n", at, velocity); break;
        case "hat": hat().triggerAttackRelease("32n", at, velocity); break;
        case "openhat": openhat().triggerAttackRelease("8n", at, velocity); break;
        case "clap": clap().triggerAttackRelease("16n", at, velocity); break;
        case "rim": rim().triggerAttackRelease("E5", "32n", at, velocity); break;
      }
    },

    /** A sustained reference tone. Returns a handle to change or stop it. */
    drone(pitch: Pitch, options: DroneOptions = {}): Drone {
      const fade = options.fade ?? 0.15;
      const gain = new Tone.Gain(0).connect(out());
      const oscillator = new Tone.Oscillator(toFrequency(pitch), options.waveform ?? "sine").connect(gain).start();
      const level = (volume: number | undefined) => clamp01(volume, 0.4) * 0.6;
      gain.gain.rampTo(level(options.volume), fade);
      let stopped = false;
      const handle: Drone = {
        setPitch(next, glide = 0.05) {
          if (!stopped) oscillator.frequency.rampTo(toFrequency(next), glide);
        },
        setVolume(volume) {
          if (!stopped) gain.gain.rampTo(level(volume), 0.05);
        },
        stop(fadeOut = 0.2) {
          if (stopped) return;
          stopped = true;
          drones.delete(handle);
          gain.gain.rampTo(0, fadeOut);
          oscillator.stop(`+${fadeOut + 0.05}`);
          window.setTimeout(() => {
            oscillator.dispose();
            gain.dispose();
          }, (fadeOut + 0.2) * 1000);
        },
      };
      drones.add(handle);
      return handle;
    },

    /** Release every playing note and stop all drones. */
    stopAll() {
      for (const synth of instruments.values()) synth.releaseAll();
      library.releaseAll();
      for (const source of openHats) source.stop();
      openHats.clear();
      for (const drone of [...drones]) drone.stop(0.05);
    },
  };

  return sound;
}

export type Sound = ReturnType<typeof createSound>;
