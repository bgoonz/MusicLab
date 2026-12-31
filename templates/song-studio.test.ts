import { describe, expect, it, vi } from "vitest";
import { transposeChord } from "../packages/sdk/src/music/patterns";
import { cutScript, runScript, standIn } from "./cut-script";

const FILE = "song-studio.html";
const cut = (head: string) => cutScript(FILE, head);

describe("Song Studio: the lead sheet's chords", () => {
  /** B♭ then E♭, a bar of 4/4 each at 120, read as G and C under a capo at the 3rd fret. */
  function sheet() {
    let now = 0;
    const heard: { name: string; at: number }[] = [];
    const scope: Record<string, any> = {
      state: { rate: 1 },
      score: { tempo: 120, bars: 2, meter: { beats: 4, beatType: 4 } },
      shown: {
        chords: [
          { start: 0, text: "G", heard: "Bb" },
          { start: 48, text: "C/E", heard: "Eb/G" },
        ],
      },
      perBar: () => 48,
      loopFrom: -1,
      loopTo: -1,
      chart: null,
      drawSource: () => {},
      stopScore: () => {},
      quiet: () => {},
      setInterval: (run: () => void) => (scope.feed = run),
      clearInterval: () => {},
      lab: {
        clock: { now: () => now },
        sound: {
          load: async () => {},
          cancelScheduled: vi.fn(),
          chord: (name: string, _: number, at: number) =>
            heard.push({ name, at }),
        },
      },
    };
    const { playChart, replayChart, reloop } = runScript(
      `${cut("function writtenSeconds(")} ${cut("const pageLoop =")} ${cut("function reloop(")}
       ${cut("async function playChart(")} ${cut("function replayChart(")}
       return { playChart, replayChart, reloop };`,
      scope,
    );
    return {
      reloop,
      scope,
      heard,
      playChart,
      replayChart,
      at: (t: number) => (now = t),
    };
  }

  it("sound at the recording's pitch under a capo, not as the shapes on the page", async () => {
    const { playChart, heard, scope, at, replayChart } = sheet();
    await playChart();
    expect(heard.map((h) => h.name)).toEqual(["Bb"]);
    // The second bar.
    at(2.2);
    replayChart();
    await Promise.resolve();
    await Promise.resolve();
    expect(scope.lab.sound.cancelScheduled).toHaveBeenCalled();
    expect(heard.at(-1)!.name).toBe("Eb");
  });

  it("go on from the same place in the new key, at the new speed", async () => {
    const { playChart, heard, scope, at, replayChart } = sheet();
    await playChart();
    at(1.15); // a second in: half way through the first bar
    scope.state = { rate: 0.5 };
    scope.shown = {
      chords: [
        { start: 0, text: "A", heard: "C" },
        { start: 48, text: "D", heard: "F" },
      ],
    };
    replayChart();
    await Promise.resolve();
    await Promise.resolve();
    // C again at once; the F that follows is two seconds later at half speed, not yet handed over.
    expect(heard.slice(1).map((h) => h.name)).toEqual(["C"]);
    expect(heard[1]!.at).toBeCloseTo(1.3, 5);
    expect(scope.chart.place()).toBe(24);
    at(1.3 + 2 + 0.01);
    expect(scope.chart.place()).toBe(49);
  });

  it("go round the bars Loop is set to, in time", async () => {
    const { playChart, heard, scope, at } = sheet();
    Object.assign(scope, { loopFrom: 1, loopTo: 2 });
    await playChart();
    for (let t = 0; t <= 6; t += 0.25) {
      at(t);
      scope.feed();
    }
    // Only the second bar's chord, every two seconds.
    expect(heard.map((h) => h.name)).toEqual(["Eb", "Eb", "Eb", "Eb"]);
    expect(heard.map((h) => h.at)).toEqual(
      [0.15, 2.15, 4.15, 6.15].map((t) => expect.closeTo(t, 5)),
    );
    // Heard at 6 s: near the end of the third time round, though the fourth is handed over.
    expect(scope.chart.place()).toBe(93);
  });

  it("take a loop set or dropped while they play", async () => {
    const { playChart, heard, scope, at, reloop } = sheet();
    const settle = async () => {
      for (let i = 0; i < 4; i++) await Promise.resolve();
    };
    await playChart();
    at(1.15);
    Object.assign(scope, { loopFrom: 1, loopTo: 2 });
    reloop();
    await settle();
    expect(heard.at(-1)).toEqual({ name: "Eb", at: expect.closeTo(1.3, 5) });
    Object.assign(scope, { loopFrom: 0, loopTo: 1 });
    reloop();
    await settle();
    expect(heard.at(-1)!.name).toBe("Bb");
    at(2.45); // half way through the bar: on from there to the end
    scope.loopFrom = scope.loopTo = -1;
    reloop();
    await settle();
    expect(scope.chart.place()).toBe(28);
    at(5);
    scope.feed();
    expect(heard.at(-1)!.name).toBe("Eb");
    scope.stopScore = vi.fn();
    at(7);
    scope.feed();
    expect(scope.stopScore).toHaveBeenCalled();
  });

  it("nothing starts when nothing was playing", () => {
    const { replayChart, heard, scope } = sheet();
    replayChart();
    expect(heard).toEqual([]);
    expect(scope.chart).toBeNull();
  });
});

