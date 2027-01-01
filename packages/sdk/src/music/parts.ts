import * as Tone from "tone";
import { plainSymbol, splitSlash } from "../chords/chord-symbol";
import type { BeatInfo, Clock } from "../timing/clock";
import { passEdges } from "../timing/position";
import { walkingBass } from "./bass/bass";
import { parseChart, type Chart } from "../chords/charts";
import { COMPING, fitBar, GROOVES, STYLES, type Pattern } from "./patterns";
import type { Effects, EffectsInput } from "../sound/effects";
import {
  SOUND_INTERNAL,
  type ChordOptions,
  type Drum,
  type Instrument,
  type NoteOptions,
  type Pitch,
  type Sound,
  type SoundInternal,
} from "../sound/sound";
import { onSoundRenew } from "../sound/sound-renew";
import { Chord, Note } from "tonal";
import {
  arrangeBar,
  clipBar,
  initialArrangeState,
  type ArrangeBarInput,
  type ArrangedEvent,
  type ArrangeState,
} from "./arrange";
import { answerBelow } from "./bass/bass-lines";
import { feelFor, type BassStyle, type Feel } from "./feel";
import type { RecordedGroove } from "./drums/recorded";
import { compNameFor, type RecordedComp } from "./comping/recorded-comp";
import type { BassPhrases } from "./bass/walking-phrases";
import {
  loadBassPhrases,
  loadRecordedComp,
  loadRecordedGroove,
} from "../sound/samples";

/**
 * Backing parts: named layers (chords, bass, drums, click, or any a tool makes) that play on the
 * same clock, each with mute, solo and volume. Mute and solo changes made while the clock runs
 * land on the next downbeat, so the band drops out and comes back in time.
 */

interface PartState {
  muted: boolean;
  soloed: boolean;
}

/** Which states apply at which audio time; the latest change at or before a time wins. Pure. */
export function stateAt<T>(
  history: readonly { at: number; state: T }[],
  time: number,
): T {
  let current = history[0]!.state;
  for (const entry of history) {
    if (entry.at <= time + 1e-6) current = entry.state;
    else break;
  }
  return current;
}

/** When the band note being played is written, while its player plays it a little early or late. */
let written: number | null = null;

