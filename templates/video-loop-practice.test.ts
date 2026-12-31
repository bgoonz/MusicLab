import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { readVideoLink } from "@practice-lab/protocol";
import { chordSymbol } from "../packages/sdk/src/chords/chord-names";
import { cutScript, runScript, standIn } from "./cut-script";

/**
 * Loop a Passage (My recording): where Play starts, from the block between `rate-math:start` and
 * `rate-math:end` (pure, so it runs here as is). The player takes rates from 0.25 to 2 only.
 */
const source = readFileSync(
  new URL("./video-loop-practice.html", import.meta.url),
  "utf8",
);
const block = /\/\* rate-math:start \*\/([\s\S]*?)\/\* rate-math:end \*\//.exec(
  source,
)?.[1];

describe("Loop a Passage: starting speed", () => {
  it("stays in the player's 25%–200%, so the recording still opens", () => {
    expect(block).toBeDefined();
    const startingRate = new Function(`${block}; return startingRate;`)() as (
      start: Record<string, unknown>,
    ) => number;
    expect(startingRate({ speed: 60, from: 0 })).toBe(0.6);
    expect(startingRate({ speed: 60, from: 80 })).toBe(0.8);
    expect(startingRate({})).toBe(0.75);
    // "Speed up from" allows 5–20%, below what the player plays.
    expect(startingRate({ speed: 60, from: 5 })).toBe(0.25);
    expect(startingRate({ speed: 60, from: 20 })).toBe(0.25);
  });
});

/** The keys and the loop nudges: the block between `loop-keys:start` and `loop-keys:end`. */
const keysBlock =
  /\/\* loop-keys:start \*\/([\s\S]*?)\/\* loop-keys:end \*\//.exec(
    source,
  )?.[1];
const { loopKey, moveLoop, nextRate } = new Function(
  `${keysBlock}; return { loopKey, moveLoop, nextRate };`,
)() as {
  loopKey: (event: Record<string, unknown>) => Record<string, unknown> | null;
  moveLoop: (
    range: { start: number; end: number },
    which: "start" | "end",
    at: number,
    duration: number,
    nudge?: boolean,
  ) => { start: number; end: number };
  nextRate: (rate: number, by: number) => number;
};

describe("Loop a Passage: keys", () => {
  const key = (k: string, extra: Record<string, unknown> = {}) =>
    loopKey({ key: k, target: { closest: () => null }, ...extra });

  it("maps the keys to their jobs", () => {
    expect(key("[")).toEqual({ do: "start" });
    expect(key("]")).toEqual({ do: "end" });
    expect(key("ArrowLeft")).toEqual({ do: "seek", by: -2 });
    expect(key("ArrowRight")).toEqual({ do: "seek", by: 2 });
    expect(key(",")).toEqual({ do: "seek", by: -0.1 });
    expect(key(".")).toEqual({ do: "seek", by: 0.1 });
    expect(key("m")).toEqual({ do: "mark" });
    expect(key("3")).toEqual({ do: "phrase", n: 3 });
    expect(key("0")).toBeNull();
    expect(key("-")).toEqual({ do: "speed", by: -1 });
    expect(key("=")).toEqual({ do: "speed", by: 1 });
    expect(key("a")).toBeNull();
  });

  it("reads the characters as other keyboards type them", () => {
    // French: Shift for a digit or a point; without it the 1 key types &, and the 6 key a minus.
    expect(key("1", { shiftKey: true })).toEqual({ do: "phrase", n: 1 });
    expect(key(".", { shiftKey: true })).toEqual({ do: "seek", by: 0.1 });
    expect(key("&", { code: "Digit1" })).toEqual({ do: "phrase", n: 1 });
    expect(key("-", { code: "Digit6" })).toEqual({ do: "speed", by: -1 });
    expect(key("!", { code: "Digit1", shiftKey: true })).toBeNull();
    // German: AltGr, which Windows also reports as Ctrl and Alt.
    const altGr = { ctrlKey: true, altKey: true, getModifierState: () => true };
    expect(key("[", altGr)).toEqual({ do: "start" });
    expect(key("m", altGr)).toBeNull();
  });

  it("leaves keys alone with a modifier, while typing, or once handled", () => {
    for (const modifier of ["shiftKey", "ctrlKey", "altKey", "metaKey"])
      expect(key("[", { [modifier]: true })).toBeNull();
    expect(key("[", { defaultPrevented: true })).toBeNull();
    const inField = {
      closest: (s: string) => (s.includes("input") ? {} : null),
    };
    expect(key("ArrowLeft", { target: inField })).toBeNull();
    // The Speed up each pass box, just ticked, takes no letters.
    const ticked = {
      closest: (s: string) =>
        s.startsWith("input:not([type=checkbox])") ? null : {},
    };
    expect(key("[", { target: ticked })).toEqual({ do: "start" });
  });
});