describe("Song Studio: the full score, played as written", () => {
  function score(over: Record<string, unknown> = {}) {
    const play = vi.fn(async () => {});
    const scope: Record<string, any> = {
      state: { playing: false, rate: 0.5 },
      score: { bars: 8, pickup: 0 },
      view: "score",
      chart: null,
      scoreBar: 1,
      nowBar: 3,
      loopFrom: -1,
      loopTo: -1,
      pageFrom: 1,
      $: () => ({ play, playing: true }),
      ...over,
    };
    const tool = runScript(
      `${["const pageLoop =", "const measureOf =", "const barHeard =", "function playScore(", "function reloop(", "async function playWritten("].map(cut).join("\n")}
       return { playWritten, reloop, barHeard };`,
      scope,
    );
    return { ...tool, play };
  }
  it("plays at the Speed chosen", async () => {
    const { playWritten, play } = score();
    await playWritten();
    expect(play).toHaveBeenCalledWith({ rate: 0.5 });
  });
  it("starts from the bar pressed on the page", async () => {
    const { playWritten, play } = score({ pageFrom: 4 });
    await playWritten();
    expect(play).toHaveBeenCalledWith({ rate: 0.5, from: 4 });
  });
  it("plays the bars Loop is set to, counting a pickup's bar", async () => {
    const loop = { loopFrom: 2, loopTo: 6 };
    const plain = score(loop);
    await plain.playWritten();
    expect(plain.play).toHaveBeenCalledWith({
      rate: 0.5,
      from: 3,
      to: 6,
      loop: true,
    });
    const pickup = score({ ...loop, score: { bars: 8, pickup: 12 } });
    await pickup.playWritten();
    expect(pickup.play).toHaveBeenCalledWith({
      rate: 0.5,
      from: 4,
      to: 7,
      loop: true,
    });
  });
  it("without the loop, goes on from the bar it is at", () => {
    const { reloop, play, barHeard } = score({ scoreBar: 5 });
    expect(barHeard()).toBe(4);
    reloop();
    expect(play).toHaveBeenCalledWith({ rate: 0.5, from: 5, countIn: 0 });
  });
  it("just past its end, a loop takes the last bar", () => {
    expect(score({ scoreBar: 9 }).barHeard()).toBe(7);
  });
});

describe("Song Studio: the full score written again while it plays", () => {
  /** A sheet that stops, and shows every staff again, on each load, as the SDK's does. */
  function page() {
    const plays: unknown[] = [];
    const waiting: (() => void)[] = [];
    const sheet = {
      playing: true,
      isolated: { part: 1 } as unknown,
      load: vi.fn(async () => {
        sheet.playing = false;
        sheet.isolated = null;
        await new Promise<void>((done) => waiting.push(done));
      }),
      isolate: vi.fn((to: unknown) => (sheet.isolated = to)),
      play: vi.fn(async (how: unknown) => {
        sheet.playing = true;
        plays.push(how);
      }),
      stop: () => (sheet.playing = false),
    };
    const other = standIn();
    const scope: Record<string, any> = {
      $: (id: string) => (id === "sheet" ? sheet : other),
      version: 1,
      drawn: { score: 0 },
      current: "A|60",
      shown: {
        parts: [
          { name: "Melody", notes: [{}] },
          { name: "Bass", notes: [] },
        ],
      },
      pageFrom: 3,
      showPageFrom: vi.fn(),
      score: { bars: 8, pickup: 0 },
      state: { rate: 1 },
      scoreBar: 5,
      loopFrom: -1,
      loopTo: -1,
      chart: null,
      quiet: () => {},
      hearIsolated: vi.fn(),
      clearInterval: () => {},
    };
    const tool = runScript(
      `${["let loading =", "let staves =", "let carried =", "function carryScore(", "function carryOn(", "async function loadScore(", "function staffWords(", "const pageLoop =", "const measureOf =", "function playScore(", "const playingWritten =", "function stopScore("].map(cut).join("\n")}
       staves = "A|60|Melody|Bass";
       return { loadScore, playingWritten, stopScore };`,
      scope,
    );
    const settle = async () => {
      for (let i = 0; i < 5; i++) {
        await new Promise((next) => setTimeout(next, 0));
        waiting.splice(0).forEach((done) => done());
      }
    };
    return { ...tool, sheet, scope, plays, settle };
  }
  it("plays on from the same bar, with the same staff alone", async () => {
    const { loadScore, playingWritten, sheet, scope, plays, settle } = page();
    void loadScore();
    await new Promise((next) => setTimeout(next, 0));
    // Still Stop on the button while the new page is drawn.
    expect(playingWritten()).toBe(true);
    await settle();
    expect(plays).toEqual([{ rate: 1, from: 5, countIn: 0 }]);
    expect(sheet.isolated).toEqual({ part: 1 });
    expect(scope.pageFrom).toBe(3);
    // Every staff by name, and the one nothing was heard for said.
    expect(scope.$("staves").textContent).toBe(
      "Staves, top to bottom: Melody, Bass. Nothing was heard for: Bass. Press a clef to see and hear its staff alone, or a bar to go there.",
    );
  });
  it("plays on after two changes in a row, too", async () => {
    const { loadScore, scope, plays, settle } = page();
    void loadScore();
    await new Promise((next) => setTimeout(next, 0));
    scope.version = 2;
    void loadScore();
    await settle();
    expect(plays).toHaveLength(1);
  });
  it("stays stopped when Stop is pressed meanwhile, and shows every staff of another song", async () => {
    const { loadScore, stopScore, sheet, scope, plays, settle } = page();
    scope.current = "B|90";
    void loadScore();
    await new Promise((next) => setTimeout(next, 0));
    stopScore();
    await settle();
    expect(plays).toEqual([]);
    expect(sheet.isolate).not.toHaveBeenCalled();
    expect(scope.hearIsolated).toHaveBeenCalledWith(null);
    expect(scope.pageFrom).toBe(1);
  });
});

