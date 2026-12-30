import type { SessionResult } from "@practice-lab/protocol";
import { practiceRoute } from "../../library/practice-pages/practice-routes";

/**
 * "Qualified first use" of a built-in practice page (investigations 01 and 05): one shared, bounded
 * measure for the exercises the reports compare, alongside Gap Click's older `practice_start` /
 * `practice_activated` pair (gap-click-measurement.ts), which keeps its meaning for comparisons.
 *
 * - `practice_begin`: the first real activity in the exercise (playback started, a question answered,
 *   a rep or pass counted).
 * - `practice_qualified`: the exercise's own "first useful session" bar, below.
 *
 * Each is sent at most once per attempt: one attempt is one browser tab's use of one exercise, so a
 * reload, back/forward or a second play in the same tab never sends it again. Parameters are a fixed
 * enum only: the exercise, how the attempt arrived (`direct` landing on the practice URL, or `internal`
 * navigation from another page of the app), the shipped template's version and the canonical page.
 * Never scores, timings, video links, settings or anything the tool's frame wrote.
 */
export const MEASURED_EXERCISES = {
  "gap-click-ramp": "gap_click_ramp",
  "video-loop-practice": "video_loop_practice",
  "interval-ear": "interval_ear",
} as const;

export type MeasuredFile = keyof typeof MEASURED_EXERCISES;
export type MeasuredExercise = (typeof MEASURED_EXERCISES)[MeasuredFile];
export type PracticeEntry = "direct" | "internal";
export type PracticeMilestoneEvent = "practice_begin" | "practice_qualified";
export interface PracticeMilestoneParams {
  exercise: MeasuredExercise;
  entry: PracticeEntry;
  template_version: number;
  page_location: string;
}

/** Interval Ear: five answers, right or wrong, with feedback on each (investigation 05's proposed bar). */
export const EAR_QUALIFYING_ANSWERS = 5;

export function isMeasuredFile(file: string): file is MeasuredFile {
  return Object.hasOwn(MEASURED_EXERCISES, file);
}

/**
 * How far one result message gets the attempt: 0 nothing yet, 1 begun, 2 qualified. Results are
 * cumulative for the tool's session, so a later message never lowers the stage.
 */
export function resultStage(
  file: MeasuredFile,
  result: SessionResult,
): 0 | 1 | 2 {
  const attempts = result.attempts ?? 0;
  const correct = result.correct ?? 0;
  switch (file) {
    case "gap-click-ramp": {
      // 0 once scheduled playback starts, 1 when the click returns after a whole silent gap.
      const cycle = result.measurements?.["silent-bar cycle"];
      return cycle === 1 ? 2 : cycle === 0 ? 1 : 0;
    }
    case "interval-ear":
      return attempts >= EAR_QUALIFYING_ANSWERS ? 2 : attempts >= 1 ? 1 : 0;
    case "video-loop-practice":
      // A clean rep can only be logged with a video loaded; passes heard alone is a start.
      return correct >= 1 ? 2 : attempts >= 1 ? 1 : 0;
  }
}

const storageKey = "practice-lab:practice-milestones";
type Store = Pick<Storage, "getItem" | "setItem">;
type Saved = Partial<
  Record<MeasuredExercise, { entry: PracticeEntry; stage: number }>
>;

/** Was this page reached by loading it, rather than by a link inside the app? React Router numbers
 * each in-app history entry (`history.state.idx`): 0 is the entry the tab loaded the app on, which a
 * reload or a back/forward to it keeps. */
export function landedDirectly(historyState: unknown) {
  const idx = (historyState as { idx?: unknown } | null)?.idx;
  return idx === 0 || idx === undefined || idx === null;
}

/**
 * The per-tab milestone recorder. `getStorage` is sessionStorage, which outlives reloads and
 * back/forward in the same tab and nothing else. When storage is blocked, deduplication falls back
 * to memory for this page load.
 */
export function createPracticeMilestones(
  getStorage: () => Store,
  send: (
    event: PracticeMilestoneEvent,
    params: PracticeMilestoneParams,
  ) => void,
) {
  let memory: Saved = {};

  const read = (): { saved: Saved; storage?: Store } => {
    try {
      const storage = getStorage();
      const raw = storage.getItem(storageKey);
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      const saved: Saved = {};
      if (parsed && typeof parsed === "object")
        for (const exercise of Object.values(MEASURED_EXERCISES)) {
          const row = (parsed as Record<string, unknown>)[exercise];
          if (!row || typeof row !== "object") continue;
          const { entry, stage } = row as { entry?: unknown; stage?: unknown };
          if (
            (entry === "direct" || entry === "internal") &&
            (stage === 0 || stage === 1 || stage === 2)
          )
            saved[exercise] = { entry, stage };
        }
      // Memory may be ahead if a write failed earlier; keep the further of each.
      for (const [exercise, row] of Object.entries(memory) as [
        MeasuredExercise,
        { entry: PracticeEntry; stage: number },
      ][])
        if (!saved[exercise] || saved[exercise].stage < row.stage)
          saved[exercise] = row;
      return { saved, storage };
    } catch {
      return { saved: { ...memory } };
    }
  };
  const write = (saved: Saved, storage?: Store) => {
    memory = saved;
    try {
      storage?.setItem(storageKey, JSON.stringify(saved));
    } catch {
      /* best effort: memory still deduplicates this page load */
    }
  };

  return {
    /**
     * The practice page for `file` opened, `direct` if the tab loaded it (see `landedDirectly`). The
     * attempt keeps the entry it started with, so reloading a page reached by a link doesn't turn it
     * into a direct landing, and leaving and coming back doesn't start a second attempt.
     */
    open(file: MeasuredFile, direct: boolean) {
      const exercise = MEASURED_EXERCISES[file];
      const { saved, storage } = read();
      if (saved[exercise]) return;
      saved[exercise] = { entry: direct ? "direct" : "internal", stage: 0 };
      write(saved, storage);
    },
    /** A result message from the shipped tool on that exercise's page. */
    result(file: MeasuredFile, result: SessionResult, templateVersion: number) {
      const stage = resultStage(file, result);
      if (!stage) return;
      const exercise = MEASURED_EXERCISES[file];
      const { saved, storage } = read();
      // A result without an open (shouldn't happen) is counted as internal rather than guessed direct.
      const row = saved[exercise] ?? { entry: "internal" as const, stage: 0 };
      if (stage <= row.stage) return;
      const params: PracticeMilestoneParams = {
        exercise,
        entry: row.entry,
        template_version:
          Math.max(0, Math.min(10_000, Math.trunc(templateVersion))) || 0,
        page_location: `https://practicelabmusic.com/practice/${practiceRoute(file).slug}`,
      };
      if (row.stage < 1) send("practice_begin", params);
      if (stage === 2) send("practice_qualified", params);
      saved[exercise] = { entry: row.entry, stage };
      write(saved, storage);
    },
  };
}