describe("Loop a Passage: moving the loop's ends", () => {
  it("sets an end where asked, to the hundredth", () => {
    expect(moveLoop({ start: 2, end: 8 }, "start", 3.456, 20)).toEqual({
      start: 3.46,
      end: 8,
    });
    expect(moveLoop({ start: 2, end: 8 }, "end", 9.05, 20)).toEqual({
      start: 2,
      end: 9.05,
    });
  });

  it("stays inside the file", () => {
    expect(moveLoop({ start: 0, end: 8 }, "start", -0.05, 20, true)).toEqual({
      start: 0,
      end: 8,
    });
    expect(moveLoop({ start: 2, end: 20 }, "end", 20.05, 20, true)).toEqual({
      start: 2,
      end: 20,
    });
  });

  it("a key past the other end loops on from there; a nudge stops short", () => {
    expect(moveLoop({ start: 2, end: 8 }, "start", 10, 20)).toEqual({
      start: 10,
      end: 20,
    });
    expect(moveLoop({ start: 6, end: 8 }, "end", 3, 20)).toEqual({
      start: 0,
      end: 3,
    });
    expect(moveLoop({ start: 7.9, end: 8 }, "start", 7.95, 20, true)).toEqual({
      start: 7.9,
      end: 8,
    });
    expect(moveLoop({ start: 6, end: 6.1 }, "end", 6.05, 20, true)).toEqual({
      start: 6,
      end: 6.1,
    });
  });

  it("speed steps 5% on the 5% grid, within 25%–200%", () => {
    expect(nextRate(0.75, 1)).toBe(0.8);
    expect(nextRate(0.75, -1)).toBe(0.7);
    expect(nextRate(0.72, 1)).toBe(0.75);
    expect(nextRate(0.25, -1)).toBe(0.25);
    expect(nextRate(2, 1)).toBe(2);
  });
});

describe("Loop a Passage: best full pass", () => {
  /** The speed of the pass that just ended: the player steps up as it ends, in the same message. */
  const played = (before: number, after: number) =>
    new Function(
      "before",
      "next",
      `${cutScript("video-loop-practice.html", "const played = Math.round(")} return played;`,
    )(
      { rate: before },
      { rate: after, trainer: { from: 0.7, to: 1, step: 0.05 } },
    );

  it("is the speed the pass was played at", () => {
    expect(played(0.7, 0.75)).toBe(70);
    expect(played(0.95, 1)).toBe(95);
  });
  it("reaches the target once a pass is played there", () => {
    expect(played(1, 1)).toBe(100);
  });
  it("is right when the last step is a short one", () => {
    expect(played(0.98, 1)).toBe(98);
  });
});

const FILE = "video-loop-practice.html";
/** The page's elements by id, each just a value and some text. */
function page(values: Record<string, unknown> = {}) {
  const elements: Record<string, any> = {};
  const $ = (id: string) =>
    (elements[id] ??= { value: values[id] ?? "", textContent: "" });
  return { $, elements };
}

describe("Loop a Passage: a link pasted or typed", () => {
  const OLD = { provider: "youtube", source: { id: "M7lc1UVf-VE" } };
  /** Start and End after `link` is pasted with 1:23 to 1:40 set, and what show() was asked. */
  const paste = (link: string, info: unknown) => {
    return at(link, info).passage;
  };
  const at = (link: string, info: unknown, file = FILE) => {
    const { $, elements } = page({ link, start: 83, end: 100 });
    const show = vi.fn();
    const scope = {
      $,
      info,
      show,
      rung: 2,
      repsAtRung: 1,
      lab: { video: { read: readVideoLinkAsLab } },
    };
    runScript(
      `${cutScript(file, "function offered(")} ${cutScript(file, "function showLinked(")} showLinked();`,
      scope,
    );
    expect(show).toHaveBeenCalledWith(true, true);
    return {
      passage: [elements.start?.value ?? 83, elements.end?.value ?? 100],
      ladder: [scope.rung, scope.repsAtRung],
    };
  };
  const readVideoLinkAsLab = (link: string) => {
    const read = readVideoLink(link);
    return read.ok ? { ...read, provider: read.source.provider } : read;
  };

  it("starts another video whole, without the last one's passage", () => {
    expect(paste("https://youtu.be/dQw4w9WgXcQ", OLD)).toEqual([0, ""]);
  });
  it.each([FILE, "../packages/generator/examples/video-loop-practice.html"])(
    "starts another video at the first speed of the ladder, and the same one where it was (%s)",
    (file) => {
      expect(at("https://youtu.be/dQw4w9WgXcQ", OLD, file).ladder).toEqual([
        0, 0,
      ]);
      expect(at("https://youtu.be/M7lc1UVf-VE", OLD, file).ladder).toEqual([
        2, 1,
      ]);
    },
  );
  it("keeps the passage for the same video, however its link is written", () => {
    expect(paste("https://www.youtube.com/watch?v=M7lc1UVf-VE", OLD)).toEqual([
      83, 100,
    ]);
  });
  it("keeps times set before the first video", () => {
    expect(paste("https://youtu.be/dQw4w9WgXcQ", null)).toEqual([83, 100]);
  });
  it("a saved passage opens with its own times", () => {
    const open = cutScript(FILE, "async function openPassage(");
    expect(open).toContain("show(true, true)");
    expect(open).not.toContain("showLinked");
  });
});