describe("Song Studio: every instrument chosen has a staff (Bryan, 31 December 2026)", () => {
  const staves = (parts: unknown[], band: string[]) =>
    runScript(
      `${cut("function namedLines(")} ${cut("function stavesOf(")} return namedLines({ parts }, band).instruments;`,
      { parts, band, LEADS: ["voice"], BASSES: ["electric_bass"] },
    ).map((i: { id: string; with?: string[]; notes: unknown[] }) => [
      [i.id, ...(i.with ?? [])].join("+"),
      i.notes.length,
    ]);
  const notes = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ time: i, midi: 60 }));
  it("with few notes, or none", () => {
    expect(
      staves(
        [
          { instrument: "voice", notes: notes(20) },
          { instrument: "organ", notes: notes(3) },
        ],
        ["voice", "organ", "trumpet", "electric_bass", "drums"],
      ),
    ).toEqual([
      ["voice", 20],
      ["organ", 3],
      ["trumpet", 0],
      ["electric_bass", 0],
      ["drums", 0],
    ]);
  });
  it("but those a model couldn't tell apart share one", () => {
    expect(
      staves(
        [
          {
            instrument: "string_ensemble",
            with: ["trumpet"],
            notes: notes(20),
          },
        ],
        ["string_ensemble", "trumpet", "drums"],
      ),
    ).toEqual([
      ["string_ensemble+trumpet", 20],
      ["drums", 0],
    ]);
  });
});

describe("Song Studio: a bar pressed on the score", () => {
  function press(
    bar: number,
    over: Record<string, unknown> = {},
    inside = true,
  ) {
    let pressed: (event: unknown) => void = () => {};
    const sheet = {
      playing: false,
      addEventListener: (_: string, listener: typeof pressed) =>
        (pressed = listener),
      seek: vi.fn(() => inside),
      ...(over.sheet as object),
    };
    const scope = {
      score: { bars: 8, pickup: 0 },
      pageFrom: 1,
      showPageFrom: vi.fn(),
      toBar: vi.fn(),
      playScore: vi.fn(async () => {}),
      stopScore: vi.fn(),
      drawSource: vi.fn(),
      $: (id: string) =>
        id === "sheet" ? sheet : { value: over.loop ?? "off" },
      ...over,
      ...(over.score ? { score: over.score } : {}),
    };
    runScript(
      `${cut("const measureOf =")} ${cut('$("sheet").addEventListener("bar"')}`,
      scope,
    );
    pressed({ detail: { bar, to: bar } });
    return { ...scope, seek: sheet.seek };
  }
  it("while it is still: Play starts there, and the recording goes there too", () => {
    const got = press(5);
    expect(got.toBar).toHaveBeenCalledWith(4);
    expect(got.playScore).not.toHaveBeenCalled();
    expect(got.showPageFrom).toHaveBeenCalled();
    // A pickup's bar is the page's first.
    expect(
      press(5, { score: { bars: 8, pickup: 12 } }).toBar,
    ).toHaveBeenCalledWith(3);
  });
  it("while the page plays: on from there at once, or started again outside what plays", () => {
    const playing = { sheet: { playing: true } };
    const got = press(5, playing);
    expect(got.seek).toHaveBeenCalledWith(5);
    expect(got.playScore).not.toHaveBeenCalled();
    expect(press(2, playing, false).playScore).toHaveBeenCalledWith(2, 0);
  });
  it("with Loop on, the loop moves there and takes the playing with it", () => {
    const got = press(5, { sheet: { playing: true }, loop: "4" });
    expect(got.seek).not.toHaveBeenCalled();
    expect(got.toBar).toHaveBeenCalledWith(4);
  });
});

