/** Tables for the clock bench (docs/features/tools/listening-bench.md), from one JSON file per tool and condition. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ClockScore, TapOnset } from "./analyse";

export interface ClockRun {
  tool: string;
  condition: string;
  seconds: number;
  cpu: number;
  /** How much slower a busy loop ran in the tool frame once the run began (about 1, or about cpu when slowed). */
  slowdown?: number;
  /** The hidden stretch, seconds into the run, when there was one. */
  hidden: [number, number] | null;
  /** What document.visibilityState said in the tool frame while hidden. */
  visibility: string | null;
  contexts: number;
  /** Each audio context's kind (AudioContext, OfflineAudioContext), in the order they played. */
  kinds?: string[];
  whole: ClockScore;
  /** Only the clicks due while the tab was hidden. */
  whileHidden: ClockScore | null;
  when: string;
  /** Every click asked for ([time, audio clock when asked, accent, volume]) and attack heard ([time, peak, context]). */
  raw?: { requested: number[][]; attacks: number[][] };
  /** The tap's snippets of the attacks next to each problem (at most 20). */
  snippets?: TapOnset[];
}

export const TOOLS: Record<string, string> = {
  "standard-metronome": "Standard Metronome",
  "gap-click-ramp": "Timing Trainer",
  "chord-play-along": "Chord Play-Along (click only)",
  looper: "Looper Pedal's click",
};

const fmt = (v: number, digits = 1) =>
  Number.isFinite(v) ? v.toFixed(digits) : "–";

function row(label: string, condition: string, s: ClockScore) {
  const bad = (n: number) => (n ? `**${n}**` : "0");
  return `| ${label} | ${condition} | ${s.requested} | ${bad(s.missing)} | ${bad(s.doubled)} | ${bad(s.stacked)} | ${bad(s.extra)} | ${s.early1 ?? "–"} | ${s.late2} / ${s.late10} / ${s.late50} | ${fmt(s.offsetMedian, 2)} | ${fmt(s.offsetWorst)} | ${fmt(s.gapsWithin2)}% | ${fmt(s.gapP95, 2)} | ${fmt(s.gapWorst)} | ${s.askedLate} | ${s.pass ? "pass" : "**miss**"} |`;
}

const HEADER =
  "| Tool | Run | Clicks | Missing | Doubled | Stacked | Extra | Early >1 ms | Late >2 / >10 / >50 ms | Median offset ms | Worst offset ms | Gaps within 2 ms | 95th gap error ms | Worst gap error ms | Asked late | Bar |\n| --- | --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --- |";

export function readRuns(dir: string): ClockRun[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as ClockRun);
}

const ORDER = ["plain", "slowed", "slowed + hidden"];

export function clockMarkdown(runs: ClockRun[]) {
  const sorted = [...runs].sort(
    (a, b) =>
      Object.keys(TOOLS).indexOf(a.tool) - Object.keys(TOOLS).indexOf(b.tool) ||
      ORDER.indexOf(a.condition) - ORDER.indexOf(b.condition),
  );
  const lines = [
    "# Clock bench report",
    "",
    `${sorted[0]?.when ?? ""}. Each run ${sorted[0]?.seconds ?? "?"} s; slowed = the page's processor ${sorted[0]?.cpu ?? "?"}× slower (Chrome DevTools throttling).`,
    "Offsets are the attack heard minus the time the tool asked for, on the audio clock. Gaps: time between two",
    "attacks against the time between the two clicks asked for. Bar: no missing, doubled or stacked click and 95%",
    "of gaps within 2 ms. Hidden: the page-visibility signal only (headless Chromium can't hide a tab, so",
    "Chrome's background throttling is not part of the run); the row below it scores the hidden stretch.",
    "",
    HEADER,
  ];
  for (const run of sorted) {
    const measured =
      (run.slowdown && run.condition.includes("slowed")
        ? ` (${run.slowdown.toFixed(1)}× measured)`
        : "") +
      // Onsets are scored on the first context only; a second one (sound recovery) would show as missing.
      (run.contexts > 1
        ? `, ${run.contexts} audio contexts${run.kinds ? ` (${run.kinds.join(", ")})` : ""}`
        : "");
    lines.push(
      row(TOOLS[run.tool] ?? run.tool, run.condition + measured, run.whole),
    );
    if (run.whileHidden)
      lines.push(
        row("", `… while hidden (${run.visibility ?? "?"})`, run.whileHidden),
      );
  }
  const problems = sorted.flatMap((run) =>
    run.whole.problems
      .slice(0, 12)
      .map(
        (p) =>
          `- ${TOOLS[run.tool] ?? run.tool}, ${run.condition}, ${p.t.toFixed(2)} s: ${p.what}`,
      ),
  );
  if (problems.length)
    lines.push(
      "",
      "## First problems in each run (audio-clock seconds)",
      "",
      ...problems,
    );
  return lines.join("\n");
}
