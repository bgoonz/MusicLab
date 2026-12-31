import { describe, expect, it, vi } from "vitest";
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
      chart: null,
      drawSource: () => {},
      stopScore: () => {},
      quiet: () => {},
      setInterval: () => 1,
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
    const { playChart, replayChart } = runScript(
      `${cut("function writtenSeconds(")} ${cut("async function playChart(")} ${cut("function replayChart(")}
       return { playChart, replayChart };`,
      scope,
    );
    return {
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

  it("nothing starts when nothing was playing", () => {
    const { replayChart, heard, scope } = sheet();
    replayChart();
    expect(heard).toEqual([]);
    expect(scope.chart).toBeNull();
  });
});

it("Song Studio: the full score plays at the Speed chosen", async () => {
  const play = vi.fn(async () => {});
  await runScript(
    `${cut("async function playWritten(")} return playWritten();`,
    {
      state: { playing: false, rate: 0.5 },
      view: "score",
      $: () => ({ play }),
    },
  );
  expect(play).toHaveBeenCalledWith({ rate: 0.5 });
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
        /sends the song to Practice Lab's notes service, which writes the notes and deletes the song straight after/,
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
});