describe("Loop a Passage: Undo", () => {
  it("takes back the speed the rep moved up to", async () => {
    const listeners: Record<string, () => void> = {};
    const { $ } = page({ goal: 10 });
    const speeds: number[] = [];
    const scope: Record<string, any> = {
      $: (id: string) =>
        Object.assign($(id), {
          addEventListener: (_: string, fn: () => void) =>
            void (listeners[id] = fn),
        }),
      loaded: true,
      reps: 1,
      rung: 0,
      repsAtRung: 1,
      topSpeed: 0.75,
      canUndo: false,
      beforeRep: null,
      ladder: () => [0.75, 0.85, 1],
      ladderOn: () => true,
      repsPerStep: () => 2,
      currentSpeed: () => [0.75, 0.85, 1][scope.rung],
      applySpeed: async () => void speeds.push(scope.currentSpeed()),
    };
    await runScript(
      `${cutScript(FILE, "async function cleanRep(")} ${cutScript(FILE, '$("undo").addEventListener(')} return cleanRep();`,
      scope,
    );
    expect(scope).toMatchObject({ reps: 2, rung: 1, repsAtRung: 0 });
    listeners.undo!();
    expect(scope).toMatchObject({
      reps: 1,
      rung: 0,
      repsAtRung: 1,
      topSpeed: 0.75,
    });
    expect(speeds).toEqual([0.85, 0.75]);
  });
});

describe("Loop a Passage: Save passage", () => {
  it("saves at once, so switching mode can't drop it", () => {
    let press = () => {};
    const { $ } = page({ link: "https://youtu.be/M7lc1UVf-VE", name: "Solo" });
    const saveNow = vi.fn(async () => {});
    runScript(
      `${cutScript(FILE, "function passagesChanged(")} ${cutScript(FILE, '$("save").addEventListener(')}`,
      {
        $: (id: string) =>
          Object.assign($(id), {
            addEventListener: (_: string, fn: () => void) => void (press = fn),
          }),
        lab: { video: { read: () => ({ ok: true }) } },
        options: () => ({ start: 65, end: 72.5, gap: 1 }),
        passages: [],
        clearTimeout: () => {},
        saveNow,
      },
    );
    press();
    expect(saveNow).toHaveBeenCalledOnce();
  });
});

describe("Loop a Passage: the changes' names", () => {
  /** A change as chordTimeline gives it in E major. */
  const change = { root: 1, quality: "m", bass: null, text: "C#m" };
  const name = (transpose: number, key: unknown) =>
    runScript(
      `${cutScript(FILE, "function chordName(")} return chordName(item);`,
      {
        item: change,
        state: { transpose },
        sheet: { key },
        lab: { theory: { chordSymbol } },
      },
    );

  it("are the chart's: C#m in E, not Dbm", () => {
    expect(name(0, { tonic: 4, mode: "major" })).toBe("C#m");
  });
  it("follow Transpose in the key it moves to", () => {
    expect(name(7, { tonic: 11, mode: "major" })).toBe("G#m");
    expect(name(1, { tonic: 5, mode: "major" })).toBe("Dm");
  });
});

describe("Loop a Passage: times", () => {
  const show = (head: string, seconds: number) =>
    new Function(
      `${cutScript(FILE, head)} return ${head.split(" ")[1]}(${seconds});`,
    )();
  it("roll over to the next minute when they round up", () => {
    for (const head of ["const formatTime = (s)", "const time = (seconds)"]) {
      expect(show(head, 59.96)).toBe("1:00.0");
      expect(show(head, 65.04)).toBe("1:05.0");
      expect(show(head, 0)).toBe("0:00.0");
    }
    expect(show("const fine = (seconds)", 59.996)).toBe("1:00.00");
    expect(show("const fine = (seconds)", 72.35)).toBe("1:12.35");
  });
});

describe("Loop a Passage: Guess the notes", () => {
  it("names the notes as they sound with Transpose", async () => {
    let press = async () => {};
    const highlight = vi.fn();
    const keys = { clear: () => {}, highlight };
    const { $ } = page();
    runScript(cutScript(FILE, '$("guess").addEventListener('), {
      $: (id: string) =>
        id === "keys"
          ? keys
          : Object.assign($(id), {
              addEventListener: (_: string, fn: () => Promise<void>) =>
                void (press = fn),
            }),
      guessing: false,
      state: { loaded: true, transpose: 2 },
      lab: {
        media: {
          transcribe: async () => ({ notes: [{ midi: 60, velocity: 1 }] }),
        },
        theory: {
          chordsIn: (notes: { midi: number }[]) =>
            notes.map(({ midi }) => ({ midi: [midi] })),
          noteName: (midi: number) => String(midi),
        },
        announce: () => {},
      },
    });
    await press();
    expect(highlight).toHaveBeenCalledWith(["62"], "hint");
  });
});

