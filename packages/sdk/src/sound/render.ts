import * as Tone from "tone";
import type { Pattern, TimedEvent } from "../music/patterns";
import { INSTRUMENTS, createSound, type Instrument, type Sound } from "./sound";
import { SAMPLED_INSTRUMENTS } from "./sound-catalog";
import { encodeWav } from "../recordings/wav";

/** The longest passage lab.render.wav makes: two minutes of stereo fits lab.export's size limit. */
export const RENDER_MAX_SECONDS = 120;

export interface RenderOptions {
  /** How long the file is, in seconds (at most 120). */
  seconds: number;
  /** Tempo for `passage.beat` and `passage.play`, default 120. */
  bpm?: number;
  /**
   * Sampled instruments (or "drums") the passage uses. Instruments already loaded in the tool are
   * included anyway; any other instrument plays with its synth stand-in.
   */
  instruments?: (Instrument | "drums")[];
  /** Default 44100. */
  sampleRate?: number;
}

/** What the render callback gets besides its own sound engine. */
export interface Passage {
  bpm: number;
  /** Seconds from the start for a beat number (0 = the start). */
  beat(n: number): number;
  /** Schedule a pattern (from beat 0, or `options.beat`) or timed events on this render's sound. */
  play(
    events: Pattern | readonly TimedEvent[],
    options?: { instrument?: Instrument; beat?: number },
  ): void;
}

const isSampled = (name: string) =>
  SAMPLED_INSTRUMENTS.some((entry) => entry.id === name);

/**
 * lab.render.wav: play a passage into a file instead of the speakers. The callback schedules sounds
 * from time 0 on a sound engine of its own (the same instruments as lab.sound), and the whole passage
 * is rendered faster than real time. Resolves to WAV bytes for lab.export({ type: "wav" }).
 */
export function createRender(live: Sound) {
  let busy = false;
  return Object.freeze({
    maxSeconds: RENDER_MAX_SECONDS,
    async wav(
      options: RenderOptions,
      play: (sound: Sound, passage: Passage) => void | Promise<void>,
    ): Promise<Uint8Array> {
      const seconds = Number(options?.seconds);
      if (!(seconds > 0 && seconds <= RENDER_MAX_SECONDS))
        throw new RangeError(
          `lab.render.wav: seconds must be more than 0 and at most ${RENDER_MAX_SECONDS}`,
        );
      if (typeof play !== "function")
        throw new TypeError(
          "lab.render.wav: pass a function that schedules the sounds",
        );
      const bpm = options.bpm ?? 120;
      if (!(bpm >= 10 && bpm <= 400))
        throw new RangeError("lab.render.wav: bpm must be 10–400");
      const sampleRate = options.sampleRate ?? 44_100;
      if (![22_050, 32_000, 44_100, 48_000].includes(sampleRate))
        throw new RangeError(
          "lab.render.wav: sampleRate must be 22050, 32000, 44100 or 48000",
        );
      if (busy)
        throw new Error(
          "lab.render.wav: one render at a time; wait for the last one to finish",
        );
      busy = true;
      let original: ReturnType<typeof Tone.getContext> | undefined;
      try {
        // Load the samples on the live engine first: decoded samples are shared, so the offline engine
        // gets them without waiting on the network while Tone's offline context is the current one.
        const loaded = [
          ...INSTRUMENTS.filter(
            (name) => isSampled(name) && live.isLoaded(name),
          ),
          ...(live.isLoaded("drums") ? ["drums" as const] : []),
        ];
        const wanted = [
          ...new Set([...(options.instruments ?? []), ...loaded]),
        ];
        await live.load(...wanted);
        // Tone.Offline makes its offline context the current one and only puts the live one back
        // when the callback returns. A callback that throws (an unknown note, say) would leave every
        // later lab.sound and lab.clock call on a finished offline context: silence until a reload.
        original = Tone.getContext();
        const rendered = await Tone.Offline(
          async () => {
            // Note lengths and gaps like "2n" are worked out from the current transport: the render's own here.
            Tone.getTransport().bpm.value = bpm;
            const sound = createSound();
            await sound.load(...wanted);
            const perBeat = 60 / bpm;
            const passage: Passage = {
              bpm,
              beat: (n) => n * perBeat,
              play(events, playOptions = {}) {
                const start = (playOptions.beat ?? 0) * perBeat;
                const timed = Array.isArray(events)
                  ? (events as readonly TimedEvent[])
                  : (events as Pattern).at(start, bpm);
                for (const event of timed) {
                  const instrument = {
                    ...(playOptions.instrument
                      ? { instrument: playOptions.instrument }
                      : {}),
                    ...(event.velocity !== undefined
                      ? { velocity: event.velocity }
                      : {}),
                  };
                  if (event.drum !== undefined)
                    sound.drum(event.drum as never, event.time, instrument);
                  if (event.pitch !== undefined)
                    sound.note(
                      event.pitch,
                      event.duration,
                      event.time,
                      instrument,
                    );
                  if (typeof event.chord === "string")
                    sound.chord(
                      event.chord,
                      event.duration,
                      event.time,
                      instrument,
                    );
                }
              },
            };
            await play(sound, passage);
          },
          seconds,
          2,
          sampleRate,
        );
        const buffer = rendered.get();
        if (!buffer)
          throw new Error(
            "lab.render.wav: the browser couldn't render the audio",
          );
        return encodeWav(buffer);
      } finally {
        if (original && Tone.getContext() !== original)
          Tone.setContext(original);
        busy = false;
      }
    },
  });
}

export type Render = ReturnType<typeof createRender>;
