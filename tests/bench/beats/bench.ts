/**
 * Beat This! (CPJKU, MIT) against the app's own beat finding, on the benches that exist (E30.2 in
 * docs/human-tasks.md: measured only, nothing ships). README.md beside this file: how to run, what came out.
 *
 *   npx tsx tests/bench/beats/bench.ts jobs      # renders the songs, writes jobs.json for run_models.py
 *   python -I tests/bench/guitarset/run_models.py beat-this-final0 <jobs.json> <beats>/beat-this-final0
 *   npx tsx tests/bench/beats/bench.ts report    # the tables: report.md beside this file
 *
 * Material: the four full scores (tests/bench/roundtrip/band.ts) and the eight songs (tests/bench/song), each
 * unseparated, clean and through `room` (a person's timing, a room, noise: tests/bench/realism), and the 24
 * GuitarSet clips (one guitar, real recordings). Makes no sound.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ChordAnalysis } from "@practice-lab/protocol";
import { analyseChords } from "../../../apps/web/src/sandbox/chord-features";
import { SAMPLE_RATE } from "../../../apps/web/src/sandbox/transcribe";
import { songMap, type SongMap } from "../../../packages/sdk/src/song/form";
import { resample } from "../chords/recording-path";
import { hear as hearGuitar, manifest, withGrid } from "../guitarset/bench";
import { audioPath, haveAudio, readTruth } from "../guitarset/clips";
import { renderRealSong } from "../realism/song";
import {
  BAND_PIECES,
  gradeBand,
  hearBand,
  renderBand,
  writeBand,
  writeFixed,
  type BandHeard,
  type Grade,
  type Source,
} from "../roundtrip/band";
import { tempoVerdict } from "../roundtrip/metrics";
import { fMeasure } from "../song/score";
import { renderSong } from "../song/render";
import { SONGS } from "../song/songs";
import { CACHE, RATE, readWav } from "../tuner/samples";

const OUT = join(CACHE, "beats");
const MODELS = ["beat-this-final0", "beat-this-small0"] as const;
const GRADES = ["clean", "room"] as const;

interface Item {
  id: string;
  set: string;
  wav: string;
  beats: readonly number[];
  downbeats: readonly number[];
  tempo: number;
  perBar: number;
}
interface Beats {
  beats: number[];
  downbeats: number[];
}

/** Every recording with its true beats; rendered when it isn't cached. */
function items(): Item[] {
  const list: Item[] = [];
  for (const grade of GRADES) {
    for (const piece of BAND_PIECES) {
      const r = renderBand(piece, { realism: grade });
      const { beats, downbeats } = r.truth.performance;
      list.push({
        id: `band-${piece.id}-${grade}`,
        set: `Full scores, ${grade}`,
        wav: join(r.dir, "mix.wav"),
        beats,
        // The last bar line is the end of the piece, not the start of a bar.
        downbeats: downbeats.slice(0, -1),
        tempo: r.truth.score.tempo,
        perBar: r.truth.score.meter.beats,
      });
    }
    for (const spec of SONGS) {
      const s = grade === "clean" ? renderSong(spec) : renderRealSong(spec, grade);
      list.push({
        id: `song-${spec.id}-${grade}`,
        set: `Eight songs, ${grade}`,
        wav: join(s.dir, "mix.wav"),
        beats: s.truth.beats,
        downbeats: s.truth.downbeats,
        tempo: s.truth.tempo,
        perBar: 4,
      });
    }
  }
  for (const clip of manifest.run) {
    if (!haveAudio(clip.id)) continue;
    const t = readTruth(clip.id);
    list.push({
      id: clip.id,
      set: `One guitar, ${clip.mode === "comp" ? "chords" : "single lines"}`,
      wav: audioPath(clip.id),
      beats: t.beats,
      downbeats: t.downbeats,
      tempo: t.tempo,
      perBar: t.meter.beats,
    });
  }
  return list;
}

