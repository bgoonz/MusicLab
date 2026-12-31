import { expect, it, vi } from "vitest";
import type { InputEvent } from "@practice-lab/protocol";

// The audio clock needs Web Audio; the times don't matter here.
vi.mock("./input/time", () => ({ wallClockToAudioTime: (at: number) => at }));
const { createMic } = await import("./input/mic");
const { createMidi } = await import("./input/midi");

/** Runs `act` and gives the errors that came out as uncaught, as the app would hear of them. */
async function uncaught(act: () => Promise<void>) {
  const errors: string[] = [];
  const later = vi
    .spyOn(globalThis, "queueMicrotask")
    .mockImplementation((run) => {
      try {
        run();
      } catch (error) {
        errors.push((error as Error).message);
      }
    });
  await act();
  later.mockRestore();
  return errors;
}

function host() {
  let send: (event: InputEvent) => void = () => {};
  return {
    permissions: ["microphone", "midi"],
    request: async () => undefined,
    onInput: (listener: typeof send) => void (send = listener),
    send: (event: InputEvent) => send(event),
  };
}
const fail = () => {
  throw new Error("the tool's own mistake");
};

it("a listener that throws leaves the microphone started and the next listener told", async () => {
  const app = host();
  const mic = createMic(app);
  const heard = vi.fn();
  for (const listener of [fail, heard]) {
    mic.onChange(listener);
    mic.onOnset(listener);
  }
  const errors = await uncaught(async () => {
    await mic.start();
    app.send({ kind: "onset", at: 1, level: 0.5 } as InputEvent);
  });
  expect(mic.active).toBe(true);
  expect(heard).toHaveBeenCalledTimes(2);
  expect(errors).toHaveLength(2);
});

it("a throwing MIDI listener doesn't keep key releases from a keyboard on screen", async () => {
  const app = host();
  const midi = createMidi(app);
  const heard: string[] = [];
  midi.onNote(fail);
  midi.onNote((note) => heard.push(note.type));
  const note = {
    kind: "midi",
    midi: 60,
    velocity: 1,
    channel: 1,
    input: "Keys",
  };
  await uncaught(async () => {
    app.send({ ...note, type: "note-on", at: 1 } as InputEvent);
    app.send({ ...note, type: "note-off", at: 2 } as InputEvent);
  });
  expect(heard).toEqual(["note-on", "note-off"]);
});
