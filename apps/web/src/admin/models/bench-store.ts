import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import { resultKey, type BenchResult, type BenchRun } from "./bench-config";
import {
  armTotals,
  normalizePromptRun,
  promptResultKey,
  type PairRating,
  type PromptBenchResult,
  type PromptBenchRun,
  type PromptRunSummary,
} from "./prompt-bench";

/**
 * Model comparison runs in Firestore (admin only): bench/{runId} holds the prompts and setups,
 * bench/{runId}/results/{promptId__setupId} one generated tool each (tools are too big to keep a
 * whole run in one document). On the dev server, runs from `npm run bench` are also read from
 * bench/results/*.json.
 *
 * Prompt comparison runs (Investigation 07) share the collection, marked `suite: "prompt"`, with
 * results at bench/{runId}/results/{fixtureId__arm__rep} and pair ratings on the run document.
 * The sound review's ratings are one document, bench/sound-review (sound-review-store.ts).
 */

export type RunSummary = Omit<BenchRun, "results"> & {
  where: "account" | "local";
};

const runs = (db: Firestore) => collection(db, "bench");
const results = (db: Firestore, id: string) =>
  collection(db, "bench", id, "results");

export async function listRuns(db: Firestore): Promise<RunSummary[]> {
  const snapshot = await getDocs(
    query(runs(db), orderBy("startedAt", "desc"), limit(50)),
  );
  return (
    snapshot.docs
      // Other suites (prompt comparison, sound review) keep their documents here too.
      .filter((d) => !d.get("suite"))
      .map((d) => ({
        ...(d.data() as Omit<BenchRun, "results">),
        where: "account" as const,
      }))
  );
}

export async function loadRun(
  db: Firestore,
  id: string,
): Promise<BenchRun | null> {
  const [meta, list] = await Promise.all([
    getDoc(doc(runs(db), id)),
    getDocs(results(db, id)),
  ]);
  if (!meta.exists()) return null;
  return {
    ...(meta.data() as Omit<BenchRun, "results">),
    results: list.docs.map((d) => d.data() as BenchResult),
  };
}

export async function saveRunMeta(
  db: Firestore,
  run: Omit<BenchRun, "results">,
) {
  const { id, title, startedAt, source, prompts, setups } = run;
  await setDoc(doc(runs(db), id), {
    id,
    title,
    startedAt,
    source,
    prompts,
    setups,
    ...(run.dry ? { dry: true } : {}),
  });
}

export async function saveResult(
  db: Firestore,
  runId: string,
  result: BenchResult,
) {
  await setDoc(
    doc(results(db, runId), resultKey(result.promptId, result.setupId)),
    result,
  );
}

export async function saveScore(
  db: Firestore,
  runId: string,
  result: BenchResult,
  score: number | null,
  note: string,
) {
  await updateDoc(
    doc(results(db, runId), resultKey(result.promptId, result.setupId)),
    { score: score ?? null, note },
  );
}

/** `score` and `note` as a run's results in the account have them, where the file's have none. */
function keepScores<T extends { score?: number; note?: string }>(
  results: readonly T[],
  saved: readonly T[],
  key: (result: T) => string,
): T[] {
  const before = new Map(saved.map((result) => [key(result), result]));
  return results.map((result) => {
    const score = before.get(key(result))?.score;
    const note = before.get(key(result))?.note;
    return {
      ...result,
      ...(result.score == null && score != null ? { score } : {}),
      ...(!result.note && note ? { note } : {}),
    };
  });
}

/** A run file with the scores already given in the account: importing it again must not lose them. */
export const keepRunScores = (
  run: BenchRun,
  saved: BenchRun | null,
): BenchRun => ({
  ...run,
  results: keepScores(run.results, saved?.results ?? [], (r) =>
    resultKey(r.promptId, r.setupId),
  ),
});

/** The same for a prompt comparison, with its pair ratings. */
export const keepPromptScores = (
  run: PromptBenchRun,
  saved: PromptBenchRun | null,
): PromptBenchRun => ({
  ...run,
  results: keepScores(run.results, saved?.results ?? [], promptResultKey),
  ...(saved?.ratings ? { ratings: { ...saved.ratings, ...run.ratings } } : {}),
});

/** Copy a run (e.g. from a local benchmark file) into the account. */
export async function importRun(db: Firestore, file: BenchRun) {
  const run = keepRunScores(file, await loadRun(db, file.id));
  await saveRunMeta(db, run);
  for (let i = 0; i < run.results.length; i += 10) {
    const batch = writeBatch(db);
    for (const result of run.results.slice(i, i + 10))
      batch.set(
        doc(results(db, run.id), resultKey(result.promptId, result.setupId)),
        result,
      );
    await batch.commit();
  }
}

/** A run file from `npm run bench`, filled in where older files lack fields. */
export function normalizeRun(
  raw: Partial<BenchRun> & { id: string },
): BenchRun {
  return {
    id: raw.id,
    title: raw.title ?? "Built-in prompts",
    startedAt: raw.startedAt ?? "",
    source: raw.source ?? "cli",
    ...(raw.dry ? { dry: true } : {}),
    prompts: raw.prompts ?? [],
    setups: raw.setups ?? [],
    results: raw.results ?? [],
  };
}

// ---------- local files (dev server only) ----------