describe("Song Studio: the full score as a PDF", () => {
  function print(alone: unknown, fails = false) {
    const drawn: string[] = [];
    const isolate = vi.fn((target: unknown) => {
      sheet.isolated = target;
      drawn.push(`staves:${target ? "one" : "all"}`);
    });
    const sheet: any = {
      isolated: alone,
      isolate,
      layout: "scroll",
      querySelectorAll: () => {
        if (fails) throw new Error("no");
        drawn.push("printed");
        return [];
      },
    };
    const scope: Record<string, any> = {
      $: (id: string) => (id === "sheet" ? sheet : { value: "a4" }),
      lab: { pdf: () => standIn({ bytes: () => "pdf" }) },
      title: () => "Song",
      printing: false,
    };
    const run = () =>
      runScript(`${cut("function scorePdf(")} return scorePdf();`, scope);
    if (fails) expect(run).toThrow();
    else expect(run()).toBe("pdf");
    return { drawn, sheet, scope };
  }

  it("has every staff when one is shown alone, which is alone again after", () => {
    const one = { part: 1 };
    const { drawn, sheet, scope } = print(one);
    expect(drawn).toEqual(["staves:all", "printed", "staves:one"]);
    expect([sheet.isolated, sheet.layout, scope.printing]).toEqual([
      one,
      "scroll",
      false,
    ]);
  });
  it("puts the page back when the printing fails", () => {
    const one = { part: 1 };
    const { sheet, scope } = print(one, true);
    expect([sheet.isolated, sheet.layout, scope.printing]).toEqual([
      one,
      "scroll",
      false,
    ]);
  });
});

describe("Song Studio: Score lines from a routine", () => {
  const mine = { melody: true, bass: true, other: false, drums: true };
  /** A song opened before, on a routine asking for the melody only (or as usual): what shows, and what is kept. */
  function open(preset: boolean) {
    const boxes: Record<string, any> = {
      "want-melody": { checked: true },
      "want-bass": { checked: false },
      "want-other": { checked: true },
      "want-drums": { checked: true },
      layout: { value: "auto", options: [] },
    };
    const $ = (id: string) =>
      (boxes[id] ??= { value: "", checked: false, options: [] });
    const saved = { songs: { "a|10": { staves: mine } } } as any;
    runScript(
      `${cut("const STAVES =")} ${cut("function recall(")} ${cut("function keep(")} recall(); keep();`,
      {
        $,
        saved,
        current: "a|10",
        arrived: true,
        canName: false,
        KEPT: [],
        KEPT_BOXES: [],
        METERS: [],
        SCALES: [],
        lab: { settings: { preset }, save: async () => {} },
      },
    );
    return {
      shown: ["melody", "bass", "other"].map((n) => $(`want-${n}`).checked),
      kept: saved.songs["a|10"].staves,
    };
  }

  it("are the staves written, and the musician's own choice stays kept", () => {
    expect(open(true)).toEqual({ shown: [true, false, false], kept: mine });
  });
  it("opens with the song's own staves otherwise", () => {
    expect(open(false)).toEqual({ shown: [true, true, false], kept: mine });
  });
});

