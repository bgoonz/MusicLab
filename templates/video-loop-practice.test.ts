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
    const { $, elements } = page({ link, start: 83, end: 100 });
    const show = vi.fn();
    runScript(
      `${cutScript(FILE, "function offered(")} ${cutScript(FILE, "function showLinked(")} showLinked();`,
      {
        $,
        info,
        show,
        lab: { video: { read: readVideoLinkAsLab } },
      },
    );
    expect(show).toHaveBeenCalledWith(true, true);
    return [elements.start?.value ?? 83, elements.end?.value ?? 100];
  };
  const readVideoLinkAsLab = (link: string) => {
    const read = readVideoLink(link);
    return read.ok ? { ...read, provider: read.source.provider } : read;
  };

  it("starts another video whole, without the last one's passage", () => {
    expect(paste("https://youtu.be/dQw4w9WgXcQ", OLD)).toEqual([0, ""]);
  });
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
    runScript(cutScript(FILE, '$("save").addEventListener('), {
      $: (id: string) =>
        Object.assign($(id), {
          addEventListener: (_: string, fn: () => void) => void (press = fn),
        }),
      lab: { video: { read: () => ({ ok: true }) } },
      options: () => ({ start: 65, end: 72.5, gap: 1 }),
      passages: [],
      clearTimeout: () => {},
      saveNow,
    });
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
