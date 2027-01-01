/**
 * The parts of `lab` a tool may never touch. A first visit downloads everything before a tool can be played, so
 * the sandbox (lean.ts) reads the tool's source, loads the parts it names, and only then makes `lab` and runs
 * the tool: a tool sees the same `lab` as before, whole, from its first line. The rest load once the tool runs.
 *
 * A part that isn't loaded is still there, as a stand-in of the same type that becomes the real one when it
 * arrives. A tool reaches one only by building a name at run time that its source doesn't spell out
 * (`source.ts` loads everything when it sees the usual ways); calling it in the first moments throws.
 *
 * index.ts loads everything up front: downloaded tool files and the tests use that.
 */
import type { Clock } from "./timing/clock";
import type { Deps } from "./ui/elements/shared";
import { playButton } from "./ui/elements/controls/play-button";
import { tempo } from "./ui/elements/controls/tempo";
import { slider } from "./ui/elements/controls/slider";
import { beats } from "./ui/elements/playing/beats";
import { timingElement } from "./ui/elements/controls/timing";
import { defineParts } from "./ui/parts/elements";
import { fillRanges } from "./ui/range-fill";
import { openTimingDialog } from "./ui/timing-dialog";
import type { Sound } from "./sound/sound";
import type { PartName } from "./source";
import { standIn } from "./stand-in";

/** Each optional module and how it is fetched. The names are what `loaded` holds. */
export const LOADERS = {
  theory: () => import("./theory/theory"),
  "rare-tonal": () => import("./optional/optional-tonal"),
  "song-map": () => import("./optional/optional-song-map"),
  numerals: () => import("./optional/optional-numerals"),
  hint: () => import("./optional/optional-hint"),
  notation: () => import("./score/notation"),
  song: () => import("./optional/optional-song"),
  voicings: () => import("./chords/voicings"),
  band: () => import("./optional/optional-band"),
  patterns: () => import("./music/patterns"),
  charts: () => import("./chords/charts"),
  render: () => import("./sound/render"),
  pdf: () => import("./score/pdf"),
  spaced: () => import("./saving/spaced"),
  randomizer: () => import("./theory/randomizer"),
  reading: () => import("./reading"),
  library: () => import("./score/library"),
  excerpt: () => import("./score/excerpt"),
  "lab-pads": () => import("./ui/elements/instruments/pads"),
  "lab-keyboard": () => import("./ui/elements/instruments/keyboard"),
  "lab-fretboard": () => import("./ui/elements/instruments/fretboard"),
  "lab-staff": () => import("./ui/elements/notation/staff"),
  "lab-score": () => import("./ui/elements/notation/score"),
  "lab-tuner": () => import("./ui/elements/instruments/tuner"),
  "lab-pitch-trace": () => import("./ui/elements/playing/pitch-trace"),
  "lab-staff-input": () => import("./ui/elements/notation/staff-input"),
  "lab-tab": () => import("./ui/elements/notation/tab"),
  "lab-note-highway": () => import("./ui/elements/playing/note-highway"),
  "lab-lanes": () => import("./ui/elements/playing/lanes"),
  "lab-sheet": () => import("./ui/elements/notation/sheet"),
  "lab-accuracy": () => import("./ui/elements/playing/accuracy"),
  "lab-shelf": () => import("./ui/elements/controls/shelf"),
} satisfies Record<PartName, () => Promise<unknown>>;

type Modules = { [K in PartName]: Awaited<ReturnType<(typeof LOADERS)[K]>> };
export type LoadedModules = Partial<Modules>;
/** Every module, for index.ts. */
export type AllModules = Modules;

/** Fetch the named parts into `loaded` (those not there yet). */
export async function loadParts(
  names: Iterable<PartName>,
  loaded: LoadedModules,
): Promise<void> {
  await Promise.all(
    [...names].map(async (name) => {
      if (name in loaded) return;
      const module = await LOADERS[name]();
      (loaded as Record<string, unknown>)[name] = module;
    }),
  );
}

/** `make`'s value as soon as its modules are loaded, made once. */
function once<T extends object>(make: () => T | undefined) {
  let value: T | undefined;
  return () => (value ??= make());
}