describe("Loop a Passage: a drag the browser cancels", () => {
  it("stops choosing", () => {
    const scope: Record<string, any> = {
      dragFrom: 3,
      selection: { start: 3, end: 5 },
      draw: vi.fn(),
      $: () => ({ addEventListener: (_: string, fn: () => void) => fn() }),
    };
    runScript(
      cutScript(FILE, '$("wave").addEventListener("pointercancel"'),
      scope,
    );
    expect(scope).toMatchObject({ dragFrom: null, selection: null });
    expect(scope.draw).toHaveBeenCalled();
  });
});

describe("Loop a Passage: the player opened again", () => {
  it("starts from the pause, Hear and Transpose it was closed with", () => {
    let changed = (_: Record<string, unknown>) => {};
    const scope: Record<string, any> = {
      state: { rate: 1, focus: "full", gap: 1, transpose: 0 },
      start: { focus: "full", gap: 1, transpose: 0, to: 90 },
      openId: "Take|10",
      files: {},
      lab: { media: { onChange: (fn: typeof changed) => void (changed = fn) } },
    };
    runScript(cutScript(FILE, "lab.media.onChange((next) =>"), scope);
    changed({
      loaded: true,
      name: "Take",
      duration: 10,
      rate: 1,
      focus: "bass",
      gap: 2,
      transpose: -3,
    });
    expect(scope.start).toEqual({
      focus: "bass",
      gap: 2,
      transpose: -3,
      to: 90,
    });
  });
});

describe("Loop a Passage: another recording, or none", () => {
  const button = () => ({ hidden: false, playing: true, disabled: false });
  function page() {
    let changed = (_: Record<string, unknown>) => {};
    const items: Record<string, any> = { play: button(), guessed: button() };
    items.keep = button();
    const scope: Record<string, any> = {
      state: { rate: 1, focus: "full", gap: 0, transpose: 0 },
      start: {},
      files: {},
      openId: "A|10",
      running: true,
      guessText: "C E G",
      $: (id: string) => (items[id] ??= standIn()),
      showPlaying: () => (items.play.playing = scope.running),
      lab: { media: { onChange: (fn: typeof changed) => void (changed = fn) } },
    };
    runScript(cutScript(FILE, "lab.media.onChange((next) =>"), scope);
    return { scope, items, send: (next: object) => changed({ ...next }) };
  }

  it("Online video, which closes the player, waits while it records", () => {
    const { scope, send } = page();
    const video = button();
    scope.document = { querySelector: () => video };
    send({ loaded: false, recording: { seconds: 3 } });
    expect(video.disabled).toBe(true);
    send({ loaded: false, recording: null });
    expect(video.disabled).toBe(false);
  });

  it("closing the player stops, and puts the guess away", () => {
    const { scope, items, send } = page();
    send({ loaded: false, playing: false });
    expect(items.play.playing).toBe(false);
    expect(scope.guessText).toBe("");
    expect(items.guessed.hidden).toBe(true);
    expect(items.keep.hidden).toBe(true);
  });

  it("a guess from the recording before can't be added to this one's notes", () => {
    const { scope, items, send } = page();
    const same = { loaded: true, name: "A", duration: 10, rate: 1 };
    send(same);
    expect(scope.guessText).toBe("C E G");
    send({ ...same, name: "B" });
    expect(scope.guessText).toBe("");
    expect(items.keep.hidden).toBe(true);
  });

  it("a guess that arrives after another recording opened is dropped", async () => {
    let press = async () => {};
    const scope: Record<string, any> = {
      guessing: false,
      openId: "A|10",
      guessText: "",
      lab: {
        media: {
          transcribe: async () => {
            scope.openId = "B|20";
            return { notes: [{ midi: 60, velocity: 1 }] };
          },
        },
      },
      $: () =>
        standIn({
          addEventListener: (_: string, fn: typeof press) => void (press = fn),
        }),
    };
    runScript(
      cutScript(FILE, '$("guess").addEventListener("click", async () =>'),
      scope,
    );
    await press();
    expect(scope.guessText).toBe("");
    expect(scope.guessing).toBe(false);
  });
});

describe("Loop a Passage: what is kept for each recording", () => {
  it("tells two recordings of one name apart, the first opened taking what the name had", () => {
    const scope: Record<string, any> = {
      files: { Take: { notes: "old", looped: 3 } },
      current: "Take",
      openId: "Take|10",
      state: {},
    };
    const entry = runScript(
      `${cutScript(FILE, "const entry = () =>")} ${cutScript(FILE, "function takeOldEntry(")}
       return () => { takeOldEntry(); return entry(); };`,
      scope,
    );
    expect(entry()).toEqual({ notes: "old", looped: 3 });
    scope.openId = "Take|25";
    expect(entry()).toEqual({ notes: "", looped: 0 });
    scope.openId = "Take|10";
    expect(entry().notes).toBe("old");
    expect(Object.keys(scope.files)).toEqual(["Take|10", "Take|25"]);
    // Read a second longer by another browser, it is the same one; just recorded, it is a new one.
    scope.openId = "Take|11";
    expect(entry().notes).toBe("old");
    scope.openId = "Take|9";
    scope.state = { recorded: true };
    expect(entry().notes).toBe("");
  });
});

