import { describe, expect, it, vi } from "vitest";
import { tapTempo } from "../packages/sdk/src/ui/tap-tempo";
import { cutScript, runScript, standIn } from "./cut-script";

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

describe("Looper: Half speed and Reverse with the click on", () => {
  /** Presses Half speed or Reverse; the loop is then as `state` says. */
  function press(state: Record<string, unknown>, running = true) {
    const scope: Record<string, any> = {
      ...{ said: "", overdub: null, clickMode: "on", values: { click: true } },
      message: (text: string) => (scope.said = text),
      stopClock: () => {
        scope.lab.clock.running = false;
        scope.clickMode = "off";
      },
      lab: {
        clock: { running },
        looper: {
          state: { status: "playing", bars: 2, bpm: 90, speed: 1, ...state },
        },
      },
    };
    const cut = (head: string) => cutScript("looper.html", head);
    runScript(
      [
        cut("const tempoOf ="),
        cut("const CLICK_LATER ="),
        cut("function syncClick() {"),
        cut("function speedChanged() {"),
        "speedChanged();",
      ].join("\n"),
      scope,
    );
    const { clickMode, said, lab } = scope;
    return { clickMode, running: lab.clock.running, said };
  }

  it("stops the clock, as the loop no longer shares its beats", () => {
    const off = { clickMode: "off", running: false, said: "" };
    expect(press({ speed: 0.5 })).toEqual(off);
    expect(press({ reverse: true })).toEqual(off);
  });
  it("keeps the click off back at normal speed, and says when it comes", () => {
    expect(press({}, false)).toMatchObject({
      clickMode: "off",
      said: expect.stringContaining("the next time the loop starts"),
    });
    expect(press({ bars: null }, false).said).toBe(""); // a free loop has no click
  });
});

describe("Looper: what the hints say", () => {
  const hint = (
    state: Record<string, unknown>,
    options: Record<string, unknown> = {},
    pausedAt: number | null = null,
  ) =>
    runScript(
      `${cutScript("looper.html", "const tempoOf =")} ${cutScript("looper.html", "function hint(state, o) {")} return hint(state, o);`,
      {
        state: { speed: 1, bars: 2, bpm: 90, ...state },
        o: { countIn: true, passes: 1, ...options },
        pausedAt,
        overdub: null,
        listening: () => false,
      },
    ) as string;

  it.each(["playing", "stopped"])(
    "%s: how much an overdub records",
    (status) => {
      expect(hint({ status })).toContain("one pass");
      expect(hint({ status }, { passes: 4 })).toContain("4 passes");
      expect(hint({ status }, { passes: 4 })).not.toContain("one pass");
      expect(hint({ status }, { passes: 8 })).toContain(
        "until you press again",
      );
    },
  );
  it("paused: where Play carries on from", () => {
    const paused = (state = {}) => hint({ status: "stopped", ...state }, {}, 3);
    expect(paused()).toContain("from the start of the bar");
    expect(paused({ bars: null })).toContain("where it stopped");
    expect(paused({ speed: 0.5 })).toContain("again from the top");
  });
});

describe("Looper: I'm wearing headphones", () => {
  const chosen = (saved: Record<string, unknown>, choice = true) => {
    const values = { headphones: null };
    runScript(
      `${cutScript("looper.html", "function apply(saved")} apply(saved, choice);`,
      { values, saved, choice, CHOICES: [], show: () => {} },
    );
    return values.headphones;
  };
  it("is a routine's choice only when it says yes: every setting comes with a routine", () => {
    expect(chosen({ headphones: false })).toBeNull();
    expect(chosen({ headphones: true })).toBe(true);
  });
  it("is the musician's own choice either way", () => {
    const saved = { headphones: false, headphonesChosen: true };
    expect(chosen(saved)).toBe(false);
    expect(chosen({ ...saved, headphones: true })).toBe(true);
    expect(chosen({ headphones: false, headphonesChosen: false })).toBeNull();
  });
});

