import { describe, expect, it } from "vitest";
import { RecordingSession, type SessionTimers } from "./recording-session";

const fakeTimers = () => {
  const pending = new Map<number, () => void>();
  let next = 1;
  const timers: SessionTimers = {
    setTimeout: (action) => {
      const id = next++;
      pending.set(id, action);
      return id;
    },
    clearTimeout: (id) => {
      pending.delete(id as number);
    },
  };
  return {
    timers,
    pending,
    fire: () => {
      for (const [id, action] of [...pending]) {
        pending.delete(id);
        action();
      }
    },
  };
};

describe("RecordingSession", () => {
  it("starts one take at a time (a double click opens one microphone)", () => {
    const session = new RecordingSession(fakeTimers().timers);
    expect(session.begin()).not.toBeNull();
    expect(session.busy).toBe(true);
    expect(session.begin()).toBeNull();
    session.end();
    expect(session.busy).toBe(false);
    expect(session.begin()).not.toBeNull();
  });

  it("Stop during the count-in cancels it and lets the microphone go", () => {
    const { timers, pending, fire } = fakeTimers();
    const session = new RecordingSession(timers);
    const run = session.begin()!;
    const log: string[] = [];
    run.onEnd(() => log.push("tracks stopped"));
    run.onEnd(() => log.push("clicks closed"));
    run.later(() => log.push("recording"), 2_000);
    session.end();
    expect(pending.size).toBe(0);
    fire();
    expect(log).toEqual(["clicks closed", "tracks stopped"]);
  });

  it("leaving the page during the prompt shuts the microphone that opens afterwards", () => {
    const session = new RecordingSession(fakeTimers().timers);
    const run = session.begin()!;
    session.end(); // unmount while the browser asks
    expect(run.alive).toBe(false);
    let stopped = false;
    run.onEnd(() => {
      stopped = true;
    });
    expect(stopped).toBe(true);
  });

  it("runs the count-in when not stopped, and every cleanup even if one throws", () => {
    const { timers, fire } = fakeTimers();
    const session = new RecordingSession(timers);
    const run = session.begin()!;
    let started = false;
    let closed = false;
    run.onEnd(() => {
      closed = true;
    });
    run.onEnd(() => {
      throw new Error("already closed");
    });
    run.later(() => {
      started = true;
    }, 100);
    fire();
    expect(started).toBe(true);
    session.end();
    expect(closed).toBe(true);
  });
});
