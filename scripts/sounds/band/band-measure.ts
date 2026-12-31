/**
 * How the band's bass and comping parts measure up, without listening: plays charts through the
 * arranger (packages/sdk/src/music/arrange.ts) with the written parts and with the live players, and
 * prints numbers to compare with what real players do (FiloBass, Riley and Dixon 2023: the root on
 * 68% of chord changes, 63% of walking bars four plain quarter notes, 47.5% of moves by step).
 *
 *   npx tsx scripts/sounds/band/band-measure.ts            the table
 *   npx tsx scripts/sounds/band/band-measure.ts --tab funk  also print 8 bars of that style's bass as text
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  arrangeBar,
  initialArrangeState,
  type ArrangedEvent,
} from "../../../packages/sdk/src/music/arrange";
import { feelFor } from "../../../packages/sdk/src/music/feel";
import {
  grooveSlug,
  parseRecordedGroove,
} from "../../../packages/sdk/src/music/drums/recorded";
import {
  compNameFor,
  parseRecordedComp,
} from "../../../packages/sdk/src/music/comping/recorded-comp";
import { COMPING, GROOVES, STYLES } from "../../../packages/sdk/src/music/patterns";
import { parseBassPhrases } from "../../../packages/sdk/src/music/bass/walking-phrases";
import { Chord, Note } from "tonal";

const SOUNDS = resolve("apps/sandbox/public/sounds/ms-basic");
const times = <T>(items: T[], n: number) =>
  Array.from({ length: n }, () => items).flat();
const BLUES = [
  "C7",
  "F7",
  "C7",
  "C7",
  "F7",
  "F7",
  "C7",
  "C7",
  "G7",
  "F7",
  "C7",
  "G7",
];

const JOBS: {
  style: string;
  chords: string[];
  bpm: number;
  guitar?: boolean;
}[] = [
  {
    style: "medium swing",
    chords: times(["Dm7", "G7", "Cmaj7", "A7"], 6),
    bpm: 132,
  },
  { style: "medium swing", chords: times(BLUES, 2), bpm: 200 },
  { style: "blues", chords: times(BLUES, 2), bpm: 96 },
  { style: "funk", chords: times(["Cm7", "Cm7", "F7", "F7"], 6), bpm: 100 },
  { style: "pop", chords: times(["C", "G", "Am", "F"], 6), bpm: 104 },
  {
    style: "rock",
    chords: times(["A", "D", "E", "D"], 6),
    bpm: 120,
    guitar: true,
  },
  { style: "ballad", chords: times(["C", "Am", "F", "G"], 6), bpm: 70 },
  {
    style: "bossa",
    chords: times(["Dm7", "G7", "Cmaj7", "Cmaj7"], 6),
    bpm: 130,
    guitar: true,
  },
  { style: "hip-hop", chords: times(["Am7", "Am7", "Dm7", "E7"], 6), bpm: 88 },
];

const json = (path: string) =>
  existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as unknown) : null;
const rootOf = (symbol: string) => Note.chroma(Chord.get(symbol).tonic ?? "C");

function play(job: (typeof JOBS)[number], players: boolean) {
  const style = STYLES[job.style]!;
  const groove = typeof style.groove === "string" ? style.groove : job.style;
  const feel = feelFor(job.style, groove);
  const recorded = parseRecordedGroove(
    json(resolve(SOUNDS, "grooves", `${grooveSlug(groove)}.json`)),
  );
  const comp =
    players && job.guitar
      ? parseRecordedComp(
          json(
            resolve(
              SOUNDS,
              "comping",
              `${compNameFor(groove, "electric-guitar")}.json`,
            ),
          ),
        )
      : null;
  const phrases =
    players && feel.bass === "walking"
      ? {
          walking: parseBassPhrases(
            json(resolve(SOUNDS, "bass-phrases", "walking.json")),
          ),
          twoFeel: parseBassPhrases(
            json(resolve(SOUNDS, "bass-phrases", "two-feel.json")),
          ),
        }
      : undefined;
  let state = initialArrangeState();
  const bars: ArrangedEvent[][] = [];
  job.chords.forEach((symbol, bar) => {
    const result = arrangeBar(
      {
        bar,
        beats: 4,
        feel,
        segments: [{ symbol, beat: 0, beats: 4 }],
        next: job.chords[(bar + 1) % job.chords.length]!,
        groove: GROOVES[groove] ?? null,
        recorded,
        recordedComp: comp,
        compGuitar: Boolean(job.guitar),
        comping: COMPING[style.comping as string] ?? null,
        compingName: style.comping as string,
        bass: feel.bass,
        bpm: job.bpm,
        bassPhrases: phrases,
        upcoming: [1, 2, 3].map((k) => [
          {
            symbol: job.chords[(bar + k) % job.chords.length]!,
            beat: 0,
            beats: 4,
          },
        ]),
        form: { index: bar % 12, length: 12, pass: Math.floor(bar / 12) },
        players,
        seed: "measure",
      },
      state,
    );
    state = result.state;
    bars.push(result.events);
  });
  return { bars, recorded: Boolean(recorded), comp: Boolean(comp) };
}

const signature = (events: ArrangedEvent[], role: string) =>
  events
    .filter((e) => e.role === role)
    .map((e) => `${Math.round(e.beat * 4)}:${(e.notes ?? []).join(".")}`)
    .join(" ");
const rhythm = (events: ArrangedEvent[], role: string) =>
  events
    .filter((e) => e.role === role)
    .map((e) => Math.round(e.beat * 4))
    .join(" ");

function measure(job: (typeof JOBS)[number], players: boolean) {
  const { bars, recorded, comp } = play(job, players);
  let changes = 0;
  let rootOnChange = 0;
  let quarters = 0;
  let moves = 0;
  let steps = 0;
  let repeats = 0;
  let compRepeats = 0;
  let onKick = 0;
  let bassNotes = 0;
  let previous: number | undefined;
  bars.forEach((events, bar) => {
    const bass = events.filter((e) => e.role === "bass" && !e.muted);
    const first = bass[0];
    const changed = bar === 0 || job.chords[bar] !== job.chords[bar - 1];
    if (changed) {
      changes++;
      if (first && first.notes![0]! % 12 === rootOf(job.chords[bar]!))
        rootOnChange++;
    }
    if (bass.length === 4 && bass.every((e, i) => Math.abs(e.beat - i) < 0.2))
      quarters++;
    for (const e of bass) {
      const midi = e.notes![0]!;
      if (previous !== undefined && midi !== previous) {
        moves++;
        if (Math.abs(midi - previous) <= 2) steps++;
      }
      previous = midi;
      bassNotes++;
      if (
        events.some(
          (d) =>
            d.role === "drums" &&
            d.drum === "kick" &&
            Math.abs(d.beat + d.nudge - (e.beat + e.nudge)) < 0.06,
        )
      )
        onKick++;
    }
    const before = bars.slice(Math.max(0, bar - 7), bar);
    // The same notes in the same rhythm over the same chord, within the last 8 bars.
    if (
      before.some(
        (b, i) =>
          job.chords[Math.max(0, bar - 7) + i] === job.chords[bar] &&
          signature(b, "bass") === signature(events, "bass"),
      )
    )
      repeats++;
    if (
      before.slice(-2).some((b) => rhythm(b, "comp") === rhythm(events, "comp"))
    )
      compRepeats++;
  });
  const pct = (a: number, b: number) =>
    b ? `${Math.round((100 * a) / b)}%`.padStart(4) : "   -";
  return (
    `${job.style.padEnd(13)} ${String(job.bpm).padStart(3)}  ${players ? "live   " : "written"}` +
    `  ${recorded ? "real drums" : "pattern   "} ${comp ? "real comp" : "         "}` +
    `  root@change ${pct(rootOnChange, changes)}  quarter bars ${pct(quarters, bars.length)}` +
    `  steps ${pct(steps, moves)}  bass on kick ${pct(onKick, bassNotes)}` +
    `  bass bar repeated ${pct(repeats, bars.length)}  comp rhythm repeated ${pct(compRepeats, bars.length)}`
  );
}

/** First bar --tab prints (FROM=12 npx tsx ... to see the second pass). */
const FROM = Number(process.env.FROM ?? 0);

