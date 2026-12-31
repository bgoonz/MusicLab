import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";

/**
 * The first press of Start waits while the browser asks for the microphone. Stop pressed meanwhile means
 * stop: once the microphone is allowed it goes off again, and nothing starts.
 */
function microphone() {
  let allow = () => {};
  const mic = {
    active: false,
    start: vi.fn(
      () =>
        new Promise<void>((resolve) => {
          allow = () => {
            mic.active = true;
            resolve();
          };
        }),
    ),
    stop: vi.fn(() => {
      mic.active = false;
    }),
    onPitch: () => {},
  };
  return { mic, allow: () => allow() };
}
/** Page elements by id, each one the same every time. */
function page(known: Record<string, unknown> = {}) {
  const made: Record<string, any> = { ...known };
  return (id: string) => (made[id] ??= standIn({ playing: false }));
}

describe("Stop while the browser asks for the microphone", () => {
  it("Sing-Back: nothing is asked and the microphone goes off", async () => {
    const { mic, allow } = microphone();
    const play = vi.fn();
    const scope: Record<string, any> = {
      lab: standIn({ mic }),
      $: page(),
      play,
      current: null,
      asked: 0,
      recordingTake: false,
      select: { mode: { value: "note" } },
      makeNote: () => ({ notes: [60] }),
    };
    const { next, stop } = runScript(
      `${cutScript("sing-back.html", "async function next() {")}
       ${cutScript("sing-back.html", "async function stop() {")}
       return { next, stop };`,
      scope,
    );
    /** The button has already turned back into Start when stop() runs. */
    const pressStop = () => {
      scope.$("start").playing = false;
      return stop();
    };
    let asking = next();
    await pressStop();
    allow();
    await asking;
    expect(play).not.toHaveBeenCalled();
    expect([mic.active, scope.current]).toEqual([false, null]);

    // Left alone, it asks; and a Start just after a Stop isn't cut off by the first one's answer.
    asking = next();
    await pressStop();
    const again = next();
    allow();
    await again;
    expect(play).toHaveBeenCalledTimes(1);
    expect(mic.active).toBe(true);
  });

  it("Vocal Warm-Ups: Done before the microphone is allowed turns it off", async () => {
    const { mic, allow } = microphone();
    let press = async () => {};
    const find = standIn({
      addEventListener: (_: string, handler: typeof press) => (press = handler),
    });
    const scope: Record<string, any> = {
      lab: standIn({ mic }),
      $: page({ find }),
      finding: false,
      running: false,
      heard: null,
    };
    runScript(
      `${cutScript("vocal-warm-ups.html", '$("find").addEventListener("click"')}
       ${cutScript("vocal-warm-ups.html", "function stopFinding(")}`,
      scope,
    );
    const first = press();
    await press();
    allow();
    await first;
    expect([scope.finding, mic.active]).toEqual([false, false]);
    const second = press();
    allow();
    await second;
    expect([scope.finding, mic.active]).toEqual([true, true]);
  });

  it("Play It as Written: a second press calls it off", async () => {
    const { mic, allow } = microphone();
    const clock = {
      running: false,
      start: vi.fn(),
      stop: vi.fn(),
      setRange() {},
      meter: { beats: 4, unit: 4 },
    };
    const scope: Record<string, any> = {
      lab: standIn({ mic, clock }),
      $: page(),
      listening: false,
      asking: null,
      waiting: () => false,
      tries: 0,
      setting: { timing: { value: "beat" }, input: { value: "mic" } },
      setInterval: () => 1,
      clearInterval: () => {},
    };
    const { start } = runScript(
      `${cutScript("sight-reading-listen.html", "async function start() {", "function tunesMode(")}
       ${cutScript("sight-reading-listen.html", "function stopListening() {")}
       return { start };`,
      scope,
    );
    const first = start();
    const second = start();
    allow();
    await Promise.all([first, second]);
    expect(clock.start).not.toHaveBeenCalled();
    expect([mic.active, scope.listening, scope.$("start").playing]).toEqual([
      false,
      false,
      false,
    ]);
    const third = start();
    allow();
    await third;
    expect(clock.start).toHaveBeenCalledTimes(1);
    expect(mic.active).toBe(true);
  });

  const waitMode = (steps: unknown[]) => {
    const { mic, allow } = microphone();
    const scope: Record<string, any> = {
      lab: standIn({ mic, clock: standIn({ running: false }) }),
      $: page(),
      steps,
      index: 0,
      running: false,
      listening: false,
      paused: false,
      micRefused: false,
      asked: 0,
      judged: new Set(),
      micInput: () => true,
      select: { mode: { value: "wait" }, input: { value: "mic" } },
    };
    const parts = [
      "async function connectInput(turn) {",
      "async function connected() {",
      "async function start() {",
      "function stopAll() {",
      "function transport(on) {",
      "async function resume() {",
    ].map((head) =>
      cutScript("sight-reading-listen.html", head, "function waitMode("),
    );
    const tool = runScript(
      `${parts.join("\n")} return { start, stopAll, resume };`,
      scope,
    );
    return { mic, allow, scope, ...tool };
  };

  for (const press of ["start", "resume"] as const)
    it(`Wait for Me: Stop during ${press} stays stopped`, async () => {
      const tool = waitMode([{ beat: 0, pitches: [60] }]);
      const waiting = tool[press]();
      tool.stopAll();
      tool.allow();
      await waiting;
      expect([tool.scope.running, tool.mic.active]).toEqual([false, false]);
      const again = tool[press]();
      tool.allow();
      await again;
      expect([tool.scope.running, tool.mic.active]).toEqual([true, true]);
    });

  it("Wait for Me: the microphone doesn't stay on when the music isn't there yet", async () => {
    const tool = waitMode([]);
    const waiting = tool.start();
    tool.allow();
    await waiting;
    expect([tool.scope.running, tool.mic.active]).toEqual([false, false]);
  });
});