export function createParts(sound: Sound, clock: Clock) {
  const parts = new Map<string, ReturnType<typeof makePart>>();
  // A fresh audio context (after a phone call, say) counts time from 0 again, so every mute and solo
  // made on the old one would lie in its future: each part starts it as it was last set.
  const settle: (() => void)[] = [];
  const settleAll = () => {
    for (const run of settle) run();
  };
  onSoundRenew(sound, () => settleAll);
  // A change waiting for a downbeat that Stop took away counts from now, so the next run starts with it.
  (clock as Partial<Clock>).on?.("stop", settleAll);

  /** When a change made now takes effect: the next downbeat while the clock runs, else now. */
  const changeTime = (now: boolean) =>
    (now ? null : clock.nextDownbeat()) ?? Tone.now();

  const anySoloAt = (time: number) =>
    [...parts.values()].some((part) => part.stateAt(time).soloed);

  function makePart(
    name: string,
    options: { volume?: number; instrument?: Instrument } = {},
  ) {
    let history: { at: number; state: PartState }[] = [
      { at: -Infinity, state: { muted: false, soloed: false } },
    ];
    let volume = Math.min(1, Math.max(0, options.volume ?? 1));
    const current = () => history[history.length - 1]!.state;
    settle.push(() => (history = [{ at: -Infinity, state: current() }]));
    const set = (next: Partial<PartState>, now: boolean) => {
      const at = changeTime(now);
      // Keep the starting state and the last half minute (sounds are scheduled moments ahead);
      // a change replaces any that was waiting for a later time. The latest change before that half
      // minute stays too: it is still in force until this one lands.
      const inForce = history.filter((entry) => entry.at < at - 30).at(-1);
      history = [
        ...history.filter(
          (entry) =>
            entry.at === -Infinity ||
            entry === inForce ||
            (entry.at >= at - 30 && entry.at < at),
        ),
        { at, state: { ...current(), ...next } },
      ];
    };
    const audible = (time: number) => {
      const state = part.stateAt(time);
      return !state.muted && (state.soloed || !anySoloAt(time));
    };
    const at = (time: number | undefined) => time ?? Tone.now();
    /** Whether a note at `time` is heard: a player's own push or drag doesn't take it over a mute's downbeat. */
    const heard = (time: number | undefined) => audible(written ?? at(time));
    const level = (velocity: number | undefined, fallback: number) =>
      (velocity ?? fallback) * volume;
    // The part's own effects bus, named once an effect is first turned on (until then it plays dry,
    // exactly as before). Without its own, it plays through `part.bus` (the band's, for band parts).
    const ownBus = `part:${name}`;
    let hasOwnBus = false;
    /** The bus option for sound calls: only present when there is one, so plain parts call sound as always. */
    const routed = () => {
      const bus = hasOwnBus ? ownBus : part.bus;
      return bus === undefined ? {} : { bus };
    };

    const part = {
      name,
      /** The instrument used when a call doesn't name one. */
      instrument: options.instrument,
      /** An effects bus this part plays through when it has no effects of its own (lab.band sets "band"). */
      bus: undefined as string | undefined,
      /**
       * EQ, drive, delay and reverb on this part, one chain for all its notes:
       * part.effects({ eq: { low, mid, high } (dB), reverb: 0–1, delay: { time, feedback, wet } or 0–1, drive: 0–1 }).
       * Anything left out stays as it was; null or 0 turns it off. Returns the part's effects;
       * with no argument, just reads them. Clicks stay dry.
       */
      effects(settings?: EffectsInput): Effects {
        if (settings === undefined) return sound.effects(ownBus);
        const now = sound.effects(ownBus, settings);
        // Once built, keep playing through the bus (a unity gain when everything is off).
        if (!hasOwnBus && (now.eq || now.reverb || now.delay || now.drive))
          hasOwnBus = true;
        return now;
      },
      /** Resolves when the shared reverb is ready; until then reverb is silent and the part plays dry. */
      effectsReady(): Promise<void> {
        return sound.effectsReady();
      },
      stateAt(time: number): PartState {
        return stateAt(history, time);
      },
      /** True if this part plays at `time` (now by default). */
      audible(time?: number) {
        return audible(at(time));
      },
      get volume() {
        return volume;
      },
      /** 0–1; scales every note's velocity. Applies at once. */
      set volume(value: number) {
        volume = Number.isFinite(value)
          ? Math.min(1, Math.max(0, value))
          : volume;
      },
      /** As set, including a change waiting for the next downbeat. */
      get muted() {
        return current().muted;
      },
      get soloed() {
        return current().soloed;
      },
      /** Mute (or unmute with false). While the clock runs it lands on the next downbeat; { now: true } for at once. */
      mute(on = true, options: { now?: boolean } = {}) {
        set({ muted: on }, Boolean(options.now));
      },
      unmute(options: { now?: boolean } = {}) {
        set({ muted: false }, Boolean(options.now));
      },
      /** Solo: while any part is soloed, only soloed parts play. */
      solo(on = true, options: { now?: boolean } = {}) {
        set({ soloed: on }, Boolean(options.now));
      },
      note(
        pitch: Pitch,
        duration?: string | number,
        time?: number,
        opts: NoteOptions = {},
      ) {
        if (heard(time))
          sound.note(pitch, duration, at(time), {
            instrument: part.instrument,
            ...routed(),
            ...opts,
            velocity: level(opts.velocity, 0.8),
          });
      },
      notes(
        pitches: Pitch[],
        duration?: string | number,
        time?: number,
        opts: NoteOptions = {},
      ) {
        if (heard(time))
          sound.notes(pitches, duration, at(time), {
            instrument: part.instrument,
            ...routed(),
            ...opts,
            velocity: level(opts.velocity, 0.7),
          });
      },
      chord(
        chord: string | Pitch[],
        duration?: string | number,
        time?: number,
        opts: ChordOptions = {},
      ) {
        if (heard(time))
          sound.chord(chord, duration, at(time), {
            instrument: part.instrument,
            ...routed(),
            ...opts,
            velocity: level(opts.velocity, 0.7),
          });
      },
      drum(drum: Drum, time?: number, opts: { velocity?: number } = {}) {
        if (heard(time))
          sound.drum(drum, at(time), {
            ...routed(),
            velocity: level(opts.velocity, 0.9),
          });
      },
      click(time?: number, opts: Parameters<Sound["click"]>[1] = {}) {
        if (heard(time))
          sound.click(at(time), { ...opts, volume: level(opts?.volume, 1) });
      },
      /**
       * Play a pattern starting at `time` at `bpm`: drum events as drums, pitches as notes, chord
       * events as chords (`chord: true` uses `options.chord`).
       */
      play(
        pattern: Pattern,
        time: number,
        bpm: number,
        opts: { chord?: string; octave?: number; instrument?: Instrument } = {},
      ) {
        for (const event of pattern.at(time, bpm)) {
          if (event.drum)
            part.drum(event.drum as Drum, event.time, {
              velocity: event.velocity,
            });
          else if (event.chord) {
            const symbol = event.chord === true ? opts.chord : event.chord;
            if (symbol)
              part.chord(symbol, event.duration, event.time, {
                octave: opts.octave,
                instrument: opts.instrument,
                velocity: event.velocity,
              });
          } else if (event.pitch !== undefined)
            part.note(event.pitch, event.duration, event.time, {
              instrument: opts.instrument,
              velocity: event.velocity,
            });
        }
      },
    };
    return part;
  }

  return {
    /** Make (or get) a named part: lab.parts.create("drums", { volume: 0.8 }). */
    create(
      name: string,
      options: { volume?: number; instrument?: Instrument } = {},
    ) {
      const existing = parts.get(name);
      if (existing) return existing;
      const part = makePart(name, options);
      parts.set(name, part);
      return part;
    },
    get(name: string) {
      return parts.get(name);
    },
    get all() {
      return [...parts.values()];
    },
    /** Mute or unmute every part (on the next downbeat while running). */
    muteAll(on = true, options: { now?: boolean } = {}) {
      for (const part of parts.values()) part.mute(on, options);
    },
    /** Clear every solo. */
    unsolo(options: { now?: boolean } = {}) {
      for (const part of parts.values()) part.solo(false, options);
    },
  };
}

export type Parts = ReturnType<typeof createParts>;
export type Part = ReturnType<Parts["create"]>;

/** How the band plays: for the whole chart, or for one of its sections (lab.band({ sections })). */
export interface BandStyle {
  /** A named style (see lab.patterns.styles): sets groove, comping and bass together. */
  style?: string;
  /** Drum groove name (see lab.patterns.grooves) or a pattern, or "off". */
  groove?: string | Pattern;
  /** Comping rhythm name (see lab.patterns.comping) or a pattern, or "off". */
  comping?: string | Pattern;
  /**
   * Bass: the style's own line (true or "roots", the default: with feel "strict", root notes on beats 1
   * and 3), a walking line ("walking"), the root on 1 and the fifth below on 3 ("two-beat"), a named
   * line ("pop", "rock", "funk", "bossa", "latin", "reggae", "motown", "ballad", "disco", "boogie",
   * "hip-hop"), or none (false).
   */
  bass?: boolean | BassStyle;
  instrument?: Instrument;
  bassInstrument?: Instrument;
}