function part<T extends object>(
  name: string,
  type: "object" | "function",
  make: () => T | undefined,
  meanwhile?: Partial<T>,
): T {
  const get = once(make);
  return get() ?? standIn(name, type, get, meanwhile);
}

/** lab.parts while nothing has made a part. */
const NO_PARTS = {
  get: () => undefined,
  all: [],
  muteAll() {},
  unsolo() {},
};

/** One export of an optional module, as itself or as the stand-in for it. */
function exported<K extends PartName, N extends keyof Modules[K] & string>(
  loaded: LoadedModules,
  from: K,
  name: N,
  type: "object" | "function",
  path: string,
): Modules[K][N] {
  return part(
    `${path}.${name}`,
    type,
    () =>
      (loaded[from] as Modules[K] | undefined)?.[name] as
        | (Modules[K][N] & object)
        | undefined,
  ) as Modules[K][N];
}

/** What createLab puts on `lab` from the optional modules. */
export function optionalParts(loaded: LoadedModules) {
  const song = <K extends keyof Modules["song"]>(name: K) =>
    exported(loaded, "song", name, "function", "lab.notation");
  const songMap = <K extends keyof Modules["song-map"]>(name: K) =>
    exported(loaded, "song-map", name, "function", "lab.theory");
  const numeral = <K extends keyof Modules["numerals"]>(name: K) =>
    exported(loaded, "numerals", name, "function", "lab.theory");
  const tonal = <K extends keyof Modules["rare-tonal"]>(name: K) =>
    exported(loaded, "rare-tonal", name, "object", "lab.theory");
  return {
    theory: part("lab.theory", "object", () =>
      loaded.theory?.createTheory({
        chordTimeline: songMap("chordTimeline"),
        chordChart: songMap("chordChart"),
        chordKey: songMap("chordKey"),
        romanNumeral: songMap("romanNumeral"),
        songMap: songMap("songMap"),
        numeral: numeral("numeral"),
        analyze: numeral("analyze"),
        numerals: numeral("numerals"),
        toneRow: numeral("toneRow"),
        hint: exported(loaded, "hint", "hint", "object", "lab.theory"),
        Chart: tonal("Chart"),
        RhythmPattern: tonal("RhythmPattern"),
        Time: tonal("Time"),
        VoiceLeading: tonal("VoiceLeading"),
        Voicing: tonal("Voicing"),
        VoicingDictionary: tonal("VoicingDictionary"),
      }),
    ),
    spaced: part("lab.spaced", "object", () => loaded.spaced?.spaced),
    randomizer: part(
      "lab.randomizer",
      "object",
      () => loaded.randomizer?.randomizer,
    ),
    notation: part(
      "lab.notation",
      "object",
      () =>
        loaded.notation &&
        Object.freeze({
          ...loaded.notation.notation,
          toMidi: song("toMidi"),
          songScore: song("songScore"),
          songPerformance: song("songPerformance"),
          beatsFromTaps: song("beatsFromTaps"),
          songChart: song("songChart"),
          toMusicXML: song("toMusicXML"),
          toMidiTracks: song("toMidiTracks"),
          toMidiSong: song("toMidiSong"),
        }),
    ),
    patterns: part("lab.patterns", "object", () => {
      const from = loaded.patterns;
      return (
        from &&
        Object.freeze({
          pattern: from.pattern,
          rhythm: from.rhythm,
          drums: from.drums,
          melody: from.melody,
          transposeChord: from.transposeChord,
          grooves: from.GROOVES,
          comping: from.COMPING,
          rhythms: from.RHYTHMS,
          styles: from.STYLES,
          readStyle: from.readStyle,
        })
      );
    }),
    voicings: part("lab.voicings", "object", () => {
      const from = loaded.voicings;
      return (
        from &&
        Object.freeze({
          keyboard: from.keyboard,
          keyboardVoicings: from.keyboardVoicings,
          guitar: from.guitar,
          voiceLead: from.voiceLead,
          nearest: from.nearest,
          movement: from.movement,
          chordParts: from.chordParts,
          STANDARD_TUNING: from.STANDARD_TUNING,
        })
      );
    }),
    charts: part(
      "lab.charts",
      "object",
      () => loaded.charts && Object.freeze({ parse: loaded.charts.parseChart }),
    ),
    pdf: part("lab.pdf", "function", () => loaded.pdf?.createPdf),
    music: part("lab.music", "object", () => loaded.band?.music),
    library: part("lab.library", "object", () =>
      loaded.library?.defaultLibrary(),
    ),
    render: (sound: Sound) =>
      part("lab.render", "object", () => loaded.render?.createRender(sound)),
    parts: (sound: Sound, clock: Clock) =>
      part(
        "lab.parts",
        "object",
        () => loaded.band?.createParts(sound, clock),
        NO_PARTS,
      ),
    band: (
      clock: Clock,
      parts: ReturnType<Modules["band"]["createParts"]>,
      sound: Sound,
    ) =>
      part("lab.band", "function", () =>
        loaded.band?.createBand(clock, parts, sound),
      ),
    reading: (...args: Parameters<Modules["reading"]["createReading"]>) =>
      part("lab.reading", "object", () =>
        loaded.reading?.createReading(...args),
      ),
    /** Only a tool with a passage has lab.excerpt, and lean.ts loads the module for it. */
    excerpt: (
      data: Parameters<Modules["excerpt"]["createExcerpt"]>[0],
    ): ReturnType<Modules["excerpt"]["createExcerpt"]> => {
      if (!data) return null;
      if (!loaded.excerpt) throw new Error("lab.excerpt isn't loaded.");
      return loaded.excerpt.createExcerpt(data);
    },
  };
}

