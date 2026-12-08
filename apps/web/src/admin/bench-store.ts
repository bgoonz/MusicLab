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

/**
 * Model comparison runs in Firestore (admin only): bench/{runId} holds the prompts and setups,
 * bench/{runId}/results/{promptId__setupId} one generated tool each (tools are too big to keep a
 * whole run in one document). On the dev server, runs from `npm run bench` are also read from
 * bench/results/*.json.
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
  return snapshot.docs.map((d) => ({
    ...(d.data() as Omit<BenchRun, "results">),
    where: "account" as const,
  }));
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

/** Copy a run (e.g. from a local benchmark file) into the account. */
export async function importRun(db: Firestore, run: BenchRun) {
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