function tab(style: string) {
  const job = JOBS.find((j) => j.style === style);
  if (!job) return;
  for (const players of [false, true]) {
    console.log(
      `\n${style}, ${players ? "live" : "written"}: K kick, bass note names, c chord`,
    );
    play(job, players)
      .bars.slice(FROM, FROM + 8)
      .forEach((events, bar) => {
        const row = (pick: (e: ArrangedEvent) => string | null) => {
          const cells = Array.from({ length: 16 }, () => "  .");
          for (const e of events) {
            const mark = pick(e);
            const at = Math.round(e.beat * 4);
            if (mark && at >= 0 && at < 16) cells[at] = mark.padStart(3);
          }
          return cells.join("");
        };
        console.log(
          `${String(bar + 1).padStart(2)} ${job.chords[FROM + bar]!.padEnd(6)} K ${row((e) => (e.drum === "kick" ? "K" : null))}`,
        );
        console.log(
          `          B ${row((e) => (e.role === "bass" ? (e.muted ? "x" : Note.fromMidi(e.notes![0]!)) : null))}`,
        );
        console.log(
          `          C ${row((e) => (e.role === "comp" ? `c${e.notes!.length}` : null))}`,
        );
      });
  }
}

for (const job of JOBS) {
  console.log(measure(job, false));
  console.log(measure(job, true));
}
const at = process.argv.indexOf("--tab");
if (at > 0) tab(process.argv[at + 1] ?? "");