/** The elements that come with the optional modules, from the module each is in. */
const ELEMENTS: {
  [K in Extract<PartName, `lab-${string}`>]: (
    module: Modules[K],
    deps: Deps,
  ) => CustomElementConstructor;
} = {
  "lab-pads": (m) => m.pads(),
  "lab-keyboard": (m, deps) => m.keyboard(deps),
  "lab-fretboard": (m, deps) => m.fretboard(deps),
  "lab-staff": (m, deps) => m.staff(deps),
  "lab-score": (m, deps) => m.score(deps),
  "lab-tuner": (m, deps) => m.tuner(deps),
  "lab-pitch-trace": (m, deps) => m.pitchTrace(deps),
  "lab-staff-input": (m, deps) => m.staffInput(deps),
  "lab-tab": (m) => m.tab(),
  "lab-note-highway": (m, deps) => m.noteHighway(deps),
  "lab-lanes": (m, deps) => m.lanes(deps),
  "lab-sheet": (m, deps) => m.sheet(deps),
  "lab-accuracy": (m) => m.accuracy(),
  "lab-shelf": (m, deps) => m.shelf(deps),
};

const define = (name: string, make: () => CustomElementConstructor) => {
  if (!customElements.get(name)) customElements.define(name, make());
};

const wired = new WeakSet<object>();

/** Define the lab-* elements loaded so far. Called again when more have loaded. */
export function defineElements(deps: Deps, loaded: LoadedModules) {
  define("lab-play-button", () => playButton(deps));
  define("lab-tempo", () => tempo(deps));
  define("lab-slider", () => slider());
  define("lab-beats", () => beats(deps));
  define("lab-timing", () => timingElement(deps));
  for (const [name, make] of Object.entries(ELEMENTS)) {
    const module = loaded[name as PartName];
    if (module)
      define(name, () =>
        (make as (m: unknown, d: Deps) => CustomElementConstructor)(
          module,
          deps,
        ),
      );
  }
  // <lab-settings-section>, <lab-mode-switch>, <lab-progress-row>.
  defineParts();
  // lab.timing.measure() opens the SDK's dialog, and so does the app's "Measure" after the output changed.
  const { timing } = deps;
  if (wired.has(timing)) return;
  wired.add(timing);
  // Sliders show how far along they are on touch screens. Once per page.
  fillRanges(document);
  timing.setPresenter(() => openTimingDialog(timing));
  timing.onMeasureRequest(() => {
    void timing.measure().catch(() => undefined);
  });
}
