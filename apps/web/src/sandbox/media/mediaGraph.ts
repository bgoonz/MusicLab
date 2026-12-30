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
  const start = context.currentTime + 0.02;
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
  let teardown: (() => void) | null = null;

  function set({ transpose, focus }: { transpose: number; focus: MediaFocus }) {
    teardown?.();
    source.disconnect();
    const parts: (() => void)[] = [];
    let tail: AudioNode = source;
    if (focus !== "full") {
      const filter = context.createBiquadFilter();
      filter.type = FILTERS[focus].type;
      filter.frequency.value = FILTERS[focus].frequency;
      filter.Q.value = FILTERS[focus].Q;
      tail.connect(filter);
      tail = filter;
      parts.push(() => filter.disconnect());
    }
    if (transpose !== 0) {
      const output = context.createGain();
      parts.push(pitchShifter(context, tail, output, transpose), () =>
        output.disconnect(),
      );
      output.connect(context.destination);
    } else {
      tail.connect(context.destination);
    }
    teardown = () => {
      for (const part of parts) part();
    };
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
      teardown?.();
      source.disconnect();
      void context.close();
    },
  };
}