describe("Song Studio: what leaves the device", () => {
  const band = (source: string) =>
    runScript(`${cut("const namedBand =")} return namedBand();`, {
      state: { source },
      named: () => ["acoustic_piano", "drums"],
    });
  it("never names a band for a recording made from a link", () => {
    expect(band("file")).toEqual(["acoustic_piano", "drums"]);
    expect(band("link")).toBeNull();
  });
  it("asks nothing about a recording made from a link", async () => {
    const $ = vi.fn();
    await runScript(
      `${cut("function askInstruments(")} return askInstruments();`,
      { canName: true, state: { source: "link" }, $ },
    );
    expect($).not.toHaveBeenCalled();
  });
  it("says the song is sent before either press that sends it", () => {
    for (const code of [
      cut("function askInstruments("),
      cut("function drawHeard("),
    ])
      expect(code.replace(/['"] \+\s+['"]/g, "")).toMatch(
        /sends the song to Practice Lab's notes service, which deletes it when the job is done\. Modal, the company whose computers it runs on, can hold a copy of the song and the result for up to 7 days\./,
      );
  });
  // The app may hear that MuScriptor runs only once the tool is running (a slow connection).
  it.each([
    ["a song being written down", {}, 1],
    [
      "a song that is playing",
      { state: { name: "a", duration: 9.6, playing: true } },
      0,
    ],
    ["a song written already", { working: false }, 0],
    ["a song asked about already", { asking: Promise.resolve() }, 0],
    ["another song, being opened", { current: "b|3" }, 0],
    ["a screen open in the page's place", { screen: "fix" }, 0],
    ["a song finished while its page was left", { takeKept: () => true }, 0],
  ])("a late offer, with %s", async (_, over, asked) => {
    const askInstruments = vi.fn(async () => {});
    const listen = vi.fn();
    const settings = { open: false, addEventListener: vi.fn() };
    const scope = {
      canName: false,
      heardWaits: false,
      asking: null,
      current: "a|10",
      state: { name: "a", duration: 9.6, playing: false, loaded: true },
      saved: { songs: {} },
      ahead: false,
      choosing: false,
      screen: "",
      working: true,
      hearingNotes: true,
      document: { activeElement: null },
      takeKept: () => false,
      mustAsk: () => true,
      chosenOne: () => false,
      namedBand: () => null,
      drawHeard: vi.fn(),
      recallHeard: vi.fn(),
      askInstruments,
      listen,
      $: () => settings,
      ...over,
    };
    runScript(`${cut("function namesArrived(")} namesArrived();`, scope);
    await new Promise((done) => setTimeout(done, 0));
    expect(scope.canName).toBe(true);
    expect(scope.drawHeard).toHaveBeenCalledOnce();
    expect(askInstruments).toHaveBeenCalledTimes(asked);
    // No band named: the notes under way are left alone.
    expect(listen).not.toHaveBeenCalled();
  });
  it.each([
    [false, 1],
    [true, 0], // listen() looks again itself when it is done
  ])(
    "a late offer shows what the app kept (still writing: %s)",
    (working, times) => {
      const listen = vi.fn();
      runScript(`${cut("function namesArrived(")} namesArrived();`, {
        current: "a|10",
        state: { name: "a", duration: 9.6, playing: false, loaded: true },
        saved: { songs: {} },
        document: { activeElement: null },
        ahead: false,
        choosing: false,
        screen: "",
        asking: null,
        working,
        takeKept: () => true,
        hearAgain: () => true,
        drawHeard: vi.fn(),
        recallHeard: vi.fn(),
        listen,
        $: () => ({ open: false }),
      });
      expect(listen).toHaveBeenCalledTimes(times);
      if (times) expect(listen).toHaveBeenCalledWith(true);
    },
  );
});

describe("Song Studio: chord shapes with a capo", () => {
  it("are named in the key they are played in", () => {
    const shapes = (key: string, capo: number, chords: string) =>
      runScript(
        `${cut("const shape =")} return chords.split(" ").map((c) => shape(c)).join(" ");`,
        {
          chords,
          score: { key: { name: key } },
          map: null,
          $: () => ({ value: String(capo) }),
          lab: { patterns: { transposeChord } },
        },
      );
    expect(shapes("B major", 2, "B E F#7 G#m")).toBe("A D E7 F#m");
    expect(shapes("Eb major", 1, "Eb Ab Bb7 Cm")).toBe("D G A7 Bm");
    expect(shapes("F minor", 1, "Fm Db Eb C7")).toBe("Em C D B7");
    expect(shapes("C major", 1, "C Dm G/B")).toBe("B C#m F#/A#");
    expect(shapes("C major", 0, "C Dm G/B")).toBe("C Dm G/B");
  });
});

describe("Song Studio: the beat of a song in 6/8", () => {
  it("is the dotted quarter the page prints and the musician taps", () => {
    const pulse = (tempo: number, beats: number, beatType: number) =>
      runScript(`${cut("const pulse =")} return pulse();`, {
        score: { tempo, meter: { beats, beatType } },
      });
    expect(pulse(90, 6, 8)).toBe(60);
    expect(pulse(90, 4, 4)).toBe(90);
    expect(pulse(90, 3, 4)).toBe(90);
  });
});

it("Song Studio: the full score and MusicXML name the chords as they sound under a capo", async () => {
  const shown = {
    parts: [{ name: "Melody" }],
    chords: [{ start: 0, text: "G", heard: "Bb" }],
  };
  const toMusicXML = vi.fn((_: typeof shown) => "<xml/>");
  const saves: Record<string, () => void> = {};
  const { loadScore } = runScript(
    `${[
      "const asSounds =",
      "async function loadScore(",
      '$("save-xml").addEventListener("click"',
    ]
      .map(cut)
      .join("\n")} return { loadScore };`,
    {
      shown,
      version: 1,
      drawn: { score: 0 },
      loading: Promise.resolve(),
      quiet: () => {},
      hearIsolated: () => {},
      save: (_: string, __: string, make: () => void) => make(),
      title: () => "Song",
      $: (id: string) =>
        standIn({
          addEventListener: (_: string, then: () => void) => (saves[id] = then),
          load: async () => {},
        }),
      lab: { notation: { toMusicXML } },
    },
  );
  await loadScore();
  saves["save-xml"]!();
  expect(toMusicXML).toHaveBeenCalledTimes(2);
  for (const [song] of toMusicXML.mock.calls)
    expect(song.chords).toEqual([{ start: 0, text: "Bb", heard: "Bb" }]);
});

describe("Song Studio: As heard", () => {
  const TAPPED = {
    tempo: 0,
    meter: "3/4",
    shift: 1,
    taps: [1, 2, 3],
    scale: 1,
  };
  function open(fix: object) {
    const status: { buttons: { press: () => void }[] } = { buttons: [] };
    let press = async () => {};
    const scope: Record<string, any> = {
      fix,
      run: null,
      refit: async (change: object) => {
        status.buttons = [];
        scope.fix = { ...scope.fix, ...change };
      },
      document: {
        createElement: () => {
          const button = {
            press: () => {},
            addEventListener: (_: string, then: () => void) =>
              (button.press = then),
          };
          return button;
        },
      },
      $: (id: string) =>
        id === "fix-status"
          ? {
              append: (_: string, b: { press: () => void }) =>
                status.buttons.push(b),
            }
          : {
              addEventListener: (_: string, then: typeof press) =>
                (press = then),
            },
    };
    runScript(
      `NO_FIX = { tempo: 0, meter: "", shift: 0, taps: [], scale: 1 };
       ${cut('$("as-heard").addEventListener("click"')}`,
      scope,
    );
    return { scope, status, press: () => press() };
  }

  it("offers the taps and fixes back", async () => {
    const { scope, status, press } = open(TAPPED);
    await press();
    expect(scope.fix.taps).toEqual([]);
    status.buttons[0]!.press();
    expect(scope.fix).toEqual(TAPPED);
  });

  it("offers nothing when nothing was fixed, nor puts old taps on another song", async () => {
    const plain = open({ tempo: 0, meter: "", shift: 0, taps: [], scale: 1 });
    await plain.press();
    expect(plain.status.buttons).toEqual([]);
    const { scope, status, press } = open(TAPPED);
    await press();
    const next = (scope.fix = { ...TAPPED, taps: [9] });
    status.buttons[0]!.press();
    expect(scope.fix).toBe(next);
  });
});

describe("Song Studio: a loop when another song opens", () => {
  it("is taken off the player too, not only off the page", () => {
    const setLoop = vi.fn(async () => {});
    const scope = {
      loopFrom: 2,
      loopTo: 4,
      mark: vi.fn(),
      quiet: () => {},
      lab: { media: { setLoop } },
    };
    const drop = runScript(
      `${cut("function dropLoop(")} return dropLoop;`,
      scope,
    );
    drop({ loop: true });
    expect(setLoop).toHaveBeenCalledWith(false);
    expect(scope).toMatchObject({ loopFrom: -1, loopTo: -1 });
    drop({ loop: false });
    expect(setLoop).toHaveBeenCalledTimes(1);
  });
  it("goes for a new song, and for the same one opened again", () => {
    expect(
      cut("lab.media.onChange((next) =>").match(/dropLoop\(next\)/g),
    ).toHaveLength(2);
  });
});

describe("Song Studio: the Loop choice", () => {
  const chosen = (state: Record<string, unknown>) => {
    const select = standIn({ value: "8", querySelector: () => null });
    const scope = {
      state: { duration: 20, ...state },
      loopSetAt: -5000,
      loopFrom: 0,
      loopTo: 8,
      barTimes: [0.02, 2.5, 20],
      mark: () => {},
      $: () => select,
    };
    runScript(
      `${cut("const partLoop =")} ${cut("function syncLoop(")} syncLoop();`,
      scope,
    );
    return select.value;
  };
  it("stays on for a loop of the whole song, and goes off with the loop", () => {
    expect(chosen({ loop: true, start: 0.02, end: 20 })).toBe("8");
    expect(chosen({ loop: false, start: 0, end: 20 })).toBe("off");
  });
});

describe("Song Studio: the speed and key when another song opens", () => {
  function open(songs: Record<string, unknown>[]) {
    let changed = (_: Record<string, unknown>) => {};
    const set = vi.fn(async () => {});
    runScript(
      `${cut("function playAsRecorded(")} ${cut("lab.media.onChange((next) =>")}`,
      {
        state: { loaded: false },
        current: "",
        quiet: () => {},
        // Read at once: only the player's Transpose moves the page.
        analysis: null,
        lab: {
          media: { set, onChange: (then: typeof changed) => (changed = then) },
        },
      },
    );
    for (const song of songs)
      changed({ loaded: true, duration: 60, loop: false, ...song });
    return set;
  }
  const slow = { rate: 0.6, transpose: 2, focus: "low", gap: 1 };
  it("are the recording's again, not the last song's", () => {
    const set = open([{ name: "A.mp3" }, { name: "A.mp3", ...slow }]);
    expect(set).not.toHaveBeenCalled();
    const next = open([
      { name: "A.mp3", ...slow },
      { name: "B.mp3", ...slow },
    ]);
    expect(next).toHaveBeenLastCalledWith({
      rate: 1,
      transpose: 0,
      focus: "full",
      gap: 0,
    });
    expect(next).toHaveBeenCalledTimes(2);
  });
});

describe("Song Studio: Play on a page with no chords", () => {
  const written = (view: string, chords: { heard: string }[]) =>
    runScript(
      `${cut("const writtenHere =")} ${cut("const hasChords =")} return writtenHere();`,
      {
        screen: "",
        view,
        shown: { chords },
        pitched: () => true,
        hearWritten: { lead: true, score: true },
      },
    );
  it("plays the recording from the lead sheet, and the score as written", () => {
    expect(written("lead", [])).toBe(false);
    expect(written("lead", [{ heard: "N.C." }])).toBe(false);
    expect(written("lead", [{ heard: "Bb" }])).toBe(true);
    expect(written("score", [])).toBe(true);
  });
});

describe("Song Studio: staves in the score", () => {
  function staves(ticked: string[], otherShown = false) {
    const all: Record<string, any> = {
      "other-choice": { hidden: !otherShown },
    };
    for (const id of ["want-melody", "want-bass", "want-other"])
      all[id] = { id, checked: ticked.includes(id), disabled: false };
    runScript(`${cut("function keepOneStaff(")} keepOneStaff();`, {
      $: (id: string) => all[id],
    });
    return Object.keys(all).filter((id) => all[id].disabled);
  }
  it("the last one ticked can't be left out", () => {
    expect(staves(["want-melody", "want-bass", "want-other"])).toEqual([]);
    expect(staves(["want-bass", "want-other"])).toEqual(["want-bass"]);
    expect(staves(["want-bass", "want-other"], true)).toEqual([]);
    expect(staves(["want-other"], true)).toEqual(["want-other"]);
  });
  it("a song kept with none ticked has its tune written", async () => {
    const songScore = vi.fn((..._: any[]) => ({ bars: 0 }));
    await runScript(`${cut("async function write(")} return write();`, {
      stemLines: null,
      whole: { notes: [], lines: null },
      notes: null,
      map: null,
      fix: { meter: "", tempo: 0, shift: 0 },
      loopFrom: -1,
      $: () => ({ checked: false, value: "each" }),
      lab: { notation: { songScore } },
    });
    expect(songScore.mock.calls[0]![3]).toMatchObject({
      melody: true,
      bass: false,
    });
  });
});

describe("Song Studio: a song that isn't separated, its instruments named", () => {
  /** What is asked of the app as the musician goes from page to page. */
  function page(muScriptor = true) {
    const asked: string[] = [];
    const scope: Record<string, any> = {
      layout: "auto",
      ticked: ["voice", "acoustic_guitar", "electric_bass"],
      notes: null,
      lines: null,
      whole: null,
      stemLines: null,
      namedHeard: "",
      namedFailed: "",
      single: false,
      piano: null,
      pianoAsked: false,
      partsTrouble: "",
      maySend: true,
      mayLeave: () => "",
      $: (id: string) =>
        id === "layout" ? { value: scope.layout } : standIn(),
      namedBand: () => (scope.ticked.length > 1 ? scope.ticked : null),
      progress: () => {},
      namedLines: () => ({
        melody: [{ midi: 60 }],
        bass: [{ midi: 40 }],
        other: [{ midi: 50 }],
      }),
      lab: {
        media: {
          stems: { status: "off" },
          transcribe: async (ask: { instruments?: string[] }) => {
            const alone = ask.instruments?.join() === "acoustic_piano";
            asked.push(alone ? "piano" : ask.instruments ? "band" : "whole");
            if (ask.instruments && !muScriptor) throw new Error("No room.");
            if (alone) return { notes: [{ midi: 72 }], parts: [] };
            return { notes: [{ midi: 60 }, { midi: 50 }], parts: [] };
          },
        },
      },
    };
    const { hearAgain, hearNotes } = runScript(
      `${["const PIANO =", "const pianoPage =", "const chosenOne =", "const BASSES =", "const namedKey =", "const hearAgain =", "const message =", "async function hearPiano(", "async function hearNamed(", "async function hearNotes("].map(cut).join("\n")}
       return { hearAgain, hearNotes };`,
      scope,
    );
    /** As relayout() does, and listen() after the notes. */
    const go = async (layout: string) => {
      scope.layout = layout;
      for (let i = 0; i < 3 && (!scope.notes || hearAgain()); i++)
        await hearNotes(60, () => false, 0, []);
    };
    return { scope, asked, go };
  }
  it("is heard whole for one instrument's page, and sent once however often the page changes", async () => {
    const { scope, asked, go } = page();
    await go("auto");
    expect(asked).toEqual(["band"]);
    await go("piano");
    expect(asked).toEqual(["band", "whole"]);
    expect(scope.whole.notes).toHaveLength(2);
    await go("auto");
    await go("piano");
    expect(asked).toEqual(["band", "whole"]);
    expect(scope.stemLines.other).toHaveLength(1);
  });
  it("is written apart once a band's page is chosen for it", async () => {
    const { scope, asked, go } = page();
    await go("piano");
    await go("auto");
    expect(asked).toEqual(["whole", "band"]);
    expect(scope.stemLines.bass).toHaveLength(1);
    // Nothing ticked any more: the usual way, from the notes in hand.
    scope.ticked = [];
    await go("auto");
    expect(scope.stemLines).toBeNull();
    expect(asked).toHaveLength(2);
  });
  it("separated too, is written again once nothing is ticked any more", () => {
    const { scope } = page();
    Object.assign(scope, {
      layout: "auto",
      stemLines: {},
      namedHeard: "voice,electric_bass|parts",
      ticked: [],
    });
    scope.lab.media.stems.status = "ready";
    const again = () =>
      runScript(
        `${["const pianoPage =", "const chosenOne =", "const BASSES =", "const namedKey =", "const hearAgain ="].map(cut).join("\n")} return hearAgain();`,
        scope,
      );
    expect(again()).toBe(true);
    scope.namedHeard = ""; // heard the usual way since
    expect(again()).toBe(false);
  });
  it("isn't sent again by itself when that failed", async () => {
    const { asked, go } = page(false);
    await go("auto");
    await go("piano");
    await go("auto");
    expect(asked).toEqual(["band", "whole"]);
  });
  it("sends a piano alone only once they press for it, and keeps what came for its page", async () => {
    const { scope, asked, go } = page();
    scope.ticked = [];
    await go("piano");
    expect(asked).toEqual(["whole"]);
    // The press, as its button does it.
    scope.pianoAsked = true;
    scope.notes = null;
    await go("piano");
    expect(asked).toEqual(["whole", "piano"]);
    expect(scope.notes).toEqual([{ midi: 72 }]);
    // Another page and back: nothing is sent or heard again.
    await go("auto");
    await go("piano");
    expect(asked).toEqual(["whole", "piano"]);
  });
  it("hears another page for itself when the piano was sent before the device had written the song", async () => {
    const { scope, asked, go } = page();
    scope.ticked = [];
    scope.pianoAsked = true;
    await go("piano");
    await go("auto");
    expect(asked).toEqual(["piano", "whole"]);
    expect(scope.notes).toHaveLength(2);
    await go("piano");
    await go("auto");
    expect(asked).toEqual(["piano", "whole"]);
  });
  it("shows a piano they had sent also when the device wrote the page first", async () => {
    const { scope, asked, go } = page();
    scope.ticked = [];
    await go("piano");
    scope.pianoAsked = true; // the app's offer came, and it had kept their piano
    await go("piano");
    expect(asked).toEqual(["whole", "piano"]);
    expect(scope.notes).toEqual([{ midi: 72 }]);
  });
  it("writes the piano the usual way when the service can't, says why, and doesn't send it again by itself", async () => {
    const { scope, asked, go } = page(false);
    scope.ticked = [];
    scope.pianoAsked = true;
    await go("piano");
    expect(asked).toEqual(["piano", "whole"]);
    expect(scope.partsTrouble).toBe(
      "No room. The piano is written the usual way instead.",
    );
    expect(scope.pianoAsked).toBe(false);
    await go("auto");
    await go("piano");
    expect(asked).toEqual(["piano", "whole"]);
  });
});

describe("Song Studio: the second listening, for the separated parts", () => {
  function stopWith(notes: unknown[] | null) {
    let press = () => {};
    let said = "";
    const score = notes && { parts: [{ notes }] };
    runScript(
      `${cut("const pitched = ()")} ${cut('$("cancel").addEventListener')}`,
      {
        score,
        settle: (text: string) => (said = text),
        $: () =>
          standIn({
            addEventListener: (_: string, then: () => void) => (press = then),
          }),
      },
    );
    press();
    return said;
  }
  it("Stop says what is on the page", () => {
    expect(stopWith([{}])).toContain("notes written before stay");
    expect(stopWith([])).toContain("These are the chords");
    expect(stopWith(null)).toContain("start over");
  });
  it("says why it failed when the notes from before stay", async () => {
    let said = "";
    await runScript(`${cut("async function finish(")} return finish([]);`, {
      write: async () => {},
      score: { parts: [], bars: 1 },
      pitched: () => true,
      settled: true,
      single: false,
      stemLines: null,
      namedHeard: "",
      noteTrouble: "Couldn't hear the notes.",
      partsTrouble: "",
      fellBack: "",
      state: { duration: 10 },
      LIMIT: 600,
      title: () => "Song",
      settle: (text: string) => (said = text),
    });
    expect(said).toBe(
      "Written down from listening: check it by ear. Couldn't hear the notes. The notes written before stay.",
    );
  });
});
