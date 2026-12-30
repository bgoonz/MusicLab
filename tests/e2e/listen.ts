import type { Frame } from "@playwright/test";

// Listen to what reaches the speakers: every connection to an AudioContext's destination is also fed
// to an analyser, in every frame (the tool runs in the sandbox frame).
export const tapScript = () => {
  const connect = AudioNode.prototype.connect as (
    this: AudioNode,
    ...args: unknown[]
  ) => unknown;
  const taps: AnalyserNode[] = [];
  const tapped = new WeakMap<BaseAudioContext, AnalyserNode>();
  (AudioNode.prototype as unknown as { connect: unknown }).connect = function (
    this: AudioNode,
    ...args: unknown[]
  ) {
    const result = connect.apply(this, args);
    if (args[0] instanceof AudioDestinationNode) {
      let tap = tapped.get(this.context);
      if (!tap) {
        tap = this.context.createAnalyser();
        tap.fftSize = 2048;
        tapped.set(this.context, tap);
        taps.push(tap);
      }
      connect.call(this, tap);
    }
    return result;
  };
  (window as unknown as { audioPeak: () => number }).audioPeak = () => {
    let peak = 0;
    for (const tap of taps) {
      const data = new Float32Array(tap.fftSize);
      tap.getFloatTimeDomainData(data);
      for (const value of data) peak = Math.max(peak, Math.abs(value));
    }
    return peak;
  };
  // How far the audio clocks have run (s), to tell a sound after Stop from a slow clock still fading.
  (window as unknown as { audioTime: () => number }).audioTime = () =>
    Math.max(0, ...taps.map((tap) => tap.context.currentTime));
};

/**
 * Listens until something is heard, for `ms` at most, and gives how loud it was. Start it before the press: in a
 * slow count-in the next click is almost two seconds after the first, so listening from later can miss both.
 */
export async function firstSound(frame: Frame, ms = 8000) {
  return frame.evaluate(async (longest) => {
    const read = (window as unknown as { audioPeak: () => number }).audioPeak;
    const end = performance.now() + longest;
    let peak = read();
    while (peak <= 0.005 && performance.now() < end) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      peak = read();
    }
    return peak;
  }, ms);
}

/** The first sound at its loudest: waits for it, for `ms` at most, then listens on for the length of a click. */
export async function firstPeak(frame: Frame, ms = 8000) {
  return frame.evaluate(async (longest) => {
    const read = (window as unknown as { audioPeak: () => number }).audioPeak;
    const until = async (end: number, enough: number) => {
      let peak = 0;
      while (peak <= enough && performance.now() < end) {
        peak = Math.max(peak, read());
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
      return peak;
    };
    const start = await until(performance.now() + longest, 0.005);
    return Math.max(start, await until(performance.now() + 120, Infinity));
  }, ms);
}
