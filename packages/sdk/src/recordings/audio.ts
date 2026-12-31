import {
  AudioControlSchema,
  AudioOfferSchema,
  type AudioControl,
  type AudioOffer,
  type AudioState,
  type InputEvent,
  type RequestMethod,
} from "@practice-lab/protocol";
import { tell } from "../listeners";

const EMPTY: AudioState = {
  loaded: false,
  duration: 0,
  time: 0,
  playing: false,
  rate: 1,
  start: 0,
  end: 0,
  loop: false,
};

/**
 * lab.audio: practice with a recording the musician opens in the app. The app plays it (pitch
 * preserved when slowed) in its own panel; the tool never receives the file, only the player's
 * state. Needs "audio" in the manifest permissions.
 */
export function createAudio(
  allowed: boolean,
  request: (method: RequestMethod, params?: unknown) => Promise<unknown>,
  onInput: (listener: (event: InputEvent) => void) => void,
) {
  let state: AudioState = EMPTY;
  let peaks: readonly number[] = [];
  const listeners = new Set<(state: AudioState) => void>();
  if (allowed) {
    onInput((event) => {
      if (event.kind !== "audio") return;
      if (event.state.peaks) peaks = Object.freeze([...event.state.peaks]);
      const { peaks: _peaks, ...rest } = event.state;
      state = Object.freeze({ ...rest });
      tell(listeners, state);
    });
  }

  function check() {
    if (!allowed)
      throw new Error(
        'This tool needs "audio" in its manifest permissions to use lab.audio.',
      );
  }
  async function control(command: AudioControl) {
    check();
    const parsed = AudioControlSchema.safeParse(command);
    if (!parsed.success)
      throw new RangeError(
        "Times are seconds from 0 to 86400 and the rate is 0.25 to 2.",
      );
    await request("audio.control", parsed.data);
  }

  return Object.freeze({
    /** Ask the musician to open a recording in the app's player, optionally with a loop and speed. */
    async offer(options: AudioOffer = {}): Promise<void> {
      check();
      const parsed = AudioOfferSchema.safeParse(options);
      if (!parsed.success)
        throw new RangeError(
          "Use seconds from 0 to 86400 (end after start), a rate from 0.25 to 2, and a prompt of at most 200 characters.",
        );
      await request("audio.player", { action: "show", offer: parsed.data });
    },
    /** Remove the player. */
    async hide(): Promise<void> {
      check();
      await request("audio.player", { action: "hide" });
    },
    play: () => control({ action: "play" }),
    pause: () => control({ action: "pause" }),
    seek: (time: number) => control({ action: "seek", time }),
    /** Loop (or play) between two times in seconds. */
    setRange: (start: number, end: number) =>
      control({ action: "range", start, end }),
    /** Speed, 0.25–2; the pitch stays the same. */
    setRate: (rate: number) => control({ action: "rate", rate }),
    setLoop: (loop: boolean) => control({ action: "loop", loop }),
    /** The player's latest state. */
    get state(): AudioState {
      return state;
    },
    /** Loudest level (0–1) per slice of the whole file, for drawing a waveform; empty until loaded. */
    get peaks(): readonly number[] {
      return peaks;
    },
    /** Hear every change: a file loaded, play or pause, the position (a few times a second), range or speed. */
    onChange(listener: (state: AudioState) => void): () => void {
      check();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  });
}