export async function listLocalRuns(): Promise<RunSummary[]> {
  if (!import.meta.env.DEV) return [];
  try {
    const response = await fetch("/__bench");
    if (!response.ok) return [];
    const files = (await response.json()) as (Partial<BenchRun> & {
      id: string;
    })[];
    return files.map((f) => {
      const { results: _results, ...meta } = normalizeRun(f);
      return { ...meta, where: "local" as const };
    });
  } catch {
    return [];
  }
}

export async function loadLocalRun(id: string): Promise<BenchRun | null> {
  const response = await fetch(`/__bench/${encodeURIComponent(id)}`);
  return response.ok
    ? normalizeRun(
        (await response.json()) as Partial<BenchRun> & { id: string },
      )
    : null;
}

// ---------- prompt comparison (Investigation 07) ----------

export async function listPromptRuns(
  db: Firestore,
): Promise<PromptRunSummary[]> {
  // Few runs, so filter here rather than add a composite index.
  const snapshot = await getDocs(
    query(runs(db), orderBy("startedAt", "desc"), limit(100)),
  );
  return snapshot.docs
    .filter((d) => d.get("suite") === "prompt")
    .map((d) => ({
      ...(d.data() as Omit<PromptRunSummary, "where">),
      where: "account" as const,
    }));
}

export async function loadPromptRun(
  db: Firestore,
  id: string,
): Promise<PromptBenchRun | null> {
  const [meta, list] = await Promise.all([
    getDoc(doc(runs(db), id)),
    getDocs(results(db, id)),
  ]);
  if (!meta.exists()) return null;
  return normalizePromptRun({
    ...meta.data(),
    results: list.docs.map((d) => d.data() as PromptBenchResult),
  });
}

/** The run document: everything but the tools, plus totals per arm for the list. */
function promptMeta(run: PromptBenchRun) {
  const { results: _results, ...meta } = run;
  // Firestore refuses undefined; the run file is JSON, but a summary from the page may carry some.
  return JSON.parse(
    JSON.stringify({ ...meta, totals: armTotals(run) }),
  ) as Record<string, unknown>;
}

/** Copy a run file from `npm run bench` into the account (admin only, synthetic fixtures only). */
export async function importPromptRun(db: Firestore, file: PromptBenchRun) {
  const run = keepPromptScores(file, await loadPromptRun(db, file.id));
  await setDoc(doc(runs(db), run.id), promptMeta(run));
  for (let i = 0; i < run.results.length; i += 10) {
    const batch = writeBatch(db);
    for (const result of run.results.slice(i, i + 10))
      batch.set(
        doc(results(db, run.id), promptResultKey(result)),
        JSON.parse(JSON.stringify(result)) as PromptBenchResult,
      );
    await batch.commit();
  }
}

export async function savePromptScore(
  db: Firestore,
  run: PromptBenchRun,
  result: PromptBenchResult,
  score: number | null,
) {
  await updateDoc(doc(results(db, run.id), promptResultKey(result)), {
    score: score ?? null,
  });
}

/** A pair's rating, and the run's totals with it (wins per arm). */
export async function savePairRating(
  db: Firestore,
  run: PromptBenchRun,
  key: string,
  rating: PairRating,
) {
  const next = { ...run, ratings: { ...run.ratings, [key]: rating } };
  await updateDoc(doc(runs(db), run.id), {
    [`ratings.${key}`]: JSON.parse(JSON.stringify(rating)) as PairRating,
    totals: JSON.parse(JSON.stringify(armTotals(next))) as unknown,
  });
  return next;
}

export async function listLocalPromptRuns(): Promise<PromptRunSummary[]> {
  if (!import.meta.env.DEV) return [];
  try {
    const response = await fetch("/__bench-prompt");
    if (!response.ok) return [];
    const files = (await response.json()) as Omit<PromptRunSummary, "where">[];
    return files.map((f) => ({ ...f, where: "local" as const }));
  } catch {
    return [];
  }
}

export async function loadLocalPromptRun(
  id: string,
): Promise<PromptBenchRun | null> {
  const response = await fetch(`/__bench-prompt/${encodeURIComponent(id)}`);
  return response.ok ? normalizePromptRun(await response.json()) : null;
}

/** Where a run's ratings and scores are saved: the admin account, or (dev server) the run file itself. */
export interface PromptSaver {
  rate(
    run: PromptBenchRun,
    key: string,
    rating: PairRating,
  ): Promise<PromptBenchRun>;
  score(
    run: PromptBenchRun,
    result: PromptBenchResult,
    score: number | null,
  ): Promise<void>;
}

export const accountSaver = (db: Firestore): PromptSaver => ({
  rate: (run, key, rating) => savePairRating(db, run, key, rating),
  score: (run, result, score) => savePromptScore(db, run, result, score),
});

async function patchLocal(id: string, body: unknown) {
  const response = await fetch(`/__bench-prompt/${encodeURIComponent(id)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Couldn't save (${response.status}).`);
}

/**
 * Dev server only: ratings and scores go into the run file in bench/results/prompt/, where the
 * benchmark's analysis (and Claude Code) can read them.
 */
export const localSaver: PromptSaver = {
  async rate(run, key, rating) {
    await patchLocal(run.id, { ratings: { [key]: rating } });
    return { ...run, ratings: { ...run.ratings, [key]: rating } };
  },
  async score(run, result, score) {
    await patchLocal(run.id, { scores: { [promptResultKey(result)]: score } });
  },
};