describe("Looper: when the layers change", () => {
  /** Tells the tool the loop changed; the notes on screen were heard in layer "a". */
  const change = (state: Record<string, unknown>) => {
    const heard = { hidden: false };
    const said: string[] = [];
    let changed: (state: unknown) => void = () => {};
    runScript(cutScript("looper.html", "lab.looper.onChange("), {
      ...{ layersHeard: "a", overdub: null, unbled: new Set(), values: {} },
      ...{ recorded: 0, best: 0, cancelledAt: 0, wasListening: false },
      listening: () => false,
      finishedLine: () => null,
      $: () => heard,
      lab: standIn({
        announce: (text: string) => said.push(text),
        looper: { onChange: (then: typeof changed) => (changed = then) },
      }),
    });
    changed({ layers: [{ id: "a" }], status: "stopped", ...state });
    return { hidden: heard.hidden, said };
  };
  it("the notes heard in the old ones go", () => {
    expect(change({}).hidden).toBe(false);
    expect(change({ layers: [] }).hidden).toBe(true);
    expect(change({ layers: [{ id: "a" }, { id: "b" }] }).hidden).toBe(true);
    expect(change({ layers: [{ id: "c" }] }).hidden).toBe(true);
  });
  it("the first layer isn't said to be playing: the loop has stopped", () => {
    const finished = { number: 1 };
    expect(change({ finished }).said).toEqual(["Layer 1 recorded. 1 layer."]);
    expect(change({ finished, status: "playing" }).said).toEqual([
      "Layer 1 recorded. 1 layer playing.",
    ]);
  });
});

