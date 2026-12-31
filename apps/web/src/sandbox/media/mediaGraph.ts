import type { MediaFocus } from "@practice-lab/protocol";
import { preferPlayback } from "../../services/sound/audio-session";

/**
 * The sound path for lab.media: the file's element → an optional filter (hear one part) → an
 * optional pitch shifter (transpose without changing speed) → the speakers. Built only once the
 * musician transposes or focuses, so plain playback never goes through Web Audio.
 */
export interface MediaGraph {
  set(options: { transpose: number; focus: MediaFocus }): void;
  /** Resume after the browser suspended audio (needs a click). */
  resume(): Promise<void>;
  readonly suspended: boolean;
  close(): void;
}

const FILTERS: Record<
  Exclude<MediaFocus, "full">,
  { type: BiquadFilterType; frequency: number; Q: number }
> = {
  // Below ~300 Hz: bass lines and the kick.
  low: { type: "lowpass", frequency: 300, Q: 0.7 },
  // Around 1 kHz, roughly 250 Hz–4 kHz: voices, guitar, keys, horns.
  mid: { type: "bandpass", frequency: 1000, Q: 0.5 },
  // Above ~2.5 kHz: cymbals, picking and the top of the chords.
  high: { type: "highpass", frequency: 2500, Q: 0.7 },
};

/** The pitch shifter's voices start this long (s) after it is built. */
const SHIFTER_LEAD = 0.02;
/** How long (s) a change of key or focus takes to fade across. */
const FADE = 0.025;

interface Path {
  level: AudioParam;
  teardown(): void;
}

/**
 * A two-voice delay-line pitch shifter (the classic "Jungle" design): each voice reads a delay
 * line whose length ramps steadily, which shifts the pitch, and the two voices cross-fade so the
 * jump back at the end of each ramp is never heard.
 */
function pitchShifter(
  context: AudioContext,
  input: AudioNode,
  output: AudioNode,
  semitones: number,
) {
  const ratio = 2 ** (semitones / 12);
  const windowSeconds = 0.1;
  const sampleCount = Math.round(context.sampleRate);
  const ramp = context.createBuffer(1, sampleCount, context.sampleRate);
  const fade = context.createBuffer(1, sampleCount, context.sampleRate);
  const rampData = ramp.getChannelData(0);
  const fadeData = fade.getChannelData(0);
  const up = ratio > 1;
  for (let i = 0; i < sampleCount; i++) {
    const x = i / sampleCount;
    // Higher pitch: the delay shrinks. Lower: it grows.
    rampData[i] = up ? 1 - x : x;
    fadeData[i] = Math.sin(Math.PI * x) ** 2;
  }
  // One pass through each buffer takes windowSeconds / |1 - ratio| seconds.
  const rate = Math.abs(1 - ratio) / windowSeconds;
  const start = context.currentTime + SHIFTER_LEAD;
  const nodes: AudioNode[] = [];
  const sources: AudioBufferSourceNode[] = [];
  for (const offset of [0, 0.5]) {
    const delay = context.createDelay(1);
    delay.delayTime.value = 0;
    const depth = context.createGain();
    depth.gain.value = windowSeconds;
    const level = context.createGain();
    level.gain.value = 0;
    const modulator = context.createBufferSource();
    modulator.buffer = ramp;
    modulator.loop = true;
    modulator.playbackRate.value = rate;
    const crossfade = context.createBufferSource();
    crossfade.buffer = fade;
    crossfade.loop = true;
    crossfade.playbackRate.value = rate;
    modulator.connect(depth).connect(delay.delayTime);
    crossfade.connect(level.gain);
    input.connect(delay).connect(level).connect(output);
    modulator.start(start, offset);
    crossfade.start(start, offset);
    nodes.push(delay, depth, level);
    sources.push(modulator, crossfade);
  }
  return () => {
    for (const source of sources) {
      try {
        source.stop();
      } catch {
        /* already stopped */
      }
      source.disconnect();
    }
    for (const node of nodes) node.disconnect();
  };
}

export function createMediaGraph(element: HTMLMediaElement): MediaGraph {
  // Through Web Audio the file is no longer a plain media element, which WebKit plays through the
  // silent switch: out of "auto" (ambient) so a transposed file still sounds with the switch on.
  preferPlayback();
  const context = new AudioContext();
  const source = context.createMediaElementSource(element);
  /** The way through now, and the ones fading out behind it. */
  let current: Path | null = null;
  const leaving = new Map<Path, ReturnType<typeof setTimeout>>();

  /** One way from the file to the speakers, with its own level so it can fade in and out. */
  function build({
    transpose,
    focus,
  }: {
    transpose: number;
    focus: MediaFocus;
  }): Path {
    const input = context.createGain();
    const level = context.createGain();
    const parts: (() => void)[] = [
      () => source.disconnect(input),
      () => input.disconnect(),
      () => level.disconnect(),
    ];
    let tail: AudioNode = input;
    if (focus !== "full") {
      const filter = context.createBiquadFilter();
      filter.type = FILTERS[focus].type;
      filter.frequency.value = FILTERS[focus].frequency;
      filter.Q.value = FILTERS[focus].Q;
      tail.connect(filter);
      tail = filter;
      parts.push(() => filter.disconnect());
    }
    if (transpose !== 0)
      parts.push(pitchShifter(context, tail, level, transpose));
    else tail.connect(level);
    source.connect(input);
    level.connect(context.destination);
    return {
      level: level.gain,
      teardown() {
        for (const part of parts) part();
      },
    };
  }

  // A change while the song plays: the old way fades out as the new one fades in, so it doesn't tick.
  function set(options: { transpose: number; focus: MediaFocus }) {
    const old = current;
    const path = build(options);
    current = path;
    if (!old) return;
    // The pitch shifter's voices start this much later (pitchShifter).
    const at = context.currentTime + SHIFTER_LEAD;
    path.level.setValueAtTime(0, context.currentTime);
    path.level.setTargetAtTime(1, at, FADE / 4);
    old.level.setTargetAtTime(0, at, FADE / 4);
    leaving.set(
      old,
      setTimeout(
        () => {
          leaving.delete(old);
          old.teardown();
        },
        (SHIFTER_LEAD + FADE * 2) * 1000,
      ),
    );
  }

  return {
    set,
    resume: () => {
      preferPlayback();
      return context.resume();
    },
    get suspended() {
      return context.state === "suspended";
    },
    close() {
      for (const [path, timer] of leaving) {
        clearTimeout(timer);
        path.teardown();
      }
      leaving.clear();
      current?.teardown();
      current = null;
      source.disconnect();
      void context.close();
    },
  };
}
