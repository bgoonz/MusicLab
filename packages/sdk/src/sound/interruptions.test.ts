import { describe, expect, it, vi } from "vitest";
import { connectInterruptions } from "./interruptions";

function setUp(running: boolean) {
  let listener: (event: { kind: string }) => void = () => {};
  const clock = { running, stop: vi.fn() };
  const sound = { stopAll: vi.fn() };
  connectInterruptions({
    onInput: (next) => (listener = next),
    clock,
    sound,
  });
  return { send: (kind: string) => listener({ kind }), clock, sound };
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

  it("ignores every other input event", () => {
    const { send, clock, sound } = setUp(true);
    send("capture");
    send("stopped");
    expect(clock.stop).not.toHaveBeenCalled();
    expect(sound.stopAll).not.toHaveBeenCalled();
  });
});