describe("Loop a Passage: what the results count", () => {
  const LINK = "function videoMode(";
  it("online: a rep pressed before the loop comes round is a pass too", () => {
    const report = (reps: number, passes: number) => {
      let sent: any;
      runScript(
        `${cutScript(FILE, "function passesHeard(")} ${cutScript(FILE, "function report(", LINK)} report();`,
        {
          ...{ reps, passes, passesAtReset: 0, earlier: 0 },
          $: () => ({ value: "20" }),
          ladderOn: () => false,
          lab: { result: (result: object) => (sent = result) },
        },
      );
      return [sent.summary, sent.attempts, sent.correct];
    };
    expect(report(10, 9)).toEqual(["10 clean of 10 passes", 10, 10]);
    expect(report(1, 1)).toEqual(["1 clean of 1 pass", 1, 1]);
    expect(report(0, 3)).toEqual(["0 clean of 3 passes", 3, 0]);
  });

  it("online: opening another video keeps the passes already played", () => {
    let changed = (_: object) => {};
    const press: Record<string, () => void> = {};
    let sent: any;
    const scope: Record<string, any> = {
      ...{ reps: 5, passes: 0, passesAtReset: 0, earlier: 0, loaded: true },
      ...{ info: null, reported: false },
      $: () =>
        standIn({
          value: "20",
          addEventListener: (_: string, then: () => void) =>
            (press.reset = then),
        }),
      ladderOn: () => false,
      lab: {
        result: (result: object) => (sent = result),
        video: { onChange: (then: typeof changed) => (changed = then) },
      },
    };
    runScript(
      `${cutScript(FILE, "function passesHeard(")} ${cutScript(FILE, "function report(", LINK)}
       ${cutScript(FILE, "lab.video.onChange(")} ${cutScript(FILE, '$("reset").addEventListener(')}`,
      scope,
    );
    const at = (passes: number) => changed({ loaded: true, passes });
    at(12);
    at(0);
    expect(sent.summary).toBe("5 clean of 12 passes");
    at(3);
    expect(sent.summary).toBe("5 clean of 15 passes");
    press.reset!();
    at(4);
    expect(sent.summary).toBe("0 clean of 1 pass");
    at(0); // a third video, after Reset
    at(2);
    expect(sent.summary).toBe("0 clean of 3 passes");
  });

  it("a recording: this session's passes, and nothing before the first", () => {
    let changed = (_: Record<string, unknown>) => {};
    const results: { summary: string; attempts: number }[] = [];
    const scope: Record<string, any> = {
      state: { rate: 1, markers: [] },
      session: { passes: 0, best: 0 },
      start: {},
      openId: "",
      passesSeen: 0,
      best: 0,
      chart: [],
      files: { "Solo|10": { notes: "", looped: 40, best: 95 } },
      entry: () => scope.files["Solo|10"],
      $: () => standIn(),
      lab: {
        media: { onChange: (then: typeof changed) => void (changed = then) },
        result: (result: (typeof results)[number]) => results.push(result),
      },
    };
    runScript(
      `${cutScript(FILE, "function report(", "function recordingMode(")} ${cutScript(FILE, "lab.media.onChange((next) =>")}`,
      scope,
    );
    const now = { loaded: true, name: "Solo", duration: 10, rate: 0.8 };
    const send = (passes: number, more = {}) =>
      changed({ ...now, markers: [], passes, ...more });
    send(0);
    expect(results).toEqual([]);
    send(1, { trainer: { to: 1 } });
    expect(results.at(-1)!.summary).toBe("1 pass, up to 80%, 0 phrases marked");
    send(2);
    expect(results.at(-1)!.attempts).toBe(2);
    expect(scope.files["Solo|10"].looped).toBe(42);
  });
});

