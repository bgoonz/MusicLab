/**
 * The one-guitar experiment (E31.2): what Song Studio writes for a recording of one guitar with Basic Pitch
 * (today) and with guitar-gaps, each sent to the writer exactly as the app sends it (transcribe-worker.ts;
 * local-guitar.ts `guitarTranscription`), "Written as" left on Work it out. The 24 GuitarSet run clips.
 *
 *   npx tsx tests/bench/guitarset/one-guitar.ts jobs          # jobs.json for run_models.py guitar-gaps
 *   npx tsx tests/bench/guitarset/one-guitar.ts listen 0/3    # Basic Pitch on a third of the clips (cached)
 *   npx tsx tests/bench/guitarset/one-guitar.ts report        # one-guitar.md beside this file
 *
 * report.md is the older, wider comparison (bench.ts); this one leaves it alone. Makes no sound.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { TranscribedNote } from "@practice-lab/protocol";
import { guitarTranscription } from "../../../apps/web/src/sandbox/local-guitar";
import { STRUCK } from "../../../apps/web/src/sandbox/note-lines";
import { songScore } from "../../../packages/sdk/src/song/score";
import { tempoVerdict } from "../roundtrip/metrics";
import { hear, manifest, noteMetrics, pageMetrics, type Heard } from "./bench";
import { CACHE, audioPath, readTruth } from "./clips";

const MODELS = ["Basic Pitch (today)", "guitar-gaps"] as const;
type Model = (typeof MODELS)[number];

/** The notes and lines the app answers for each model. */
function answer(h: Heard, model: Model) {
  if (model === "guitar-gaps") {
    const notes = h.notes["guitar-gaps"];
    if (!notes) throw new Error("guitar-gaps hasn't run on every clip: run_models.py first.");
    const { lines } = guitarTranscription(notes, 0);
    return { notes: lines!.struck!, lines: lines! };
  }
  const empty: TranscribedNote[] = [];
  // A band's melody and bass lines are only read when the page comes out as a band, which the table shows.
  return {
    notes: h.notes["basic-pitch"]!,
    lines: { solo: h.solo ?? empty, melody: empty, bass: empty, struck: h.decodeStruck(STRUCK) },
  };
}

const [mode, share] = process.argv.slice(2);
if (mode === "jobs") {
  mkdirSync(CACHE, { recursive: true });
  const file = join(CACHE, "jobs.json");
  writeFileSync(file, JSON.stringify(manifest.run.map((c) => [c.id, audioPath(c.id)])));
  console.log(file);
} else if (mode === "listen") {
  const [k, n] = (share ?? "0/1").split("/").map(Number) as [number, number];
  for (const [i, c] of manifest.run.entries())
    if (i % n === k) {
      await hear(c.id, audioPath(c.id));
      console.log(c.id);
    }
} else if (mode === "report") {
  interface Row {
    id: string;
    comp: boolean;
    model: Model;
    f1: number;
    p: number;
    r: number;
    spurious: number;
    length: number;
    written: number;
    true: number;
    page: number;
    pagePrecision: number;
    layout: string;
    tempo: string;
  }
  const rows: Row[] = [];
  for (const clip of manifest.run) {
    const truth = readTruth(clip.id);
    const h = await hear(clip.id, audioPath(clip.id));
    const comp = clip.mode === "comp";
    for (const model of MODELS) {
      const { notes, lines } = answer(h, model);
      const m = noteMetrics(truth, notes);
      const score = songScore(notes, h.analysis, h.map, { layout: "auto", strums: true, lines });
      const page = pageMetrics(truth, score, clip.style, comp);
      rows.push({
        id: clip.id,
        comp,
        model,
        f1: m.f1,
        p: m.p,
        r: m.r,
        spurious: m.spurious,
        length: m.durRatio,
        written: page.written,
        true: truth.notes.length,
        page: page.exact,
        pagePrecision: page.precision,
        layout: score.layout ?? "",
        tempo: tempoVerdict(score.tempo, truth.tempo),
      });
    }
  }
  const pct = (v: number) => Math.round(v * 100);
  const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;
  const table = (head: string[], body: (string | number)[][]) =>
    [head, head.map(() => "---"), ...body].map((r) => `| ${r.join(" | ")} |`).join("\n");
  const groups: [string, (r: Row) => boolean][] = [
    ["All 24", () => true],
    ["Chords (12)", (r) => r.comp],
    ["Single lines (12)", (r) => !r.comp],
  ];
  const body = groups.flatMap(([name, test]) =>
    MODELS.map((model) => {
      const of = rows.filter((r) => r.model === model && test(r));
      const layouts = [...new Set(of.map((r) => r.layout))].map((l) => `${l} ${of.filter((r) => r.layout === l).length}`);
      return [
        name,
        model,
        ...(["f1", "p", "r", "spurious"] as const).map((k) => pct(mean(of.map((r) => r[k])))),
        mean(of.map((r) => r.length)).toFixed(2),
        pct(mean(of.map((r) => r.page))),
        pct(mean(of.map((r) => r.pagePrecision))),
        `${Math.round(mean(of.map((r) => r.written)))} / ${Math.round(mean(of.map((r) => r.true)))}`,
        `${of.filter((r) => r.tempo === "right").length}/${of.length}`,
        layouts.join(", "),
      ];
    }),
  );
  const [bp, gaps] = MODELS.map((model) => rows.filter((r) => r.model === model)) as [Row[], Row[]];
  const text = [
    "# One guitar: Basic Pitch against guitar-gaps",
    "Written by `tests/bench/guitarset/one-guitar.ts report`; what it means is in [one-guitar-findings.md](one-guitar-findings.md).",
    "Notes heard: onset within 50 ms at the exact pitch. *Never played*: heard notes with no true note of that pitch class sounding. *Length*: heard length over true length. Page: true notes written at the right pitch in the right bar and place (the best whole-beat shift), and how much of what is written is right. Beats: the app's own.",
    table(
      ["Clips", "Model", "Note F1 %", "Precision %", "Recall %", "Never played %", "Length", "Page: true notes right %", "Page: written notes right %", "Notes written / true", "Tempo right", "Written as"],
      body,
    ),
    `Note F1 better with guitar-gaps on ${gaps.filter((r, i) => r.f1 > bp[i]!.f1).length} of ${gaps.length} clips; the page (true notes right) on ${gaps.filter((r, i) => r.page > bp[i]!.page).length}, worse on ${gaps.filter((r, i) => r.page < bp[i]!.page).length}.`,
    "## Each clip",
    table(
      ["Clip", ...MODELS.map((m) => `${m}: note F1 / page / tempo / as`)],
      bp.map((r, i) => [r.id, ...[r, gaps[i]!].map((x) => `${pct(x.f1)} / ${pct(x.page)} / ${x.tempo} / ${x.layout}`)]),
    ),
  ].join("\n\n");
  writeFileSync(join(import.meta.dirname, "one-guitar.md"), `${text}\n`);
  console.log(text);
} else throw new Error("jobs, listen k/n or report");