describe("Looper: a volume slider dragged quickly", () => {
  it("ends where it was let go, though the app turns some values away", async () => {
    vi.useFakeTimers();
    try {
      let moved = () => {};
      const slider = {
        value: "1",
        addEventListener: (_: string, then: () => void) => (moved = then),
      };
      const sent: number[] = [];
      let volume = 1;
      const messages: string[] = [];
      const scope: Record<string, any> = {
        slider,
        message: (text: string) => messages.push(text),
        send: async (value: number) => {
          sent.push(value);
          if (sent.length === 2)
            throw new Error("Too many requests. Try again in a moment.");
          volume = value;
        },
      };
      const looper = (head: string) => cutScript("looper.html", head);
      runScript(
        `${looper("const SLIDE_MS")} ${looper("async function press(")} ${looper("function slide(")}
         const sliding = new Set(); slide(slider, send);`,
        scope,
      );
      for (let step = 19; step >= 1; step--) {
        slider.value = String(step / 20);
        moved();
        await vi.advanceTimersByTimeAsync(20);
      }
      await vi.advanceTimersByTimeAsync(1000);
      expect(volume).toBe(0.05);
      expect(sent.length).toBeLessThan(8);
      expect(messages.filter(Boolean)).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Looper: tap tempo", () => {
  const FILE = "looper.html";
  type Tap = (
    earlier: number[],
    now: number,
  ) => { taps: number[]; bpm: number };
  const own = runScript(
    `${cutScript(FILE, "function tapTempo(")} return tapTempo;`,
    {},
  ) as Tap;
  const bpm = (gaps: number[], tap = own) => {
    let at = 1000;
    let last = tap([], at);
    for (const gap of gaps) last = tap(last.taps, (at += gap));
    return Math.round(last.bpm);
  };

  it("leaves a stumble out and starts again at a new speed, as every other tool's", () => {
    expect(bpm([750, 750, 750, 1125, 750])).toBe(80);
    expect(bpm([750, 750, 750, 500, 500])).toBe(120);
    for (const gaps of [
      [750],
      [750, 400],
      [750, 750, 1125],
      [600, 610, 4000, 500],
      [750, 750, 750, 500, 500, 500, 510, 490, 500],
    ])
      expect(bpm(gaps)).toBe(bpm(gaps, tapTempo as Tap));
  });

  it("counts the press, and a key's click", () => {
    const heard: Record<string, (event: object) => void> = {};
    const tap = vi.fn();
    const button = {
      addEventListener: (type: string, then: (event: object) => void) =>
        (heard[type] = then),
    };
    runScript(
      `${cutScript(FILE, '$("tap").addEventListener("pointerdown"')} ${cutScript(FILE, '$("tap").addEventListener("click"')}`,
      { $: () => button, tap },
    );
    heard.pointerdown!({ button: 0 });
    heard.click!({ detail: 1 });
    expect(tap).toHaveBeenCalledTimes(1);
    heard.click!({ detail: 0 });
    expect(tap).toHaveBeenCalledTimes(2);
  });
});

describe("Looper: an overdub on a loop longer than 25 seconds", () => {
  const BAR = (4 * 60) / 70;
  /** Presses Overdub `into` seconds into 8 bars at 70 BPM: where in the loop it starts, and what it says. */
  function overdubAt(into: number, over = {}) {
    let asked: any;
    const state = {
      ...{ status: "playing", length: 8 * BAR, speed: 1, reverse: false },
      ...{ bars: 8, bpm: 70, beatsPerBar: 4, layers: [{}], ...over },
    };
    const scope: Record<string, any> = {
      ...{ overdub: null, pausedAt: null, MIC_OPEN_S: 0.5, CLICK_AHEAD_S: 0 },
      ...{ values: { countIn: true }, heardNow: () => 0, setTimeout: () => 0 },
      ...{ overdubPasses: () => 1, overdubCleaning: () => ({}) },
      ...{ state, o: { countIn: true, passes: 1 }, listening: () => false },
      lab: standIn({
        clock: { running: true, now: () => 100 },
        looper: {
          state,
          nextLoopStart: () => 100 + 8 * BAR - into,
          record: async (options: object) => void (asked = options),
        },
      }),
    };
    const hint = runScript(
      ["const tempoOf =", "function overdubCount(state) {"]
        .concat("async function armOverdub() {", "function hint(state, o) {")
        .map((head) => cutScript("looper.html", head))
        .join("\n") + " armOverdub(); return hint(state, o);",
      scope,
    ) as string;
    return { place: asked.at - 100 + into, wait: asked.at - 100, hint };
  }
  it.each([0.1, 1, 2.4, 8 * BAR - 1])(
    "%f s in: starts on a bar line",
    (into) => {
      const { place, wait, hint } = overdubAt(into);
      expect(Math.abs(place / BAR - Math.round(place / BAR))).toBeLessThan(
        1e-6,
      );
      expect(wait).toBeGreaterThan(BAR + 0.6); // the count-in fits before it
      expect(wait).toBeLessThan(2 * BAR + 0.7);
      expect(hint).toContain("partway through the loop");
    },
  );
  it("starts at the top when that is near enough", () => {
    const { place, hint } = overdubAt(10);
    expect(place).toBeCloseTo(8 * BAR);
    expect(hint).toContain("at the top of the loop");
  });
  it("starts after the count-in in a loop with no beat", () => {
    expect(overdubAt(1, { bars: null, bpm: null }).wait).toBeLessThan(5);
  });
});

describe("Looper: with Input on Audio file", () => {
  it.each([
    ["playing", "Adds a layer", "added as a layer"],
    ["stopped", "Adds a layer", "added as a layer"],
    ["empty", "The first file sets the loop", "the first one sets the loop"],
  ])("%s: the pedal offers a file, as it opens one", (status, small, hint) => {
    const parts: Record<string, any> = {};
    const scope: Record<string, any> = {
      ...{ source: "file", overdub: null, opening: null, pausedAt: null },
      ...{ state: { status, length: status === "empty" ? 0 : 8, bars: 2 } },
      ...{ options: () => ({ passes: 1 }), listening: () => false },
      $: (id: string) => (parts[id] ??= standIn({ textContent: "" })),
    };
    const said = runScript(
      ["const tempoOf =", "function label(", "function renderPedal("]
        .concat("function hint(state, o) {")
        .map((head) => cutScript("looper.html", head))
        .join("\n") + " renderPedal(state); return hint(state, options());",
      scope,
    );
    expect(parts["pedal-big"].textContent).toBe("Add audio file");
    expect(parts["pedal-small"].textContent).toBe(small);
    expect(said).toContain(hint);
  });
});

describe("Looper: drawing what the loop is", () => {
  const render = (over: Record<string, unknown>, state = {}) => {
    const parts: Record<string, any> = {};
    const scope: Record<string, any> = {
      ...{ busy: false, overdub: null, opening: null, pausedAt: 5 },
      ...{ rows: new Map(), document: { querySelectorAll: () => [] } },
      ...{ $: (id: string) => (parts[id] ??= standIn()), STATUS: {} },
      state: { ...{ status: "empty", length: 0, layers: [] }, ...state },
      ...{ keyboard: () => true, listening: () => false, ...over },
      lab: standIn({ clock: { running: false } }),
    };
    runScript(
      `${cutScript("looper.html", "function render(state) {")} render(state);`,
      scope,
    );
    return { scope, parts };
  };
  const loop = { status: "stopped", length: 8 };
  it("a place paused at goes with its loop, however that went", () => {
    expect(render({}).scope.pausedAt).toBeNull();
    expect(render({}, loop).scope.pausedAt).toBe(5);
  });
  it("the overdub's length can't change while one is made", () => {
    expect(render({}, loop).parts.passes.disabled).toBe(false);
    expect(render({ overdub: {} }, loop).parts.passes.disabled).toBe(true);
  });
  it("the tempo is set from the press on", () => {
    expect(render({}).parts.tap.disabled).toBe(false);
    expect(render({ busy: true }).parts.tap.disabled).toBe(true);
  });
  it("T does nothing then", () => {
    const tapped = (disabled: boolean) => {
      const changed = vi.fn();
      const scope: Record<string, any> = {
        ...{ taps: [], values: { mode: "click", bpm: 70 }, changed },
        ...{ tapTempo: () => ({ taps: [], bpm: 96 }), $: () => ({ disabled }) },
        lab: { looper: { state: { status: "recording", length: 0 } } },
      };
      runScript(
        `${cutScript("looper.html", "function tap() {")} tap();`,
        scope,
      );
      return scope.values.bpm;
    };
    expect(tapped(true)).toBe(70);
    expect(tapped(false)).toBe(96);
  });
});

it("Looper: an emptied Tempo or Beats per bar box keeps the number it had", () => {
  const change: Record<string, () => void> = {};
  const boxes: Record<string, any> = {};
  const box = (id: string) =>
    (boxes[id] ??= {
      value: "",
      addEventListener: (_: string, then: () => void) => (change[id] = then),
    });
  const scope: Record<string, any> = {
    ...{ values: { bpm: 96, beats: 3 }, $: box, changed: () => {} },
  };
  runScript(
    ["const number =", "const options =", '$("bpm").addEventListener("change"']
      .concat('$("beats-per-bar").addEventListener("change"')
      .map((head) => cutScript("looper.html", head))
      .join("\n"),
    scope,
  );
  change.bpm!();
  change["beats-per-bar"]!();
  expect([scope.values.bpm, scope.values.beats]).toEqual([96, 3]);
  expect([boxes.bpm.value, boxes["beats-per-bar"].value]).toEqual([96, 3]);
  boxes.bpm.value = "10";
  change.bpm!();
  expect(boxes.bpm.value).toBe(40);
});

describe("Looper: a change made before the saved settings came", () => {
  it("stays, and the other saved settings and the best come back", async () => {
    const values: Record<string, unknown> = {};
    const saves: unknown[] = [];
    let arrive!: (saved: unknown) => void;
    const scope = {
      values,
      best: 0,
      kept: null,
      preferences: () => ({ ...values, best: scope.best }),
      apply: (from: Record<string, unknown>) => {
        for (const key of ["bpm", "click", "headphonesChosen"])
          if (from[key] !== undefined) values[key] = from[key];
      },
      render: () => {},
      lab: {
        settings: { preset: false, values: { bpm: 70, click: true } },
        looper: { state: {} },
        load: () => new Promise((resolve) => (arrive = resolve)),
        save: (data: unknown) => saves.push(data),
      },
    };
    runScript(
      `apply(lab.settings.values, lab.settings.preset);
       const opened = preferences();
       ${cutScript("looper.html", "lab.load().then((saved) => {")}`,
      scope,
    );
    values.click = false;
    arrive({ bpm: 112, click: true, headphonesChosen: false, best: 4 });
    await Promise.resolve();
    await Promise.resolve();
    expect(values).toMatchObject({ bpm: 112, click: false });
    expect(saves).toHaveLength(1);
    expect(saves[0]).toMatchObject({ bpm: 112, click: false });
  });
});

/** At half speed the loop sounds at half its tempo: the saved file and the numbers say so. */
describe("Looper: a loop's tempo is the one it sounds at", () => {
  const code = [
    cutScript("looper.html", "const tempoOf ="),
    cutScript("looper.html", "const heardBpm ="),
  ].join("\n");
  const bpm = (state: object) =>
    runScript(`${code}\nreturn heardBpm(state);`, { state });

  it("halves at half speed, and is nothing for a free loop", async () => {
    expect(await bpm({ bars: 2, bpm: 100, speed: 1 })).toBe(100);
    expect(await bpm({ bars: 2, bpm: 100, speed: 0.5 })).toBe(50);
    expect(await bpm({ bars: null, bpm: null, speed: 0.5 })).toBe(0);
  });

  it("names the saved file by it", async () => {
    const names: string[] = [];
    let pressed: () => unknown = () => {};
    const save = cutScript("looper.html", '$("save").addEventListener("click"');
    await runScript(`${code}\n${save}`, {
      lab: {
        looper: {
          state: { bars: 2, bpm: 100, speed: 0.5 },
          save: async ({ name }: { name: string }) => {
            names.push(name);
            return { saved: true, name };
          },
        },
      },
      message: () => {},
      press: (action: () => unknown) => action(),
      $: () => ({
        addEventListener: (_: string, handler: () => unknown) =>
          (pressed = handler),
      }),
    });
    await pressed();
    expect(names).toEqual(["Loop at 50 BPM"]);
  });
});

/** An input the app refuses isn't shown as chosen: the next layer would record another one than it says. */
describe("Looper: the input shown is the one recorded", () => {
  const page = () => {
    const parts: Record<string, any> = {};
    return (id: string) => (parts[id] ??= standIn({ value: "" }));
  };
  const chooser = [
    cutScript("looper.html", "async function useInput("),
    cutScript("looper.html", "const useMic ="),
  ].join("\n");
  const choose = async (from: string, to: string, refused: boolean) => {
    const scope: Record<string, any> = {
      source: from,
      chosen: 0,
      $: page(),
      lab: {
        looper: {
          state: { input: { source: from, deviceId: "" } },
          setInput: async () => {
            if (refused) throw new Error("Finish recording first.");
          },
        },
      },
    };
    const press =
      to === "midi"
        ? 'useInput("midi", () => ({ source: "midi" }))'
        : "useMic()";
    const said = await runScript(
      `${chooser}\nreturn ${press}.then(() => "", (error) => error.message);`,
      scope,
    );
    return { source: scope.source, said };
  };

  it("goes back when the app keeps the old one, either way round", async () => {
    const said = "Finish recording first.";
    expect(await choose("microphone", "midi", true)).toEqual({
      source: "microphone",
      said,
    });
    expect(await choose("midi", "microphone", true)).toEqual({
      source: "midi",
      said,
    });
    expect(await choose("microphone", "midi", false)).toEqual({
      source: "midi",
      said: "",
    });
  });

  it("can't be changed while a layer is counted in or recorded", () => {
    const code = [
      cutScript("looper.html", "const inputHeld ="),
      cutScript("looper.html", 'for (const id of ["src-mic"'),
    ].join("\n");
    const held = (status: string, over: object = {}) => {
      const $ = page();
      runScript(code, {
        $,
        state: { status },
        recording: status === "recording" || status === "overdubbing",
        overdub: null,
        opening: null,
        busy: false,
        ...over,
      });
      return ["src-mic", "src-midi", "src-file", "device", "channel"].map(
        (id) => $(id).disabled,
      );
    };
    const all = (value: boolean) => Array(5).fill(value);
    expect(held("recording")).toEqual(all(true));
    expect(held("waiting")).toEqual(all(true));
    expect(held("playing", { overdub: {} })).toEqual(all(true));
    expect(held("empty", { opening: {} })).toEqual(all(true));
    expect(held("playing")).toEqual(all(false));
  });
});
