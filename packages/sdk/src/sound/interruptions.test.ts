import { describe, expect, it, vi } from "vitest";
import { connectInterruptions } from "./interruptions";

function setUp(running: boolean, label?: string) {
  let listener: (event: { kind: string }) => void = () => {};
  const clock = { running, stop: vi.fn() };
  const sound = { stopAll: vi.fn() };
  const button = {
    getAttribute: () => null,
    closest: () => null,
    textContent: label,
    click: vi.fn(),
  };
  connectInterruptions({
    onInput: (next) => (listener = next),
    clock,
    sound,
    startStop: () => (label ? (button as unknown as Element) : null),
  });
  return { send: (kind: string) => listener({ kind }), clock, sound, button };
}

describe("the phone taking the sound (the app's interrupted event)", () => {
  it("stops the clock and every sound", () => {
    const { send, clock, sound } = setUp(true);
    send("interrupted");
    expect(clock.stop).toHaveBeenCalledOnce();
    expect(sound.stopAll).toHaveBeenCalledOnce();
  });

  it("silences a drone even when the clock isn't running", () => {
    const { send, clock, sound } = setUp(false);
    send("interrupted");
    expect(clock.stop).not.toHaveBeenCalled();
    expect(sound.stopAll).toHaveBeenCalledOnce();
  });

  it("presses the button of a tool that keeps its own time (a score, a drone), only when it reads as Stop", () => {
    const playing = setUp(false, "Stop");
    playing.send("interrupted");
    expect(playing.button.click).toHaveBeenCalledOnce();
    expect(playing.sound.stopAll).toHaveBeenCalledOnce();

    const still = setUp(false, "Start");
    still.send("interrupted");
    expect(still.button.click).not.toHaveBeenCalled();
  });

  it("silences the tool even when its button fails", () => {
    const { send, sound, button } = setUp(false, "Stop");
    button.click.mockImplementation(() => {
      throw new Error("the tool's fault");
    });
    send("interrupted");
    expect(sound.stopAll).toHaveBeenCalledOnce();
  });

  it("ignores every other input event", () => {
    const { send, clock, sound } = setUp(true);
    send("capture");
    send("stopped");
    expect(clock.stop).not.toHaveBeenCalled();
    expect(sound.stopAll).not.toHaveBeenCalled();
  });
});
