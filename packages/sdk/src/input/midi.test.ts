import { expect, it, vi } from "vitest";
import type { InputEvent } from "@practice-lab/protocol";

// The audio clock needs Web Audio; the times don't matter here.
vi.mock("./time", () => ({ wallClockToAudioTime: (at: number) => at }));
vi.mock("./output-time", () => ({ clockShift: () => 0 }));
const { createMidi } = await import("./midi");

function setUp() {
  let send: (event: InputEvent) => void = () => {};
  const midi = createMidi({
    permissions: ["midi"],
    // As the app answers a stop: with the event first.
    request: async (type: string) => {
      if (type === "input.stop") send({ kind: "stopped", source: "midi" });
    },
    onInput: (listener: typeof send) => void (send = listener),
  } as never);
  const press = (pitch: number, type = "note-on") =>
    send({
      kind: "midi",
      type,
      midi: pitch,
      velocity: 0.5,
      channel: 2,
      input: "Keys",
      at: 1,
    } as InputEvent);
  const heard: string[] = [];
  midi.onNote((note) =>
    heard.push(
      `${note.type} ${note.note} ${note.input} ${note.channel}, ${midi.held.length} held`,
    ),
  );
  return { midi, press, heard, send: (event: InputEvent) => send(event) };
}

it("stopping lets go of the keys still held, once each", async () => {
  const { midi, press, heard } = setUp();
  await midi.start();
  press(60);
  press(64);
  press(60, "note-off");
  press(67);
  heard.length = 0;
  await midi.stop();
  expect(heard).toEqual([
    "note-off E4 Keys 2, 1 held",
    "note-off G4 Keys 2, 0 held",
  ]);
  expect(midi.held).toEqual([]);
  expect(midi.active).toBe(false);
});

it("and so does MIDI stopped by the app", async () => {
  const { midi, press, heard, send } = setUp();
  await midi.start();
  press(60);
  const changed = vi.fn();
  midi.onChange(changed);
  send({ kind: "stopped", source: "midi" });
  expect(heard.at(-1)).toBe("note-off C4 Keys 2, 0 held");
  expect(changed).toHaveBeenCalledOnce();
});