describe("Loop a Passage: saved passages", () => {
  /** The list as rows of [text, buttons], with the script's own functions. */
  function list(names: string[]) {
    const element = (): any => ({
      children: [],
      append(...items: unknown[]) {
        this.children.push(...items);
      },
      setAttribute() {},
      focus() {},
      addEventListener(_: string, press: () => void) {
        this.press = press;
      },
    });
    const box = {
      rows: [] as any[],
      replaceChildren: (...rows: any[]) => (box.rows = rows),
    };
    const items: Record<string, any> = { saved: box, message: {} };
    const saveNow = vi.fn(async () => {});
    const scope: Record<string, any> = {
      passages: names.map((name) => ({ name, link: "x", start: 1, end: 0 })),
      dropped: null,
      saveNow,
      clearTimeout: () => {},
      document: { createElement: element },
      formatTime: String,
      options: () => ({ start: 1, gap: 1 }),
      $: (id: string) => (items[id] ??= standIn({ value: "New" })),
      lab: { video: { read: () => ({ ok: true }) }, announce: () => {} },
    };
    let save = () => {};
    items["save"] = {
      addEventListener: (_: string, press: () => void) => (save = press),
    };
    runScript(
      `${["function renderSaved(", "function deletePassage(", "function undoDelete(", "function passagesChanged(", '$("save").addEventListener('].map((head) => cutScript(FILE, head)).join("\n")} renderSaved();`,
      scope,
    );
    const buttons = (row: any): any[] =>
      row.children.flatMap((child: any) =>
        child.press ? [child] : child.children.filter((one: any) => one.press),
      );
    return {
      scope,
      items,
      save: () => save(),
      saveNow,
      names: () => scope.passages.map((p: { name: string }) => p.name),
      press: (row: number, text: string) =>
        buttons(box.rows[row])
          .find((button) => button.textContent === text)
          .press(),
      rows: () => box.rows.length,
    };
  }

  it("one deleted leaves its row with Undo, which puts it back in its place", () => {
    const saved = list(["a", "b", "c"]);
    saved.press(1, "✕");
    expect(saved.names()).toEqual(["a", "c"]);
    expect(saved.rows()).toBe(3); // nothing jumps
    expect(saved.saveNow).toHaveBeenCalledTimes(1);
    saved.press(1, "Undo");
    expect(saved.names()).toEqual(["a", "b", "c"]);
    expect(saved.saveNow).toHaveBeenCalledTimes(2);
    // Two in a row: Undo is for the last.
    saved.press(0, "✕");
    saved.press(1, "✕");
    saved.press(0, "Undo");
    expect(saved.names()).toEqual(["b", "c"]);
  });

  it("the 31st is refused, and none is dropped", () => {
    const names = Array.from({ length: 30 }, (_, i) => `p${i}`);
    const saved = list(names);
    saved.save();
    expect(saved.names()).toEqual(names);
    expect(saved.items.message.textContent).toMatch(/^There's room for 30/);
    saved.press(29, "✕");
    saved.save();
    expect(saved.names()).toEqual(["New", ...names.slice(0, 29)]);
    expect(saved.rows()).toBe(30);
  });
});

it("Loop a Passage: a guess that doesn't fit in the notes isn't added, and says so", () => {
  let press = () => {};
  const items: Record<string, any> = {
    notes: { value: "x".repeat(3995) },
    keep: { addEventListener: (_: string, then: () => void) => (press = then) },
  };
  const entry = { notes: "" };
  const scope = {
    guessText: "C E",
    state: { markers: [] },
    entry: () => entry,
    $: (id: string) => (items[id] ??= {}),
  };
  runScript(cutScript(FILE, '$("keep").addEventListener("click"'), scope);
  press();
  expect(entry.notes).toHaveLength(3999);
  press();
  expect(entry.notes).toHaveLength(3999);
  expect(items.notes.value).toHaveLength(3999);
  expect(items["guess-detail"].textContent).toMatch(/^Your notes are full/);
});

describe("Loop a Passage: the online video's state", () => {
  const LINK = "function videoMode(";
  /** The tool with a video playing from 0 to the end; `send` is the player speaking. */
  function open(more: Record<string, unknown> = {}) {
    let changed = (_: object) => {};
    const items: Record<string, any> = {
      start: { value: 0 },
      end: { value: "" },
      gap: { value: 1 },
      message: {},
    };
    const scope: Record<string, any> = {
      ...{ loaded: true, passes: 0, passesAtReset: 0, lastRange: "0|null|1" },
      info: { name: "YouTube", loading: true, capabilities: { loop: true } },
      $: (id: string) => (items[id] ??= standIn()),
      round: (seconds: number) => seconds,
      saveSoon: vi.fn(),
      document: { hasFocus: () => false, activeElement: null },
      lab: { video: { onChange: (then: typeof changed) => (changed = then) } },
      ...more,
    };
    runScript(cutScript(FILE, "lab.video.onChange((state) =>", LINK), scope);
    const state = { loaded: true, passes: 0, start: 0, end: null, gap: 1 };
    return {
      scope,
      items,
      send: (next: object) => changed({ ...state, ...next }),
    };
  }

  it("says the video is closed, and the same link opens it again", () => {
    const { scope, items, send } = open();
    send({ loaded: false });
    expect(scope.loaded).toBe(false);
    expect(scope.info).toMatchObject({ name: "YouTube", loading: false });
    expect(items.message.textContent).toMatch(/^The video is closed\./);
  });

  it("takes a passage set in the player, though a field was typed in before", () => {
    const { scope, items, send } = open();
    scope.document.activeElement = items.start;
    send({ start: 4, end: 9 });
    expect([items.start.value, items.end.value]).toEqual([4, "9"]);
    expect(scope.saveSoon).toHaveBeenCalledOnce();
  });

  it("leaves the fields alone while typing, and takes the passage afterwards", () => {
    const { scope, items, send } = open();
    scope.document = { hasFocus: () => true, activeElement: items.end };
    send({ end: 9 });
    expect(items.end.value).toBe("");
    scope.document.hasFocus = () => false;
    send({ end: 9 });
    expect(items.end.value).toBe("9");
  });

  it("keeps the pause within the 0 to 10 seconds the player takes", () => {
    const gap = (value: string) =>
      runScript(
        `${cutScript(FILE, "const pause = () =>")} ${cutScript(FILE, "function options(read) {")} return options(null).gap;`,
        {
          $: (id: string) => ({ value: id === "gap" ? value : "" }),
          seconds: () => undefined,
          canSpeed: () => false,
        },
      );
    expect(["12", "-3", "", "2.5"].map(gap)).toEqual([10, 0, 0, 2.5]);
  });
});

describe("Loop a Passage: a change made just before My recording is chosen", () => {
  it("is saved first", () => {
    const save = vi.fn();
    const old: Record<string, any> = {
      ...{ alive: true, offs: [], intervals: [], timeouts: [] },
      ...{ observers: [], parts: [], leave: () => save(old.alive) },
    };
    runScript(`${cutScript(FILE, "function start(name) {")} start("rec");`, {
      active: old,
      realLab: standIn(),
      quiet: () => {},
      window: standIn({ MutationObserver: class {} }),
      MODES: { rec: () => {} },
      PANEL_SWITCH: [],
      BAR_IN: {},
      switchButtons: [],
    });
    expect(save).toHaveBeenCalledWith(true);
    expect(old.alive).toBe(false);
  });

  it("Online video saves only what is waiting", () => {
    const scope: Record<string, any> = {
      ...{ __mode: {}, saveTimer: 0, saveNow: vi.fn() },
    };
    runScript(cutScript(FILE, "__mode.leave ="), scope);
    scope.__mode.leave();
    expect(scope.saveNow).not.toHaveBeenCalled();
    scope.saveTimer = 5;
    scope.__mode.leave();
    expect(scope.saveNow).toHaveBeenCalledOnce();
  });
});

describe("Loop a Passage: clean reps taken back or started over", () => {
  /** Undo, Reset count and the result, on a ladder from 0.5× to 1×. */
  function reps(state: Record<string, unknown>) {
    const press: Record<string, () => void> = {};
    const results: Record<string, any>[] = [];
    const scope: Record<string, any> = {
      ...{ reps: 0, passes: 0, passesAtReset: 0, rung: 0, repsAtRung: 0 },
      earlier: 0,
      ...{ topSpeed: 0, canUndo: true, beforeRep: null, reported: false },
      ladderOn: () => true,
      currentSpeed: () => [0.5, 0.75, 1][scope.rung],
      applySpeed: async () => {},
      $: (id: string) =>
        standIn({
          value: "10",
          addEventListener: (_: string, then: () => void) => (press[id] = then),
        }),
      lab: { result: (result: object) => results.push(result) },
      ...state,
    };
    const report = runScript(
      `${cutScript(FILE, "function passesHeard(")} ${cutScript(FILE, "function report(", "function videoMode(")} ${['$("undo")', '$("reset")'].map((id) => cutScript(FILE, `${id}.addEventListener("click"`)).join("\n")} return report;`,
      scope,
    );
    return { scope, press, results, report };
  }

  it("Undo takes the rep out of the result too", () => {
    const { press, results, report } = reps({ reps: 1 });
    report();
    expect(results.at(-1)).toMatchObject({ attempts: 1, correct: 1 });
    press.undo!();
    expect(results.at(-1)).toMatchObject({ attempts: 0, correct: 0 });
  });
  it("nothing played is still nothing to report", () => {
    const { results, report } = reps({});
    report();
    expect(results).toEqual([]);
  });
  it("Reset count starts the top speed over", () => {
    const { scope, press, results, report } = reps({
      ...{ reps: 9, rung: 2, topSpeed: 1 },
    });
    press.reset!();
    scope.reps = 3;
    report();
    expect(results.at(-1)!.summary).toBe("3 clean of 3 passes, up to 0.5×");
  });
});

it("Loop a Passage: a new target while speeding up goes on from the speed it is at", () => {
  const change: Record<string, () => void> = {};
  const setTrainer = vi.fn(async () => {});
  const values: Record<string, string> = { to: "110", step: "5" };
  const scope: Record<string, any> = {
    ...{ state: { rate: 1, trainer: { from: 0.75 } }, startRate: 0.75 },
    save: () => {},
    $: (id: string) => ({
      value: values[id],
      addEventListener: (_: string, then: () => void) => (change[id] = then),
    }),
    lab: { media: { setTrainer } },
  };
  runScript(
    `${cutScript(FILE, "function trainer() {")} ${cutScript(FILE, 'for (const id of ["to", "step"])')}`,
    scope,
  );
  change.to!();
  expect(setTrainer).toHaveBeenLastCalledWith({ from: 1, to: 1.1, step: 0.05 });
  values.to = "90"; // below where it is
  change.to!();
  expect(setTrainer).toHaveBeenLastCalledWith({
    ...{ from: 0.9, to: 0.9, step: 0.05 },
  });
});

it("Loop a Passage: an earlier day's best speed isn't this session's result", () => {
  const measured = (best: number) => {
    let sent: any;
    runScript(
      `${cutScript(FILE, "function report(", "function recordingMode(")} report();`,
      {
        ...{ session: { passes: 2, best }, best: 100, files: {}, chart: [] },
        state: { markers: [] },
        lab: { result: (result: object) => (sent = result) },
      },
    );
    return sent.measurements["best speed %"];
  };
  expect(measured(0)).toBeUndefined();
  expect(measured(80)).toBe(80);
});

it("Loop a Passage: says how much of a long chart Chord Play-Along gets", () => {
  const button = (bars: string[][]) => {
    const item = { textContent: "" };
    const sent = runScript(
      `${cutScript(FILE, "function forPlayAlong() {")} ${cutScript(FILE, "function namePlayAlong() {")} namePlayAlong(); return forPlayAlong();`,
      { chartBars: () => bars, $: () => item },
    );
    return [item.textContent, sent.progression.length];
  };
  const bars = Array.from({ length: 60 }, () => ["Am7"]);
  // "Am7" and " | " are 6 characters a bar.
  expect(button(bars)).toEqual([
    "Open the first 33 bars in Chord Play-Along",
    195,
  ]);
  expect(button(bars.slice(0, 8))[0]).toBe("Open in Chord Play-Along");
  expect(button([["N.C."], []])).toEqual(["Open in Chord Play-Along", 0]);
});

describe.each([
  ["Loop a Passage", FILE],
  [
    "the builder's example",
    "../packages/generator/examples/transcribe-helper.html",
  ],
])("%s: the chord chart and the kept recordings", (_, file) => {
  /** The player goes from an open recording to `next`; what is left of the chart then. */
  function change(next: Record<string, unknown>) {
    const before = { loaded: true, name: "A", duration: 60, start: 0, end: 60 };
    const cancelled = vi.fn(async () => {});
    const scope: Record<string, any> = {
      chart: [{ time: 1, end: 3 }],
      analysis: { beats: [] },
      picks: { "2.0": true },
      finding: 7,
      before,
      next: { ...before, ...next },
      lab: { media: { canAnalyze: true, cancelAnalysis: cancelled } },
    };
    runScript(
      `${cutScript(file, "function chordsChanged(")} chordsChanged(before, next);`,
      scope,
    );
    return { ...scope, cancelled } as Record<string, any>;
  }
  it("keeps the chart, its picks and a search still running when only the passage moves", () => {
    for (const next of [{ start: 10, end: 20 }, { end: 59.95 }]) {
      const left = change(next);
      expect(left.chart).toHaveLength(1);
      expect(left.picks).toEqual({ "2.0": true });
      expect(left.finding).toBe(7);
      expect(left.cancelled).not.toHaveBeenCalled();
    }
  });
  it("jumps to what is in the passage only, and says how to reach the rest", () => {
    const seek = vi.fn(async () => {});
    const line = standIn({
      textContent: "Tap to jump there.",
      offsetHeight: 40,
    });
    const scope = {
      state: { start: 10, end: 20 },
      $: () => line,
      lab: { media: { seek } },
    };
    const jump = runScript(
      `${cutScript(file, "const inPassage =")} ${cutScript(file, "const AWAY =")}
       let chartHint = ""; ${cutScript(file, "function jumpTo(")} return jumpTo;`,
      scope,
    );
    for (const [from, to] of [
      [4, 8],
      [20, 22],
      [24, 26],
    ])
      jump(from, to);
    expect(seek).not.toHaveBeenCalled();
    expect(line.textContent).toContain("outside the passage");
    jump(12, 14);
    expect(seek).toHaveBeenLastCalledWith(12);
    expect(line.textContent).toBe("Tap to jump there.");
    // It began before the passage does: from where the passage starts.
    jump(9, 11);
    expect(seek).toHaveBeenLastCalledWith(10);
  });
  it("clears it for another recording, or none", () => {
    for (const next of [{ name: "B" }, { duration: 61 }, { loaded: false }]) {
      const left = change(next);
      expect(left.chart).toEqual([]);
      expect(left.finding).toBe(0);
    }
  });
  it("never drops the open recording, however old, when it keeps 25", () => {
    const files: Record<string, unknown> = {};
    for (let i = 0; i < 26; i++) files[`song ${i}`] = { looped: i };
    runScript(`${cutScript(file, "function save(")} save();`, {
      files,
      current: "song 0",
      openId: "song 0",
      startRate: 1,
      lab: { settings: { preset: false }, save: () => {} },
    });
    expect(Object.keys(files)).toHaveLength(25);
    expect(files["song 0"]).toEqual({ looped: 0 });
    expect(files["song 1"]).toBeUndefined();
  });
});

it("Loop a Passage: no bar of the chart is lit once the loop has moved past it", () => {
  const lit = (time: number) => {
    const scope: Record<string, any> = {
      sheet: { bars: [{ time: 0 }, { time: 2 }] },
      chart: [{ time: 0, end: 4 }],
      state: { time },
      playingBar: 0,
      playingChord: 0,
    };
    runScript(
      `${cutScript(FILE, "function followChords(")} followChords();`,
      scope,
    );
    return scope.playingBar;
  };
  expect([lit(1), lit(3.9), lit(12)]).toEqual([0, 1, -1]);
});