export interface BandOptions extends BandStyle {
  /** Chord symbols, one per `barsPerChord` bars, looping. One it can't read ("", "%") is a bar with no chord. */
  chords?: string[];
  barsPerChord?: number;
  /**
   * A chord chart instead of `chords`: text such as "| Dm7 | G7 | C / / A7 |" or a parsed lab.charts
   * chart. Bars can hold several chords; repeats and endings are written out. Loops at the end.
   */
  chart?: string | Chart | null;
  /**
   * The chart you will give the band at the next time through (a new key, say), so the bars before lead into
   * it. Forgotten when the chart or the chords change; without it the same chords are expected again.
   */
  nextChart?: string | Chart | null;
  /**
   * Style changes per chart section, by the names in the chart's [A] marks:
   * { A: { style: "medium swing" }, B: { style: "bossa" } }. A section's settings apply from its
   * first bar until the next section starts; anything a section leaves out comes from the band's own.
   * A chart can name them too ("[B: bossa]"); these win over the chart's. A part turned off on the band
   * (groove or comping "off", bass false) stays off in every section, so a player can take it over.
   */
  sections?: Record<string, BandStyle> | null;
  click?: boolean;
  /** Crash cymbal at the top of each pass through the chords. Default true. */
  crash?: boolean;
  /**
   * "human" (default): the band plays like players: voiced and voice-led chords, a bass line and
   * drum fills in the style, swing, dynamics and timing feel (lab.music). "strict": every part exactly
   * on the grid, chords in root position, as before. If the arranger ever fails, the band plays that
   * bar strictly instead, so a tool never goes silent.
   */
  feel?: "human" | "strict";
  /** How much timing and dynamics feel to use with feel "human": 0 (on the grid) to 1 (default). */
  humanize?: number;
  /**
   * "recorded" (default): with feel "human" in 4/4, a named groove that has a real drummer's bars
   * (rock, pop, ballad, funk, fusion, hip-hop, shuffle, 12/8 blues, gospel, disco, samba) plays them,
   * with the drummer's own timing, ghost notes and fills. "pattern": always the groove as written.
   */
  drummer?: "recorded" | "pattern";
  /**
   * "live" (default): with feel "human", the bass follows the drummer's kick, walking lines and
   * comping rhythms are chosen bar by bar and never twice running, and the band builds from the first
   * time through the chart to the next. "written": one written pattern per bar, as before.
   */
  players?: "live" | "written";
  /** Room reverb on the band with feel "human" (0–1; default the style's, about 0.15–0.25; 0 for dry). */
  room?: number;
}

/** How many bars of a chart the band works out ahead to know which samples it needs first. */
const PREDICT_BARS = 64;
/** The bass players' register (music/bass-lines.ts, music/walking-phrases.ts). */
const BASS_RANGE: [number, number] = [28, 57];
/** How long the band waits for its recorded drummer and guitarist before working out its sounds. */
const RECORDED_WAIT_MS = 2000;

const BASS_VALUES: unknown[] = [
  true,
  false,
  "roots",
  "walking",
  "two-beat",
  "pop",
  "rock",
  "funk",
  "bossa",
  "latin",
  "reggae",
  "motown",
  "ballad",
  "disco",
  "boogie",
  "hip-hop",
];

/**
 * Check a style's names and spell a named style out as its groove, comping and bass, and its chord
 * instrument when it has one and `withInstrument` (the tool hasn't chosen one); anything the settings
 * give themselves wins over the style. Throws a RangeError naming what's unknown. Pure.
 */
export function expandStyle(
  settings: BandStyle,
  label = "band",
  withInstrument = true,
): Omit<BandStyle, "style"> {
  const { style, ...rest } = settings;
  if (style !== undefined && !STYLES[style])
    throw new RangeError(
      `${label}: unknown style "${style}". Use one of: ${Object.keys(STYLES).join(", ")}`,
    );
  if (
    typeof rest.groove === "string" &&
    rest.groove !== "off" &&
    !GROOVES[rest.groove]
  )
    throw new RangeError(
      `${label}: unknown groove "${rest.groove}". Use one of: ${Object.keys(GROOVES).join(", ")}`,
    );
  if (
    typeof rest.comping === "string" &&
    rest.comping !== "off" &&
    !COMPING[rest.comping]
  )
    throw new RangeError(
      `${label}: unknown comping "${rest.comping}". Use one of: ${Object.keys(COMPING).join(", ")}`,
    );
  if (rest.bass !== undefined && !BASS_VALUES.includes(rest.bass))
    throw new RangeError(
      `${label}: bass must be true, false, or one of ${BASS_VALUES.slice(2)
        .map((b) => `"${b}"`)
        .join(", ")}`,
    );
  const named = style ? STYLES[style]! : null;
  const defined = Object.fromEntries(
    Object.entries(rest).filter(([, value]) => value !== undefined),
  ) as Omit<BandStyle, "style">;
  return named
    ? {
        groove: named.groove,
        comping: named.comping,
        bass: named.bass,
        ...(withInstrument && named.instrument
          ? { instrument: named.instrument }
          : {}),
        ...defined,
      }
    : defined;
}

/** The section each played bar of a chart is in (the last [mark] at or before it), or undefined. Pure. */
export function chartSections(chart: Chart): (string | undefined)[] {
  let current: string | undefined;
  return chart.bars.map((bar) => (current = bar.section ?? current));
}

/**
 * A backing band on the clock: chords, bass, drums and click as parts (lab.parts "chords",
 * "bass", "drums", "click"), following a chord list or chart. Returns a handle to change it or stop it.
 */
