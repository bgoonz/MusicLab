import { outputDelay } from "../mic-and-camera/audio";

/** The clicks are lined up again when they are this far from the agreed beat… */
const OUT_OF_STEP_S = 0.03;
/** …this many looks running, so one late timer or a wobble in the reported output delay changes nothing. */
const OUT_OF_STEP_LOOKS = 4;

interface Click {
  when: number;
  osc: OscillatorNode;
  gain: GainNode;
}

/**
 * The clicks of the shared metronome at one tempo, counted from `start` (this side's clock, ms). That time is
 * turned into one on the audio clock, and every beat is counted from there, so the clicks never drift or
 * jitter with the main thread; they are played early by the output delay (Bluetooth headphones add 150 ms or
 * more), so both people hear the beat at the agreed moment rather than when their speakers get round to it.
 *
 * The audio clock stands still while the sound is interrupted (a phone call, a laptop asleep), so the clicks
 * are lined up with the agreed time again when it carries on.
 */
export class ClickTrack {
  #anchor: number;
  #next = 0;
  #off = 0;
  #clicks: Click[] = [];
  readonly #beat: number;

  constructor(
    private readonly context: AudioContext,
    private readonly bus: AudioNode,
    private readonly start: number,
    bpm: number,
    private readonly beats: number,
    /** The place in the bar of the first click: a new tempo goes on in the bar it came in. */
    private readonly place = 0,
  ) {
    this.#beat = 60 / bpm;
    this.#anchor = this.#agreed();
    this.#skipPast();
  }

  /** When the first click falls, on the audio clock. */
  get startsAt() {
    return this.#anchor;
  }

  #agreed() {
    return (
      this.context.currentTime +
      (this.start - Date.now()) / 1000 -
      outputDelay(this.context)
    );
  }

  #skipPast() {
    this.#next = Math.max(
      0,
      Math.ceil((this.context.currentTime - this.#anchor) / this.#beat),
    );
  }

  #keepInStep() {
    const agreed = this.#agreed();
    const off =
      this.context.state === "running" &&
      Math.abs(agreed - this.#anchor) > OUT_OF_STEP_S;
    this.#off = off ? this.#off + 1 : 0;
    if (this.#off < OUT_OF_STEP_LOOKS) return;
    this.#off = 0;
    this.takeBack();
    this.#anchor = agreed;
    this.#skipPast();
  }

  /** Hand the clicks of the next `ahead` seconds to the audio clock. */
  schedule(ahead: number) {
    this.#keepInStep();
    const { context } = this;
    const horizon = context.currentTime + ahead;
    for (
      let when = this.#anchor + this.#next * this.#beat;
      when < horizon;
      when = this.#anchor + ++this.#next * this.#beat
    ) {
      if (when < context.currentTime) continue;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.frequency.value =
        (this.#next + this.place) % this.beats === 0 ? 1600 : 1000;
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(0.8, when + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
      osc.connect(gain).connect(this.bus);
      osc.start(when);
      osc.stop(when + 0.08);
      const click = { when, osc, gain };
      this.#clicks.push(click);
      osc.onended = () => {
        gain.disconnect();
        this.#clicks = this.#clicks.filter((c) => c !== click);
      };
    }
  }

  /** Take back the clicks not heard yet, from `from` on (audio clock); one that is sounding rings out. */
  takeBack(from = 0) {
    const now = this.context.currentTime;
    for (const { when, osc, gain } of this.#clicks) {
      if (when <= now || when < from) continue;
      osc.stop();
      gain.disconnect();
    }
    this.#clicks = this.#clicks.filter((c) => c.when <= now || c.when < from);
  }
}
