import { describe, expect, it } from "vitest";
import { cutScript, runScript } from "./cut-script";

/** A pause is a place in the loop on screen: the next loop starts at its top. */
describe("Looper: a loop recorded after a pause starts at its top", () => {
  const run = async (code: string, after: string) => {
    const scope: Record<string, any> = {
      pausedAt: 5.2,
      overdub: null,
      opening: null,
      lab: {
        looper: {
          state: { status: after },
          clear: async () => {},
          undo: async () => {},
        },
      },
      press: (action: () => unknown) => action(),
      $: () => ({
        addEventListener: (_: string, handler: () => unknown) =>
          (scope.pressed = handler),
      }),
    };
    await runScript(`${code}`, scope);
    await scope.pressed?.();
    return scope.pausedAt;
  };
  const undo = `${cutScript("looper.html", "async function undo() {")} return undo();`;

  it("when the paused one is cleared", async () => {
    const clear = cutScript(
      "looper.html",
      '$("clear").addEventListener("click"',
    );
    expect(await run(clear, "empty")).toBeNull();
  });
  it("when its only layer is undone", async () => {
    expect(await run(undo, "empty")).toBeNull();
  });
  it("but undoing one layer of several keeps the place", async () => {
    expect(await run(undo, "stopped")).toBe(5.2);
  });
});

/**
 * An overdub's count-in while the loop plays with its click. The numbers and clicks go by the loop's next
 * top, the click's own beats by when Play started it; the two are lined up once, through wall time, so a
 * slow or stalled audio clock leaves them apart (29 December 2026: the numbers ran ahead of the dots).
 */
describe("Looper: an overdub's count-in has one time for its click, number and light", () => {
  const BEAT = 60 / 70;
  const DELAY = 0.02;
  const cut = (head: string, after?: string) =>
    cutScript("looper.html", head, after);
  const code = [
    cut("function heardNow() {"),
    cut("function clickSounds(bar, time) {"),
    cut("function overdubCount(state) {"),
    cut("async function armOverdub() {"),
    cut("const countsItself ="),
    cut("lab.clock.onBeat(", "let countLeft = null;"),
  ].join("\n");

  /**
   * Where the loop's top is on the tool's clock, when it was last lined up: the app started the loop
   * `lag` s after the tool asked, and the tool read its place `lag` s after the app sent it. A wait in
   * wall time is taken for the same wait in audio time.
   */
  const early = (audio: (wall: number) => number, lag: number) =>
    2 * (lag - (audio(lag) - audio(0)));

  /** Runs a count-in on a made-up audio clock; `ahead`: how far (s) the loop's top is before the click's. */
  function count(audio: (wall: number) => number, ahead: number) {
    const heard: { beat: number; at: number }[] = [];
    const numbers: { left: number; at: number }[] = [];
    const lights: { beat: number; at: number }[] = [];
    const timers: { due: number; run: () => void }[] = [];
    const drawings: { due: number; run: () => void }[] = [];
    let wall = 0;
    let onBeat: (info: Record<string, unknown>) => void = () => {};
    const top = 8 * BEAT;
    const at = top - ahead;
    const scope: Record<string, any> = {
      overdub: null,
      pausedAt: null,
      clickMode: "on",
      MIC_OPEN_S: 0.5,
      CLICK_AHEAD_S: 0.15,
      PUMP_MS: 15,
      values: { countIn: true },
      setTimeout: (run: () => void, ms: number) =>
        timers.push({ due: wall + ms / 1000, run }),
      wearingHeadphones: () => true,
      micOpen: () => false,
      tempoOf: () => 70,
      overdubPasses: () => 1,
      overdubCleaning: () => ({}),
      drawBeats: () => {},
      counted: () => {},
      renderPedal: () => {},
      render: () => {
        const left = scope.overdub?.left;
        if (left && left !== numbers.at(-1)?.left)
          numbers.push({ left, at: audio(wall) });
      },
      lightBeat: (beat: number) => {
        if (beat !== lights.at(-1)?.beat)
          lights.push({ beat, at: audio(wall) });
      },
      lab: {
        clock: {
          running: true,
          now: () => audio(wall) + 0.1,
          inputTime: () => audio(wall) - DELAY,
          onBeat: (callback: typeof onBeat) => (onBeat = callback),
        },
        sound: {
          click: (time: number) =>
            heard.push({ beat: heard.length, at: time + DELAY }),
        },
        looper: {
          state: {
            status: "playing",
            length: 8 * BEAT,
            speed: 1,
            reverse: false,
            beatsPerBar: 4,
            layers: [{}],
          },
          nextLoopStart: () => at,
          record: async () => ({}),
        },
      },
    };
    runScript(`${code}\n armOverdub();`, scope);
    let beats = 0;
    for (; audio(wall) < top + 1.5 * BEAT; wall += 0.001) {
      while (beats * BEAT <= audio(wall) + 0.1) {
        const time = beats * BEAT;
        onBeat({
          time,
          bar: Math.floor(beats / 4),
          beat: beats % 4,
          meter: { beats: 4 },
          ui: (run: () => void) => drawings.push({ due: time + DELAY, run }),
        });
        beats += 1;
      }
      for (const timer of timers.splice(0))
        if (timer.due <= wall) timer.run();
        else timers.push(timer);
      while (drawings[0] && drawings[0].due <= audio(wall))
        drawings.shift()!.run();
    }
    const from = at - 4 * BEAT + DELAY;
    const within = <T extends { at: number }>(all: T[]) =>
      all.filter((one) => one.at > from - 0.3 && one.at < at - 0.2);
    return {
      due: [0, 1, 2, 3].map((k) => from + k * BEAT),
      clicks: within(heard).map((click) => click.at),
      numbers,
      lights: within(lights),
      after: lights.filter((light) => light.at >= at - 0.2),
      top,
    };
  }

  const steady = (wall: number) => wall;
  const slow = (wall: number) => 0.58 * wall;
  /** Stands still for 0.3 s from `at`, as when a phone changes its audio. */
  const stall = (at: number) => (wall: number) =>
    wall - Math.min(0.3, Math.max(0, wall - at));

  it.each([
    ["a steady clock", steady, 0.03],
    ["a clock at 0.58 of its speed", slow, early(slow, 0.1)],
    ["a stall while Play was answered", steady, early(stall(0.02), 0.32) / 2],
    ["a stall in the count-in", stall(4.5 * BEAT), 0.03],
  ])("with %s", (_, audio, ahead) => {
    const { due, clicks, numbers, lights, after, top } = count(audio, ahead);
    expect(numbers.map((number) => number.left)).toEqual([4, 3, 2, 1]);
    expect(lights.map((light) => light.beat)).toEqual([0, 1, 2, 3]);
    expect(clicks).toHaveLength(4);
    due.forEach((time, k) => {
      expect(clicks[k]).toBeCloseTo(time, 5);
      // Never before its click is heard, and within a look at the clock (15 ms) of it.
      for (const shown of [numbers[k]!.at, lights[k]!.at]) {
        expect(shown).toBeGreaterThanOrEqual(time - 0.001);
        expect(shown).toBeLessThan(time + 0.02);
      }
    });
    // Then the lights are the click's again.
    expect(after[0]!.beat).toBe(0);
    expect(after[0]!.at).toBeCloseTo(top + DELAY, 1);
  });
});