export function createBand(clock: Clock, parts: Parts, sound: Sound) {
  return function band(initial: BandOptions = {}) {
    type Settings = BandStyle & {
      instrument: Instrument;
      bassInstrument: Instrument;
    };
    let options: Settings & {
      style?: string;
      chords: string[];
      barsPerChord: number;
      chart: Chart | null;
      sections: Record<string, BandStyle> | null;
      click: boolean;
      crash: boolean;
      feel: "human" | "strict";
      humanize: number;
      drummer: "recorded" | "pattern";
      players: "live" | "written";
      room: number | undefined;
    } = {
      chords: ["C"],
      barsPerChord: 1,
      groove: "pop",
      comping: "sustain",
      bass: true,
      click: false,
      instrument: "piano",
      bassInstrument: "electric-bass",
      crash: true,
      chart: null,
      sections: null,
      feel: "human",
      humanize: 1,
      drummer: "recorded",
      players: "live",
      room: undefined,
    };
    let arrangeState: ArrangeState = initialArrangeState();
    /** The chart the tool has said it will set at the next time through (`nextChart`). */
    let nextChart: Chart | null = null;
    /** Bars the arranger failed on: they play strictly (the per-beat bass included). */
    const strictBars = new Set<number>();
    let warned = false;
    // Each section's settings spelled out (style expanded), and the section of each chart bar.
    let sectionSettings: Record<string, BandStyle> = {};
    let barSections: (string | undefined)[] = [];
    let lastBass: number | undefined;
    /** Real drummers' bars by groove name, as they arrive; a groove without any plays its pattern. */
    const recordedGrooves = new Map<string, RecordedGroove>();
    const requestedGrooves = new Set<string>();
    /** Real guitarists' comping by name (see compNameFor), as it arrives. */
    const recordedComps = new Map<string, RecordedComp>();
    const requestedComps = new Set<string>();
    /** Real walking-bass phrases, fetched the first time a walking bass plays. */
    const bassPhrases: { walking?: BassPhrases; twoFeel?: BassPhrases } = {};
    let phrasesRequested = false;
    /** The recorded drummers', guitarists' and bass phrases' files still on their way. */
    const recordedLoading = new Set<Promise<unknown>>();
    const watchRecorded = (loading: Promise<unknown>) => {
      recordedLoading.add(loading);
      const done = () => recordedLoading.delete(loading);
      loading.then(done, done);
    };
    /** The latest request for the band's sounds; an older one still loading stops there. */
    let soundRequest = 0;
    const requestPhrases = () => {
      if (phrasesRequested) return;
      phrasesRequested = true;
      watchRecorded(
        Promise.all([
          loadBassPhrases("walking").then((found) => {
            if (found) bassPhrases.walking = found;
          }),
          loadBassPhrases("two-feel").then((found) => {
            if (found) bassPhrases.twoFeel = found;
          }),
        ]),
      );
    };
    const named = {
      chords: parts.create("chords"),
      bass: parts.create("bass"),
      drums: parts.create("drums"),
      click: parts.create("click"),
    };
    const resolve = (
      value: string | Pattern | undefined,
      library: Record<string, Pattern>,
    ) =>
      value === undefined || value === "off"
        ? null
        : typeof value === "string"
          ? (library[value] ?? null)
          : value;

    /** Whether the tool has named a chord instrument; until it does, a style may bring its own. */
    let instrumentChosen = false;

    function update(next: BandOptions) {
      if (next.instrument !== undefined) instrumentChosen = true;
      const free = !instrumentChosen;
      const own = expandStyle(next, "band", free);
      // A new style without an instrument of its own goes back to the band's default.
      if (free && next.style !== undefined) own.instrument ??= "piano";
      const chords = (next.chords ?? options.chords)
        .map(plainSymbol)
        // One it can't read keeps its place, so the chords after it stay in their own bars.
        .map((symbol) =>
          Chord.get(splitSlash(symbol)[0]).empty ? "" : symbol,
        );
      const chart =
        next.chart === undefined
          ? next.chords === undefined
            ? options.chart
            : null // a list of chords takes over from the chart
          : typeof next.chart === "string"
            ? parseChart(next.chart, { beatsPerBar: clock.meter.beats })
            : next.chart;
      const sections =
        next.sections === undefined ? options.sections : next.sections;
      const expanded: Record<string, BandStyle> = {};
      // Styles the chart writes ("[B: bossa]"), under any the tool gives for the same section.
      for (const section of chart?.sections ?? []) {
        if (section.style && !expanded[section.name])
          expanded[section.name] = {
            ...expandStyle(
              section.style,
              `band: section "${section.name}"`,
              free,
            ),
            // Its name stays: the players' feel and bass line go by it (feelAt, bassStyleOf).
            ...(section.style.style ? { style: section.style.style } : {}),
          };
      }
      for (const [name, settings] of Object.entries(sections ?? {})) {
        if (chart && !chart.sections.some((section) => section.name === name)) {
          const names = [
            ...new Set(chart.sections.map((section) => section.name)),
          ];
          throw new RangeError(
            `band: the chart has no section "${name}"${names.length ? ` (it has ${names.join(", ")})` : " (mark one with [A] at the start of a bar)"}`,
          );
        }
        const fromChart = chart?.sections.find(
          (section) => section.name === name && section.style,
        )?.style;
        const style = settings?.style ?? fromChart?.style;
        expanded[name] = {
          ...expandStyle(
            {
              ...(fromChart ? expandStyle(fromChart, "band", free) : {}),
              ...expandStyle(settings ?? {}, `band: section "${name}"`, free),
            },
            `band: section "${name}"`,
            free,
          ),
          ...(style ? { style } : {}),
        };
      }
      options = {
        ...options,
        ...own,
        ...(next.style !== undefined ? { style: next.style } : {}),
        ...(next.barsPerChord !== undefined
          ? { barsPerChord: Math.max(1, Math.floor(next.barsPerChord)) }
          : {}),
        ...(next.click !== undefined ? { click: next.click } : {}),
        ...(next.crash !== undefined ? { crash: next.crash } : {}),
        ...(next.feel !== undefined
          ? {
              feel:
                next.feel === "strict"
                  ? ("strict" as const)
                  : ("human" as const),
            }
          : {}),
        ...(next.humanize !== undefined && Number.isFinite(next.humanize)
          ? { humanize: Math.min(1, Math.max(0, next.humanize)) }
          : {}),
        ...(next.drummer !== undefined
          ? {
              drummer:
                next.drummer === "pattern"
                  ? ("pattern" as const)
                  : ("recorded" as const),
            }
          : {}),
        ...(next.players !== undefined
          ? {
              players:
                next.players === "written"
                  ? ("written" as const)
                  : ("live" as const),
            }
          : {}),
        ...(next.room !== undefined && Number.isFinite(next.room)
          ? { room: Math.min(1, Math.max(0, next.room)) }
          : {}),
        chords: chords.some(Boolean) ? chords : ["C"],
        chart,
        sections: sections ?? null,
      };
      sectionSettings = expanded;
      barSections = chart ? chartSections(chart) : [];
      const all = [options, ...Object.values(expanded)];
      if (
        all.some(
          (settings) =>
            settings.groove !== undefined && settings.groove !== "off",
        )
      )
        void sound.load("drums");
      // Fetch the walking-bass phrases up front for a style that walks, so its first bar has them.
      if (
        options.players !== "written" &&
        (options.style ? STYLES[options.style]?.bass === "walking" : false)
      )
        requestPhrases();
      for (const settings of all) {
        const name = settings.groove;
        if (typeof name !== "string" || name === "off") continue;
        const comp = compNameFor(name, settings.instrument);
        if (comp && !requestedComps.has(comp)) {
          requestedComps.add(comp);
          watchRecorded(
            loadRecordedComp(comp).then((found) => {
              if (found) recordedComps.set(comp, found);
              else requestedComps.delete(comp);
            }),
          );
        }
        if (requestedGrooves.has(name)) continue;
        requestedGrooves.add(name);
        watchRecorded(
          loadRecordedGroove(name).then((found) => {
            if (found) recordedGrooves.set(name, found);
            else requestedGrooves.delete(name);
          }),
        );
      }
      requestSounds([
        ...new Set(
          all
            .flatMap((settings) => [
              settings.instrument,
              settings.bassInstrument,
            ])
            .filter((x): x is Instrument => Boolean(x)),
        ),
      ]);
    }
    update(initial);
    const expectNext = (chart: BandOptions["nextChart"]) => {
      if (chart !== undefined)
        nextChart =
          typeof chart === "string"
            ? parseChart(chart, { beatsPerBar: clock.meter.beats })
            : chart;
    };
    expectNext(initial.nextChart);

    const barIndex = (bar: number, chart = options.chart) => {
      const length = chart ? chart.bars.length : 1;
      return ((Math.floor(Math.max(0, bar)) % length) + length) % length;
    };
    /** The chart section a bar is in, or undefined. */
    const sectionAt = (bar: number) =>
      options.chart ? barSections[barIndex(bar)] : undefined;
    /** What the band plays in a bar: its own settings, with the bar's section's on top. */
    const settingsAt = (bar: number): Settings => {
      const section = sectionAt(bar);
      if (!section || !sectionSettings[section]) return options;
      const merged = { ...options, ...sectionSettings[section] } as Settings;
      // A part the player took over (turned off on the band) stays off in every section.
      if (options.groove === "off") merged.groove = "off";
      if (options.comping === "off") merged.comping = "off";
      if (options.bass === false) merged.bass = false;
      return merged;
    };
    /** The chord at a bar (and beat, for charts with several chords in a bar); "" for no chord. */
    const chordAt = (bar: number, beat = 0) =>
      options.chart
        ? options.chart.chordAt(Math.max(0, bar), beat)
        : options.chords[
            Math.floor(Math.max(0, bar) / options.barsPerChord) %
              options.chords.length
          ]!;
    /** The beats a chart bar is written in: its own time signature's. */
    const writtenBeats = (chart: Chart, bar: number) =>
      chart.meterAt(barIndex(bar, chart)).beats;
    /** The chord segments of a bar, scaled to the bar's beats when the clock isn't in the bar's own meter. */
    const segments = (bar: number, beats: number, chart = options.chart) => {
      if (!chart) return [{ symbol: chordAt(bar), beat: 0, beats }];
      const scale = beats / writtenBeats(chart, bar);
      return chart.bars[barIndex(bar, chart)]!.chords.map((c) => ({
        symbol: c.symbol,
        beat: c.beat * scale,
        beats: c.beats * scale,
      }));
    };
    /** The chord at a beat of a bar with `beats` beats (chart bars are written in their own meter). */
    const chordAtBeat = (
      bar: number,
      beat: number,
      beats: number,
      chart = options.chart,
    ) =>
      chart
        ? chart.chordAt(
            Math.max(0, bar),
            (beat * writtenBeats(chart, bar)) / beats,
          )
        : chordAt(bar, beat);
    const passBars = () =>
      options.chart
        ? options.chart.bars.length
        : options.chords.length * options.barsPerChord;
    /** Where the clock's loop starts and ends, or null when it isn't looping. */
    const loopEdges = () =>
      passEdges(
        (clock as Partial<Clock>).range,
        (bar) => (clock as Partial<Clock>).meterAt?.(bar) ?? clock.meter,
      );
    /** The beat a loop ends before inside this bar, or Infinity when the bar is played to its end. */
    const cutAt = (bar: number) => {
      const to = loopEdges()?.to;
      return to && to.bar === bar && to.beat > 0 ? to.beat : Infinity;
    };
    /**
     * What is played after a bar, up to `count` bars on: the chart's next bars, or from the last bar of a loop
     * its first one again; in the chart the tool has said comes next, once this time through is over. Fewer when
     * the loop's last pass ends. `beat` is where in the bar play comes in.
     */
    function following(bar: number, pass: number, count: number) {
      const loop = loopEdges();
      const passes = Math.floor(clock.range?.repeat ?? Infinity);
      const last = loop ? loop.to.bar - (loop.to.beat > 0 ? 0 : 1) : Infinity;
      const out: { bar: number; beat: number; chart: Chart | null }[] = [];
      let chart = options.chart;
      for (let at = bar, time = pass; out.length < count; ) {
        const wraps = at >= last;
        if (wraps && (time += 1) >= passes) break;
        at = wraps ? loop!.from.bar : at + 1;
        if (wraps || (!loop && at % passBars() === 0))
          chart = nextChart ?? options.chart;
        out.push({ bar: at, beat: wraps ? loop!.from.beat : 0, chart });
      }
      return out;
    }
    /** The chord after a bar, as `following` finds it; "" when play ends there. */
    const chordAfter = (bar: number, pass: number, beats: number) => {
      const [next] = following(bar, pass, 1);
      return next ? chordAtBeat(next.bar, next.beat, beats, next.chart) : "";
    };
    /** The feel for a bar: its style's (its section's, or the band's) when it plays that groove, else one from the groove. */
    const feelAt = (settings: Settings): Feel => {
      const style = settings.style ? STYLES[settings.style] : undefined;
      const groove =
        typeof settings.groove === "string" ? settings.groove : undefined;
      return style && (groove === undefined || style.groove === groove)
        ? feelFor(settings.style, groove)
        : feelFor(undefined, groove);
    };
    /** The bass line: the feel's own for true, "roots" or the style's own bass; anything else as named. */
    const bassStyleOf = (
      { bass, style }: Settings,
      feel: Feel,
    ): BassStyle | false => {
      if (bass === false || bass === undefined) return false;
      const styleBass = style ? STYLES[style]?.bass : undefined;
      return bass === true || bass === "roots" || bass === styleBass
        ? feel.bass
        : bass;
    };

    /** What the arranger is given for a bar with feel "human": the chords around it, the style, the form. */
    function arrangeInput(
      bar: number,
      beats: number,
      bpm: number,
      settings: Settings,
      feel: Feel,
      pass = 0,
    ): ArrangeBarInput {
      const groove = resolve(settings.groove, GROOVES);
      const comping = resolve(settings.comping, COMPING);
      const symbol = chordAtBeat(bar, 0, beats);
      const sectionStart = Boolean(
        options.chart &&
        bar > 0 &&
        options.chart.bars[barIndex(bar)]!.section !== undefined &&
        sectionAt(bar) !== sectionAt(bar - 1),
      );
      // Whole bars only: a recorded phrase can't come in or stop inside one.
      const ahead = following(bar, pass, 4);
      const cut = ahead.findIndex((a) => a.beat > 0 || cutAt(a.bar) < beats);
      const whole = cut < 0 ? ahead : ahead.slice(0, cut);
      const clockSwing = (clock as { swing?: number }).swing;
      const bass =
        symbol || segments(bar, beats).some((s) => s.symbol)
          ? bassStyleOf(settings, feel)
          : false;
      return {
        bar,
        beats,
        feel,
        // N.C. stays in, as a segment with no chord: the players rest through it.
        segments: segments(bar, beats),
        next: chordAfter(bar, pass, beats),
        swing:
          typeof clockSwing === "number" && clockSwing > 0
            ? clockSwing
            : undefined,
        groove,
        recorded:
          options.drummer !== "pattern" && typeof settings.groove === "string"
            ? recordedGrooves.get(settings.groove)
            : undefined,
        comping,
        recordedComp:
          typeof settings.groove === "string"
            ? recordedComps.get(
                compNameFor(settings.groove, settings.instrument) ?? "",
              )
            : undefined,
        compGuitar: Boolean(settings.instrument?.includes("guitar")),
        compingName:
          typeof settings.comping === "string" ? settings.comping : undefined,
        bass,
        bassPhrases: options.players !== "written" ? bassPhrases : undefined,
        upcoming: whole.map((a) => segments(a.bar, beats, a.chart)),
        upcomingBars: whole.map((a) => a.bar),
        crash: Boolean(
          options.crash && groove && (bar % passBars() === 0 || sectionStart),
        ),
        humanize: options.humanize,
        bpm,
        form: {
          index: bar % passBars(),
          length: passBars(),
          // A short vamp counts its passes in eight-bar blocks, so the band doesn't peak at once.
          pass: Math.floor(bar / Math.max(8, passBars())),
        },
        players: options.players !== "written",
      };
    }

    /**
     * The sounds the band plays the first time through (up to PREDICT_BARS bars), worked out by
     * arranging those bars ahead with the same arranger, so only those samples need loading before
     * play: the notes by instrument, and the drums. Null with feel "strict" (it plays whole voicings).
     */
    function predictSounds(): {
      notes: Map<Instrument, Set<number>>;
      drums: Set<Drum>;
      ranges: Map<Instrument, [number, number]>;
    } | null {
      if (options.feel !== "human") return null;
      const notes = new Map<Instrument, Set<number>>();
      const ranges = new Map<Instrument, [number, number]>();
      const drums = new Set<Drum>();
      const add = (instrument: Instrument, midi: number) => {
        let set = notes.get(instrument);
        if (!set) notes.set(instrument, (set = new Set()));
        set.add(midi);
      };
      const widen = (instrument: Instrument, [low, high]: [number, number]) => {
        const now = ranges.get(instrument);
        ranges.set(
          instrument,
          now ? [Math.min(now[0], low), Math.max(now[1], high)] : [low, high],
        );
      };
      const beats = clock.meter.beats;
      const bpm = clock.bpm * (clock.meter.unit / 4);
      let state = initialArrangeState();
      const bars = Math.min(passBars(), PREDICT_BARS);
      for (let bar = 0; bar < bars; bar += 1) {
        const settings = settingsAt(bar);
        const feel = feelAt(settings);
        widen(settings.instrument, feel.compRange);
        widen(settings.bassInstrument, BASS_RANGE);
        const result = arrangeBar(
          arrangeInput(bar, beats, bpm, settings, feel),
          state,
        );
        state = result.state;
        for (const event of result.events) {
          if (event.role === "drums" && event.drum)
            drums.add(event.drum as Drum);
          else if (event.role === "bass" && event.notes?.length)
            add(settings.bassInstrument, event.notes[0]!);
          else if (event.role === "comp")
            for (const midi of event.notes ?? [])
              add(settings.instrument, midi);
        }
      }
      return { notes, drums, ranges };
    }

    /**
     * Load what the band plays the first time through before play starts (lab.clock.start waits,
     * behind the play button's loading cue), then the rest of its players' registers quietly.
     * A band that can't be worked out ahead loads its instruments whole, as before.
     */
    function requestSounds(instruments: Instrument[]) {
      const request = ++soundRequest;
      const internal = (sound as { [SOUND_INTERNAL]?: SoundInternal })[
        SOUND_INTERNAL
      ];
      const whole = () => void sound.load(...instruments);
      if (!internal || options.feel !== "human") return whole();
      const work = (async () => {
        // The real drummer's and guitarist's bars decide which drums and notes play: wait for them
        // (small files), but not for long.
        await Promise.race([
          Promise.allSettled([...recordedLoading]),
          new Promise((done) => globalThis.setTimeout(done, RECORDED_WAIT_MS)),
        ]);
        if (request !== soundRequest) return;
        let predicted: ReturnType<typeof predictSounds>;
        try {
          predicted = predictSounds();
        } catch {
          predicted = null;
        }
        if (!predicted) return whole();
        await Promise.all([
          ...[...predicted.notes].map(([instrument, midis]) =>
            sound.loadNotes(instrument, [...midis]),
          ),
          ...(predicted.drums.size
            ? [sound.loadDrums([...predicted.drums])]
            : []),
        ]);
        if (request !== soundRequest) return;
        // Later passes (another key, a fill, a new voicing) stay in the same registers, and the
        // drummers' fills use their kits' other drums.
        for (const [instrument, [low, high]] of predicted.ranges)
          internal.prefetch(
            instrument,
            Array.from({ length: high - low + 1 }, (_, i) => low + i),
          );
        const kit = new Set<Drum>();
        for (const groove of recordedGrooves.values())
          for (const bar of [
            ...groove.bars,
            ...groove.fills.short,
            ...groove.fills.long,
          ])
            for (const hit of bar) kit.add(hit.drum as Drum);
        if (kit.size) internal.prefetchDrums([...kit]);
      })();
      internal.track(work);
    }

    /** Whether the tool set the band's effects itself (then the room is left to it). */
    let ownEffects = false;
    /** The overdrive the drive bus was last set to (it is built the first time a style asks). */
    let driveSet = 0;
    /** And the room it was set in. */
    let driveRoom = 0;
    /**
     * The bus a driven guitar plays through ("band-drive": overdrive, a speaker's top end rolled off,
     * and the band's room), or none: no drive in the feel, not an electric guitar, or the tool set the
     * band's or the chords' effects itself.
     */
    function driveBus(feel: Feel, instrument: Instrument): string | undefined {
      if (!(feel.drive > 0) || instrument !== "electric-guitar") return;
      if (ownEffects) return;
      try {
        const own = named.chords.effects();
        if (own.eq || own.reverb || own.delay || own.drive) return;
        const room = options.room ?? feel.room;
        if (driveSet !== feel.drive || driveRoom !== room) {
          sound.effects("band-drive", {
            drive: feel.drive,
            eq: { low: -9, mid: -4, high: -15 },
            reverb: room,
          });
          driveSet = feel.drive;
          driveRoom = room;
        }
        return "band-drive";
      } catch {
        // No effects (a test double): the guitar plays clean.
        return;
      }
    }

    /** Play one arranged bar starting at `time`. */
    function playArranged(
      events: ArrangedEvent[],
      time: number,
      perBeat: number,
      settings: Settings,
      feel?: Feel,
    ) {
      const bus = feel ? driveBus(feel, settings.instrument) : undefined;
      const routed = bus ? { bus } : {};
      for (const event of events) {
        const due = time + event.beat * perBeat;
        const at = due + event.nudge;
        written = due;
        const seconds = Math.max(0.05, event.duration * perBeat);
        if (event.role === "drums" && event.drum) {
          named.drums.drum(event.drum as Drum, at, {
            velocity: event.velocity,
          });
        } else if (event.role === "bass" && event.notes?.length) {
          named.bass.note(event.notes[0]!, seconds, at, {
            instrument: settings.bassInstrument,
            velocity: event.velocity,
            ...(event.muted ? { muted: true } : {}),
          });
        } else if (event.role === "comp" && event.notes?.length) {
          const notes = [...event.notes].sort((a, b) => a - b);
          const spread = event.strum ?? 0;
          const step =
            notes.length > 1 ? Math.abs(spread) / (notes.length - 1) : 0;
          const top = notes.at(-1);
          // An up strum starts from the top string.
          if (spread < 0) notes.reverse();
          if (step <= 0)
            named.chords.notes(notes, seconds, at, {
              instrument: settings.instrument,
              velocity: event.velocity,
              ...routed,
            });
          // A strum or a rolled chord: low to high, the top note a touch louder (it carries the line).
          else
            notes.forEach((midi, i) =>
              named.chords.note(midi, seconds - i * step, at + i * step, {
                instrument: settings.instrument,
                ...routed,
                velocity: Math.min(
                  1,
                  event.velocity * (midi === top ? 1.08 : 0.95),
                ),
              }),
            );
        }
      }
    }

    /** Forget what the last bar led to: the chord it pushed, its bass phrase. What plays next may not be it. */
    const startAfresh = () => {
      arrangeState = {
        ...arrangeState,
        pushed: "",
        walkPlan: undefined,
        lastChord: undefined,
      };
    };
    // A pause drops what was queued, a pushed chord too.
    const offStop = (clock as Partial<Clock>).on?.("stop", startAfresh);

    const handle = (info: BeatInfo) => {
      const { time, bar, beat, isDownbeat, pass } = info;
      // Play pressed, or a jump.
      if (info.passStart && !pass) startAfresh();
      // A loop can start or end inside a bar: only that part of it is played.
      const opens = isDownbeat || info.passStart;
      const from = opens ? beat : 0;
      const to = opens ? cutAt(bar) : Infinity;
      const { beats, unit } = info.meter ?? clock.meter;
      // The clock's tempo counts quarter notes; a bar's beats are the meter's own (eighths in 6/8).
      const bpm = info.bpm * (unit / 4);
      const settings = settingsAt(bar);
      const groove = resolve(settings.groove, GROOVES);
      const comping = resolve(settings.comping, COMPING);
      const symbol = chordAtBeat(bar, beat, beats);
      const perBeat = 60 / bpm;
      if (opens && options.feel === "human") {
        strictBars.delete(bar - 2);
        strictBars.delete(bar);
        try {
          const feel = feelAt(settings);
          const input = arrangeInput(bar, beats, bpm, settings, feel, pass);
          if (input.bass === "walking" && options.players !== "written")
            requestPhrases();
          const result = arrangeBar(input, arrangeState);
          arrangeState = result.state;
          let { events } = result;
          if (from > 0 || to < beats) {
            events = clipBar(events, from, to);
            // The chord it would have pushed is after the cut.
            if (to < beats) arrangeState = { ...arrangeState, pushed: "" };
          }
          try {
            playArranged(
              events,
              time - from * perBeat,
              perBeat,
              settings,
              feel,
            );
          } finally {
            written = null;
          }
          if (options.click)
            named.click.click(time, { accent: beat === 0, volume: 0.5 });
          return;
        } catch (error) {
          // The arranger is a nice-to-have: if it fails, this bar plays the plain way.
          if (!warned) {
            warned = true;
            console.warn(
              "lab.band: the arranger failed; playing plainly instead.",
              error,
            );
          }
          strictBars.add(bar);
          arrangeState = initialArrangeState();
        }
      } else if (options.feel === "human" && !strictBars.has(bar)) {
        if (options.click)
          named.click.click(time, { accent: beat === 0, volume: 0.5 });
        return;
      }
      if (opens) {
        const end = Math.min(beats, to);
        if (groove) {
          const drums = fitBar(groove, beats);
          named.drums.play(
            from > 0 || end < beats ? drums.slice(from, end) : drums,
            time,
            bpm,
          );
        }
        if (comping) {
          const rhythm = fitBar(comping, beats);
          for (const segment of segments(bar, beats)) {
            if (!segment.symbol) continue;
            const starts = Math.max(from, segment.beat);
            const stops = Math.min(end, segment.beat + segment.beats);
            if (stops <= starts + 1e-9) continue;
            const own = rhythm.slice(starts, stops);
            named.chords.play(
              // A rhythm with nothing under this chord (one held for the bar) starts again for it.
              own.events.length ? own : rhythm.slice(0, stops - starts),
              time + (starts - from) * perBeat,
              bpm,
              { chord: segment.symbol, instrument: settings.instrument },
            );
          }
        }
        // A crash at the top of each pass, and where a section changes the style.
        const sectionStart =
          options.chart &&
          bar > 0 &&
          options.chart.bars[barIndex(bar)]!.section !== undefined &&
          sectionAt(bar) !== sectionAt(bar - 1);
        if (
          isDownbeat &&
          options.crash &&
          groove &&
          (bar % passBars() === 0 || sectionStart)
        )
          named.drums.drum("crash", time, { velocity: 0.5 });
      }
      if (settings.bass === "walking" && symbol) {
        // One note a beat, worked out per chord: root, a way through, then an approach to the next chord.
        const segment = segments(bar, beats).findLast(
          (s) => s.beat <= beat + 1e-9,
        );
        if (segment && segment.symbol) {
          const into = Math.round(beat - segment.beat);
          const after =
            segment.beat + segment.beats < beats - 1e-9
              ? chordAtBeat(bar, segment.beat + segment.beats, beats)
              : chordAfter(bar, pass, beats);
          const line = walkingBass(segment.symbol, after || segment.symbol, {
            beats: Math.max(1, Math.round(segment.beats)),
            previous: lastBass,
            bar,
          });
          const note = line[into];
          if (note !== undefined) {
            if (into === line.length - 1) lastBass = note;
            named.bass.note(note, perBeat, time, {
              instrument: settings.bassInstrument,
              velocity: into === 0 ? 0.8 : 0.65,
            });
          }
        }
      } else if (
        settings.bass &&
        symbol &&
        (opens || (beats >= 4 && beat % 2 === 0))
      ) {
        const chord = Chord.get(splitSlash(symbol)[0]);
        const root = splitSlash(symbol)[1] ?? chord.tonic!;
        const rootMidi = Note.midi(`${root}2`) ?? 36;
        // "two-beat" answers the root with the fifth below (above when that's too low).
        const note =
          settings.bass === "two-beat" && beat % 4 === 2
            ? answerBelow(symbol, rootMidi, 28)
            : rootMidi;
        named.bass.note(note, perBeat, time, {
          instrument: settings.bassInstrument,
          velocity: beat === 0 ? 0.8 : 0.6,
        });
      }
      if (options.click)
        named.click.click(time, { accent: beat === 0, volume: 0.5 });
    };
    let cancel: (() => void) | null = clock.onBeat(handle);

    /** A little room on the band with feel "human", unless the tool set its own effects. */
    function applyRoom() {
      if (ownEffects) return;
      try {
        const room =
          options.feel === "human"
            ? (options.room ?? feelAt(settingsAt(0)).room)
            : 0;
        const before = sound.effects("band");
        if (!room && !before.reverb) return;
        const now = sound.effects("band", { reverb: room });
        if (now.reverb)
          for (const part of [named.chords, named.bass, named.drums])
            part.bus ??= "band";
      } catch {
        // No effects (an offline render or a test double): the band plays dry.
      }
    }
    applyRoom();

    return {
      parts: named,
      /** Change chords, chart, style, sections, groove, comping, bass, click, feel or sounds; takes effect from the next bar (the next beat with feel "strict"). */
      set({ nextChart: ahead, ...next }: BandOptions) {
        // Only what comes next: nothing of what plays now to work out again.
        if (Object.keys(next).length || ahead === undefined) update(next);
        if (next.chart !== undefined || next.chords !== undefined)
          nextChart = null;
        expectNext(ahead);
        if (
          next.feel !== undefined ||
          next.room !== undefined ||
          next.style !== undefined
        )
          applyRoom();
      },
      /** The chord playing at a bar. */
      chordAt,
      /** The chart section a bar is in (undefined without a chart or before its first [mark]). */
      sectionAt,
      /** What the band plays at a bar: { groove, comping, bass, instrument, bassInstrument }, its section's style applied. */
      styleAt(bar: number) {
        const { groove, comping, bass, instrument, bassInstrument } =
          settingsAt(bar);
        return { groove, comping, bass, instrument, bassInstrument };
      },
      get options() {
        return { ...options };
      },
      /**
       * Effects on the whole band (chords, bass and drums share one chain; the click stays dry), as
       * part.effects: band.effects({ reverb: 0.25, eq: { high: -3 } }). A band part given effects of
       * its own (band.parts.bass.effects(...)) uses those instead.
       */
      effects(settings?: EffectsInput): Effects {
        if (settings === undefined) return sound.effects("band");
        ownEffects = true;
        const now = sound.effects("band", settings);
        if (now.eq || now.reverb || now.delay || now.drive) {
          for (const part of [named.chords, named.bass, named.drums])
            part.bus ??= "band";
        }
        return now;
      },
      /** Stop the band for good (the clock keeps running). */
      remove() {
        offStop?.();
        cancel?.();
        cancel = null;
      },
    };
  };
}

export type Band = ReturnType<ReturnType<typeof createBand>>;
