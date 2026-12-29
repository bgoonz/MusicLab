import { describePitch, type MidiNoteEvent } from "./analysis";
import { unreportedDelay, type InputHost } from "./mic";
import { wallClockToAudioTime } from "./time";

export interface TimedMidiNote extends MidiNoteEvent {
  /** Audio-clock time of the key press, on the same timeline as clock callbacks. */
  time: number;
  /** Name of the device it came from. */
  input: string;
}

/** MIDI keyboard input, received by the app and forwarded as note events. */
export function createMidi(host: InputHost) {
  let active = false;
  let generation = 0;
  let inputs: string[] = [];
  const held = new Set<number>();
  const listeners = new Set<(note: TimedMidiNote) => void>();
  const stateListeners = new Set<() => void>();
  const changed = () => {
    for (const listener of stateListeners) listener();
  };

  host.onInput((event) => {
    if (event.kind === "midi") {
      if (event.type === "note-on") held.add(event.midi);
      else held.delete(event.midi);
      const note: TimedMidiNote = {
        type: event.type,
        midi: event.midi,
        note: describePitch(440 * 2 ** ((event.midi - 69) / 12)).note,
        velocity: event.velocity,
        channel: event.channel,
        input: event.input,
        time: wallClockToAudioTime(event.at) - unreportedDelay(host),
      };
      for (const listener of listeners) listener(note);
    } else if (event.kind === "midi-inputs") {
      inputs = event.inputs;
      changed();
    } else if (event.kind === "stopped" && event.source === "midi") {
      active = false;
      held.clear();
      changed();
    }
  });

  return {
    /**
     * Start receiving notes from every connected MIDI keyboard (and ones plugged in later). Call
     * it from a click. Needs "midi" in the manifest's permissions.
     */
    async start() {
      if (!host.permissions.includes("midi"))
        throw new Error(
          'This tool needs "midi" in its manifest permissions to use lab.midi.',
        );
      if (active) return;
      const requested = generation;
      await host.request("input.start", { source: "midi" });
      // Not if stop() was called meanwhile.
      if (requested !== generation) return;
      active = true;
      changed();
    },

    /**
     * Stop receiving notes. Always asks the app, even when `active` is false: a start that timed out
     * while the browser's prompt was open can still have opened MIDI.
     */
    async stop() {
      if (!host.permissions.includes("midi")) return;
      generation++;
      await host.request("input.stop", { source: "midi" });
      active = false;
      held.clear();
      changed();
    },

    get active() {
      return active;
    },

    /** Names of the connected MIDI inputs. */
    get inputs(): string[] {
      return [...inputs];
    },

    /** MIDI numbers of the keys held down right now, low to high. */
    get held(): number[] {
      return [...held].sort((a, b) => a - b);
    },

    /** Called on every key press and release. Returns an unsubscribe function. */
    onNote(listener: (note: TimedMidiNote) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** Called when MIDI starts, stops, or a device is plugged in or out. */
    onChange(listener: () => void) {
      stateListeners.add(listener);
      return () => {
        stateListeners.delete(listener);
      };
    },
  };
}

export type Midi = ReturnType<typeof createMidi>;