/** The app's beats and bars for a recording (kept: a few seconds each). */
async function appBeats(item: Item): Promise<Beats> {
  if (item.set.startsWith("One guitar")) {
    const h = await hearGuitar(item.id, item.wav);
    return { beats: h.analysis?.beats ?? [], downbeats: h.map?.bars.map((b) => b.time) ?? [] };
  }
  mkdirSync(join(OUT, "app"), { recursive: true });
  const file = join(OUT, "app", `${item.id}.json`);
  if (!existsSync(file)) {
    const analysis = await analyseChords(resample(readWav(item.wav), RATE, SAMPLE_RATE), SAMPLE_RATE);
    const kept: Beats = { beats: analysis.beats, downbeats: songMap(analysis).bars.map((b) => b.time) };
    writeFileSync(file, JSON.stringify(kept));
  }
  return JSON.parse(readFileSync(file, "utf8")) as Beats;
}

function modelBeats(model: string, id: string): Beats | null {
  const file = join(OUT, model, `${id}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Beats) : null;
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1] ?? 0;
/** Beats a minute from the usual gap between beats. */
const pace = (beats: readonly number[]) => (beats.length > 1 ? 60 / median(beats.slice(1).map((t, i) => t - beats[i]!)) : 0);
/** Beats in a bar: how many beats usually lie from one bar line to the next. */
const barOf = ({ beats, downbeats }: Beats) =>
  median(downbeats.slice(1).map((d, i) => beats.filter((b) => b >= downbeats[i]! - 0.03 && b < d - 0.03).length));

interface Raw {
  item: Item;
  source: string;
  beat: number;
  down: number;
  verdict: string;
  meter: boolean;
}
const grade = (item: Item, source: string, got: Beats): Raw => ({
  item,
  source,
  beat: fMeasure(got.beats, item.beats, 0.07).f,
  down: fMeasure(got.downbeats, item.downbeats, 0.07).f,
  verdict: tempoVerdict(pace(got.beats), item.tempo),
  meter: barOf(got) === item.perBar,
});

/** The app's listening with another tracker's beats and bar lines as its own (a hint: the writer may differ). */
function hinted(heard: BandHeard, grid: Beats): BandHeard {
  const { analysis, map } = heard.mix;
  if (!analysis || !map) return heard;
  const next = withGrid(analysis as ChordAnalysis, map as SongMap, grid);
  return { ...heard, mix: { ...heard.mix, ...next } };
}

const pct = (v: number) => Math.round(v * 100);
const mean = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0);
const table = (head: string[], body: (string | number)[][]) =>
  [head, head.map(() => "---"), ...body].map((r) => `| ${r.join(" | ")} |`).join("\n");

async function report() {
  const all = items();
  const raw: Raw[] = [];
  for (const item of all) {
    raw.push(grade(item, "App today", await appBeats(item)));
    for (const model of MODELS) {
      const got = modelBeats(model, item.id);
      if (got) raw.push(grade(item, model, got));
    }
  }
  const sources = ["App today", ...MODELS];
  const count = (rows: Raw[], ...verdicts: string[]) => rows.filter((r) => verdicts.includes(r.verdict)).length;
  const summary = [...new Set(all.map((i) => i.set))].flatMap((set) =>
    sources.flatMap((source) => {
      const rows = raw.filter((r) => r.item.set === set && r.source === source);
      if (!rows.length) return [];
      const right = count(rows, "right");
      const octave = count(rows, "half", "double");
      return [
        [set, source, rows.length, pct(mean(rows.map((r) => r.beat))), pct(mean(rows.map((r) => r.down))), right, octave, rows.length - right - octave, rows.filter((r) => r.meter).length],
      ];
    }),
  );

  // The page: what Song Studio writes from the unseparated song (and from perfect stems) with each beat source.
  const written: { piece: string; source: Source; beats: string; grade: Grade }[] = [];
  for (const piece of BAND_PIECES) {
    const heard = await hearBand(piece);
    const truth = heard.rendered.truth;
    for (const source of ["mix", "stems"] as Source[]) {
      const add = (beats: string, w: ReturnType<typeof writeBand>) =>
        written.push({ piece: piece.id, source, beats, grade: gradeBand(truth, w, { drumsExpected: source === "stems" }) });
      add("App today", writeBand(heard, source, "heard"));
      for (const model of MODELS) {
        const grid = modelBeats(model, `band-${piece.id}-clean`);
        if (!grid) continue;
        add(`${model}, as a hint`, writeBand(hinted(heard, grid), source, "heard"));
        add(`${model}, as known beats`, writeBand(hinted(heard, grid), source, "heard", 0, { grid }));
      }
      add("App today + Fix timing presses", writeFixed(heard, source));
      const { beats, downbeats } = truth.performance;
      add("True beats, as known beats", writeBand(hinted(heard, { beats, downbeats }), source, "heard", 0, { grid: { beats, downbeats } }));
    }
  }
  const cell = (g: Grade) =>
    `${pct(g.overall)} (${g.tempo.verdict === "right" ? "" : `tempo ${g.tempo.verdict}, `}${g.meter.found}, bar lines ${pct(g.barLines)})`;
  const kinds = [...new Set(written.map((w) => w.beats))];
  const page = (source: Source) =>
    table(
      ["Beats from", ...BAND_PIECES.map((p) => p.title), "Tempo right", "Meter right", "Bar lines %", "Score %"],
      kinds.map((beats) => {
        const rows = written.filter((w) => w.source === source && w.beats === beats).map((w) => w.grade);
        return [
          beats,
          ...rows.map(cell),
          `${rows.filter((g) => g.tempo.verdict === "right").length}/${rows.length}`,
          `${rows.filter((g) => g.meter.right).length}/${rows.length}`,
          pct(mean(rows.map((g) => g.barLines))),
          `**${pct(mean(rows.map((g) => g.overall)))}**`,
        ];
      }),
    );

  const text = [
    "# Beat This! against the app's beat finding",
    "Written by `tests/bench/beats/bench.ts report`; what it means is in [README.md](README.md).",
    "## Beats and bar lines found, whole recording, nothing separated",
    "F score within 70 ms (mean over recordings). Tempo from the usual gap between beats: right within 4 %; half or double; anything else. Bars right: the usual number of beats from bar line to bar line.",
    table(["Recordings", "Beats from", "n", "Beat F %", "Bar line F %", "Tempo right", "Half or double", "Other tempo", "Beats in a bar right"], summary),
    "## The page Song Studio writes, full scores, unseparated",
    "Score %: notes with the right pitch, place and length (tests/bench/roundtrip/band.ts). *A hint*: the tracker's beats in place of the app's, which the writer may still overrule. *Known beats*: kept as they are (`songScore`'s `grid`).",
    page("mix"),
    "## The same from perfect stems (tune, bass and drums apart; the beats still from the whole song)",
    page("stems"),
    "## Each recording",
    table(
      ["Recording", "True tempo", ...sources.map((s) => `${s}: beat F / bar line F / tempo`)],
      all.map((item) => [
        item.id,
        Math.round(item.tempo),
        ...sources.map((s) => {
          const r = raw.find((x) => x.item === item && x.source === s);
          return r ? `${pct(r.beat)} / ${pct(r.down)} / ${r.verdict}` : "";
        }),
      ]),
    ),
  ].join("\n\n");
  writeFileSync(join(import.meta.dirname, "report.md"), `${text}\n`);
  console.log(text);
}

if (process.argv[2] === "jobs") {
  mkdirSync(OUT, { recursive: true });
  const jobs = items().map((i) => [i.id, i.wav]);
  writeFileSync(join(OUT, "jobs.json"), JSON.stringify(jobs));
  console.log(`${jobs.length} recordings → ${join(OUT, "jobs.json")}`);
} else await report();
