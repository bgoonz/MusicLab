import { describePitch, type MidiNoteEvent } from "./analysis";
import { unreportedDelay, type InputHost } from "./mic";
import { clockShift } from "./output-time";
import { wallClockToAudioTime } from "./time";
import { tell } from "../listeners";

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
  /** The keys held down, with where each came from. */
  const held = new Map<number, Pick<TimedMidiNote, "channel" | "input">>();
  const listeners = new Set<(note: TimedMidiNote) => void>();
  const stateListeners = new Set<() => void>();
  const changed = () => {
    tell(stateListeners);
  };

  /** Tell the listeners of a key press or release at wall-clock time `at`. */
  const play = (
    note: Pick<
      TimedMidiNote,
      "type" | "midi" | "velocity" | "channel" | "input"
    >,
    at: number,
  ) =>
    tell(listeners, {
      ...note,
      note: describePitch(440 * 2 ** ((note.midi - 69) / 12)).note,
      time: wallClockToAudioTime(at) - unreportedDelay(host),
    });
  /** Nothing more arrives: the keys still held are let go, as nobody would hear of it when they are. */
  const off = () => {
    active = false;
    const at = performance.timeOrigin + performance.now() + clockShift();
    for (const [midi, from] of [...held]) {
      held.delete(midi);
      play({ type: "note-off", midi, velocity: 0, ...from }, at);
    }
    changed();
  };

  host.onInput((event) => {
    if (event.kind === "midi") {
      const { type, midi, velocity, channel, input, at } = event;
      if (type === "note-on") held.set(midi, { channel, input });
      else held.delete(midi);
      play({ type, midi, velocity, channel, input }, at);
    } else if (event.kind === "midi-inputs") {
      inputs = event.inputs;
      changed();
    } else if (event.kind === "stopped" && event.source === "midi") {
      off();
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
      off();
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
      return [...held.keys()].sort((a, b) => a - b);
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
