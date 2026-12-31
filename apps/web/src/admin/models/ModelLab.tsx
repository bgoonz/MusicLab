import { LoadingStatus } from "../../ui/LoadingStatus";
import { EFFORTS, ModelIdSchema, type Effort } from "@practice-lab/protocol";
import type { Firestore } from "firebase/firestore";
import type { ICellRendererParams } from "ag-grid-community";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAi } from "../../app/ai/ai";
import { useServices } from "../../app/services";
import { useTheme } from "../../app/settings/theme";
import { ToolFrame } from "../../sandbox/ToolFrame";
import {
  BENCH_PROMPTS,
  BENCH_SETUPS,
  resultKey,
  runId,
  setupId,
  type BenchPrompt,
  type BenchResult,
  type BenchRun,
  type BenchSetup,
} from "./bench-config";
import {
  importRun,
  listLocalRuns,
  listRuns,
  loadLocalRun,
  loadRun,
  normalizeRun,
  saveResult,
  saveRunMeta,
  saveScore,
  type RunSummary,
} from "./bench-store";
import { classes } from "../../app/interaction/classes";
import { Card, Dictation } from "../../ui";
import { DataGrid, type GridColumn } from "../../ui/DataGrid";
import { benchTotals, type BenchTotal } from "../admin-grids";
import styles from "./ModelLab.module.css";
import admin from "../AdminPage.module.css";

const c = classes(styles, admin);

const SETUPS_KEY = "practice-lab:bench-setups";
const PARALLEL = 3;

const money = (n: number) =>
  n < 0.1 ? `${(n * 100).toFixed(1)}¢` : `$${n.toFixed(2)}`;
const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

/**
 * Model comparison: the same tool prompts through several models and effort levels, each result
 * playable and scored by you, to choose the default generation model (and re-check new models).
 */
export function ModelLab({ db }: { db: Firestore | null }) {
  const [runs, setRuns] = useState<RunSummary[] | null>(null);
  const [selected, setSelected] = useState<{
    id: string;
    where: "account" | "local";
  } | null>(null);
  const [run, setRun] = useState<BenchRun | null>(null);
  const [message, setMessage] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  async function refreshRuns(select?: {
    id: string;
    where: "account" | "local";
  }) {
    const [account, local] = await Promise.all([
      db ? listRuns(db).catch(() => []) : [],
      listLocalRuns(),
    ]);
    const all = [
      ...account,
      ...local.filter((l) => !account.some((a) => a.id === l.id) && !l.dry),
    ];
    setRuns(all);
    const next =
      select ??
      selected ??
      (all[0] ? { id: all[0].id, where: all[0].where } : null);
    if (next) setSelected(next);
  }
  useEffect(() => {
    void refreshRuns();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refreshRuns is rebuilt each render; load the runs only when db changes
  }, [db]);

  useEffect(() => {
    if (!selected) return;
    let live = true;
    setRun(null);
    (selected.where === "account"
      ? db
        ? loadRun(db, selected.id)
        : Promise.resolve(null)
      : loadLocalRun(selected.id)
    )
      .then((found) => live && setRun(found))
      .catch((e: unknown) => live && setMessage((e as Error).message));
    return () => {
      live = false;
    };
  }, [db, selected]);

  async function saveToAccount() {
    if (!run || !db) return;
    setMessage("Saving…");
    try {
      await importRun(db, run);
    } catch (e) {
      return setMessage(`Couldn't save: ${(e as Error).message}`);
    }
    setMessage(
      `Saved "${run.title}" to your account; it shows on the live dashboard too.`,
    );
    await refreshRuns({ id: run.id, where: "account" });
  }

  async function importFile(file: File | undefined) {
    if (!file || !db) return;
    try {
      const imported = normalizeRun(JSON.parse(await file.text()) as BenchRun);
      if (!imported.id || !imported.results.length)
        throw new Error("That file isn't a benchmark run.");
      await importRun(db, imported);
      setMessage(`Imported "${imported.title}".`);
      await refreshRuns({ id: imported.id, where: "account" });
    } catch (e) {
      setMessage(`Couldn't import: ${(e as Error).message}`);
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <Card
      as="section"
      pad="lg"
      id="models"
      className={c("admin-card")}
      aria-labelledby="models-title"
    >
      <h2 id="models-title">Model comparison</h2>
      <p className={c("muted small")}>
        The same prompts through several models and effort levels. Play each
        tool, score it from 1 to 10, and compare cost and speed to choose the
        default model. Add any OpenRouter model to try new ones.
      </p>

      {db && (
        <NewComparison
          db={db}
          onStarted={(id) => void refreshRuns({ id, where: "account" })}
          onResult={(id, result) => {
            setRun((current) =>
              current?.id === id
                ? {
                    ...current,
                    results: [
                      ...current.results.filter(
                        (r) =>
                          resultKey(r.promptId, r.setupId) !==
                          resultKey(result.promptId, result.setupId),
                      ),
                      result,
                    ],
                  }
                : current,
            );
          }}
        />
      )}

      <div className={c("row")}>
        <label className={c("row small")}>
          <span>Run</span>
          <select
            data-testid="bench-run"
            value={selected ? `${selected.where}:${selected.id}` : ""}
            onChange={(event) => {
              const [where, ...id] = event.target.value.split(":");
              setSelected({
                where: where as "account" | "local",
                id: id.join(":"),
              });
            }}
          >
            {runs?.length === 0 && <option value="">No runs yet</option>}
            {runs?.map((r) => (
              <option key={`${r.where}:${r.id}`} value={`${r.where}:${r.id}`}>
                {r.title} ·{" "}
                {r.startedAt ? new Date(r.startedAt).toLocaleString() : r.id}
                {r.where === "local" ? " · this computer (npm run bench)" : ""}
              </option>
            ))}
          </select>
        </label>
        {db && selected?.where === "local" && run && (
          <button
            type="button"
            data-testid="bench-save"
            onClick={() => void saveToAccount()}
          >
            Save to account
          </button>
        )}
        {db && (
          <button type="button" onClick={() => fileInput.current?.click()}>
            Import a run file
          </button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => void importFile(event.target.files?.[0])}
        />
      </div>
      {message && (
        <p className={c("small")} role="status">
          {message}
        </p>
      )}
      {run ? (
        <RunView
          db={db}
          run={run}
          scorable={!!db && selected?.where === "account"}
          onScored={(result) =>
            setRun(
              (current) =>
                current && {
                  ...current,
                  results: current.results.map((r) =>
                    resultKey(r.promptId, r.setupId) ===
                    resultKey(result.promptId, result.setupId)
                      ? result
                      : r,
                  ),
                },
            )
          }
        />
      ) : runs?.length ? (
        <LoadingStatus>Loading…</LoadingStatus>
      ) : null}
    </Card>
  );
}

// ---------- starting a comparison ----------

function savedSetups(): BenchSetup[] {
  try {
    const saved = JSON.parse(localStorage.getItem(SETUPS_KEY) ?? "null") as
      | BenchSetup[]
      | null;
    return saved?.length ? saved : BENCH_SETUPS;
  } catch {
    return BENCH_SETUPS;
  }
}

function NewComparison({
  db,
  onStarted,
  onResult,
}: {
  db: Firestore;
  onStarted: (id: string) => void;
  onResult: (runId: string, result: BenchResult) => void;
}) {
  const ai = useAi();
  const [open, setOpen] = useState(false);
  const [promptIds, setPromptIds] = useState<string[]>(
    BENCH_PROMPTS.map((p) => p.id),
  );
  const [custom, setCustom] = useState("");
  const [setups, setSetups] = useState<BenchSetup[]>(savedSetups);
  const [newModel, setNewModel] = useState("");
  const [newEffort, setNewEffort] = useState<Effort>("medium");
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
    failed: number;
  } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const [running, setRunning] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(
    () => localStorage.setItem(SETUPS_KEY, JSON.stringify(setups)),
    [setups],
  );

  function addSetup() {
    const model = newModel.trim();
    if (!ModelIdSchema.safeParse(model).success) return;
    const id = setupId(model, newEffort);
    if (setups.some((s) => s.id === id)) return;
    setSetups([
      ...setups,
      {
        id,
        label: `${model.split("/").pop()} · ${newEffort}`,
        model,
        effort: newEffort,
      },
    ]);
    setNewModel("");
  }

  async function start() {
    const generator = ai.generator();
    if (!generator) return ai.openKeySettings();
    const prompts: BenchPrompt[] = [
      ...BENCH_PROMPTS.filter((p) => promptIds.includes(p.id)),
      ...(custom.trim()
        ? [{ id: "custom", text: custom.trim().slice(0, 1000) }]
        : []),
    ];
    if (!prompts.length || !setups.length) return;
    const id = runId(new Date(), "-dash");
    const title =
      custom.trim() && prompts.length === 1
        ? `Custom: ${custom.trim().slice(0, 60)}`
        : `${prompts.length} prompts × ${setups.length} models`;
    setProblem("");
    setRunning(true);
    try {
      await saveRunMeta(db, {
        id,
        title,
        startedAt: new Date().toISOString(),
        source: "dashboard",
        prompts,
        setups,
      });
    } catch (e) {
      setRunning(false);
      return setProblem(`Couldn't start: ${(e as Error).message}`);
    }
    onStarted(id);
    const jobs = prompts.flatMap((prompt) =>
      setups.map((setup) => ({ prompt, setup })),
    );
    const controller = new AbortController();
    abort.current = controller;
    let done = 0;
    let failed = 0;
    setProgress({ done, total: jobs.length, failed });
    let next = 0;
    const worker = async () => {
      while (next < jobs.length && !controller.signal.aborted) {
        const { prompt, setup } = jobs[next++]!;
        const started = performance.now();
        let attempts = 0;
        let result: BenchResult;
        try {
          const generated = await generator.generate(
            {
              mode: "create",
              prompt: prompt.text,
              model: setup.model,
              effort: setup.effort,
            },
            (event) => {
              if (event.type === "status") attempts += 1;
            },
            controller.signal,
          );
          result = {
            promptId: prompt.id,
            setupId: setup.id,
            ok: true,
            seconds: (performance.now() - started) / 1000,
            attempts,
            usage: generated.usage,
            summary: generated.summary,
            tool: generated.tool,
          };
        } catch (e) {
          if (controller.signal.aborted) return;
          failed += 1;
          result = {
            promptId: prompt.id,
            setupId: setup.id,
            ok: false,
            error: (e as Error).message.slice(0, 1000),
            seconds: (performance.now() - started) / 1000,
            attempts,
          };
        }
        await saveResult(db, id, result).catch((e: unknown) =>
          setProblem(
            `A result couldn't be saved, so it goes when you leave this page: ${(e as Error).message}`,
          ),
        );
        onResult(id, result);
        done += 1;
        setProgress({ done, total: jobs.length, failed });
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(PARALLEL, jobs.length) }, worker),
    );
    abort.current = null;
    setRunning(false);
  }

  const count = (promptIds.length + (custom.trim() ? 1 : 0)) * setups.length;

  return (
    <details
      className={c("bench-new")}
      open={open}
      onToggle={(event) => setOpen((event.target as HTMLDetailsElement).open)}
    >
      <summary>New comparison</summary>
      <div className={c("bench-new-body")}>
        <fieldset className={c("choice-group")}>
          <legend>Prompts</legend>
          {BENCH_PROMPTS.map((p) => (
            <label key={p.id} className={c("inline")}>
              <input
                type="checkbox"
                checked={promptIds.includes(p.id)}
                onChange={(event) =>
                  setPromptIds(
                    event.target.checked
                      ? [...promptIds, p.id]
                      : promptIds.filter((id) => id !== p.id),
                  )
                }
              />
              {p.text}
            </label>
          ))}
          <Dictation
            value={custom}
            onChange={setCustom}
            label="Speak your prompt"
          >
            <textarea
              rows={2}
              maxLength={1000}
              placeholder="Your own prompt (optional)"
              value={custom}
              data-testid="bench-custom"
              onChange={(event) => setCustom(event.target.value)}
            />
          </Dictation>
        </fieldset>
        <fieldset className={c("choice-group")}>
          <legend>Models</legend>
          {setups.map((setup) => (
            <div key={setup.id} className={c("row small")}>
              <span className={c("grow")}>
                {setup.label} <code className={c("muted")}>{setup.model}</code>
              </span>
              <button
                type="button"
                className={c("link")}
                onClick={() =>
                  setSetups(setups.filter((s) => s.id !== setup.id))
                }
              >
                Remove
              </button>
            </div>
          ))}
          <div className={c("row")}>
            <input
              type="text"
              spellCheck={false}
              placeholder="provider/model, e.g. google/gemini-4-carbon"
              value={newModel}
              aria-label="OpenRouter model id"
              onChange={(event) => setNewModel(event.target.value)}
            />
            <select
              value={newEffort}
              aria-label="Effort"
              onChange={(event) => setNewEffort(event.target.value as Effort)}
            >
              {EFFORTS.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!ModelIdSchema.safeParse(newModel.trim()).success}
              onClick={addSetup}
            >
              Add model
            </button>
            <button
              type="button"
              className={c("link")}
              onClick={() => setSetups(BENCH_SETUPS)}
            >
              Reset to defaults
            </button>
          </div>
        </fieldset>
        <div className={c("row")}>
          {running ? (
            <button type="button" onClick={() => abort.current?.abort()}>
              Stop
            </button>
          ) : (
            <button
              type="button"
              className={c("primary")}
              data-testid="bench-start"
              disabled={!count}
              onClick={() => void start()}
            >
              Run {count} {count === 1 ? "generation" : "generations"}
            </button>
          )}
          {progress && (
            <span className={c("small")} role="status">
              {progress.done} of {progress.total} done
              {progress.failed ? `, ${progress.failed} failed` : ""}
            </span>
          )}
          {problem && (
            <span className={c("error small")} role="alert">
              {problem}
            </span>
          )}
          <span className={c("muted small")}>
            Uses your OpenRouter key (
            {ai.keySource === "none"
              ? "none yet"
              : ai.keySource === "browser"
                ? "this browser's"
                : "the server's"}
            ). Each run costs real credit. Free AI is never used here.
          </span>
        </div>
      </div>
    </details>
  );
}

// ---------- looking at a run ----------

function RunView({
  db,
  run,
  scorable,
  onScored,
}: {
  db: Firestore | null;
  run: BenchRun;
  scorable: boolean;
  onScored: (result: BenchResult) => void;
}) {
  const { progress } = useServices();
  const { theme } = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [errors, setErrors] = useState<Record<string, number>>({});
  const byKey = useMemo(
    () =>
      new Map(run.results.map((r) => [resultKey(r.promptId, r.setupId), r])),
    [run.results],
  );
  const opened = open ? byKey.get(open) : undefined;

  const totals = useMemo(() => benchTotals(run), [run]);

  const openCell = useCallback((key: string, code: boolean) => {
    setOpen(key);
    setShowCode(code);
  }, []);
  const columns = useMemo<GridColumn<BenchPrompt>[]>(
    () => [
      {
        field: "text",
        headerName: "Prompt",
        minWidth: 170,
        flex: 1.2,
        pinned: "left",
        wrapText: true,
        autoHeight: true,
        cellClass: c("bench-prompt"),
      },
      ...run.setups.map(
        (setup): GridColumn<BenchPrompt> => ({
          colId: setup.id,
          headerName: setup.label,
          headerTooltip: setup.model,
          minWidth: 210,
          flex: 1,
          autoHeight: true,
          // Sorts by your score, then by whether it built.
          valueGetter: (p) => {
            const r = p.data && byKey.get(resultKey(p.data.id, setup.id));
            return r ? (r.score ?? 0) + (r.ok ? 0.5 : 0) : -1;
          },
          cellClass: (p) =>
            c(
              `bench-cell${p.data && open === resultKey(p.data.id, setup.id) ? " open" : ""}`,
            ),
          // The score menu and note box take their own keys.
          suppressKeyboardEvent: () => true,
          cellRenderer: (p: ICellRendererParams<BenchPrompt>) => {
            const key = resultKey(p.data!.id, setup.id);
            const result = byKey.get(key);
            if (!result)
              return <span className={c("muted small")}>Waiting…</span>;
            if (!result.ok)
              return (
                <span className={c("error small")} title={result.error}>
                  Failed: {result.error?.slice(0, 120)}
                </span>
              );
            return (
              <div className={c("grid-stack")}>
                <strong className={c("small")}>
                  {result.tool?.manifest.title}
                </strong>
                <span className={c("muted small")}>
                  {Math.round(result.seconds)}s ·{" "}
                  {money(result.usage?.cost ?? 0)} ·{" "}
                  {k(result.usage?.completionTokens ?? 0)} out
                  {result.attempts > 1 ? " · fixed once" : ""}
                </span>
                <div className={c("grid-actions")}>
                  <button
                    type="button"
                    className={c("primary")}
                    data-testid="bench-open"
                    onClick={() => openCell(key, false)}
                  >
                    Play
                  </button>
                  <button type="button" onClick={() => openCell(key, true)}>
                    Code
                  </button>
                </div>
                <Score
                  result={result}
                  disabled={!scorable}
                  onSave={async (score, note) => {
                    if (!db) return;
                    await saveScore(db, run.id, result, score, note);
                    onScored({ ...result, score: score ?? undefined, note });
                  }}
                />
              </div>
            );
          },
        }),
      ),
    ],
    [run, byKey, open, scorable, db, onScored, openCell],
  );

  const totalColumns = useMemo<GridColumn<BenchTotal>[]>(
    () => [
      {
        colId: "setup",
        headerName: "Model",
        minWidth: 160,
        flex: 1.4,
        valueGetter: (p) => p.data?.setup.label,
        wrapText: true,
        autoHeight: true,
        cellRenderer: (p: ICellRendererParams<BenchTotal>) => (
          <div className={c("grid-stack")}>
            <span>{p.value}</span>
            <code className={c("muted")}>{p.data!.setup.model}</code>
          </div>
        ),
      },
      {
        field: "score",
        headerName: "Your score",
        minWidth: 110,
        type: "rightAligned",
        valueFormatter: (p) =>
          typeof p.value === "number" ? `${p.value.toFixed(1)}/10` : "–",
      },
      {
        colId: "built",
        headerName: "Built",
        minWidth: 130,
        valueGetter: (p) =>
          p.data && p.data.total ? p.data.ok / p.data.total : 0,
        cellRenderer: (p: ICellRendererParams<BenchTotal>) => (
          <span data-testid="bench-total">
            {p.data!.ok}/{p.data!.total} built
            {p.data!.fixed ? ` (${p.data!.fixed} fixed once)` : ""}
          </span>
        ),
      },
      {
        field: "seconds",
        headerName: "Average time",
        minWidth: 120,
        type: "rightAligned",
        valueFormatter: (p) =>
          typeof p.value === "number" ? `${Math.round(p.value)}s` : "–",
      },
      {
        field: "cost",
        headerName: "Cost",
        minWidth: 90,
        type: "rightAligned",
        valueFormatter: (p) => money(Number(p.value ?? 0)),
      },
      {
        field: "out",
        headerName: "Tokens out (avg)",
        minWidth: 140,
        type: "rightAligned",
        valueFormatter: (p) =>
          typeof p.value === "number" ? k(Math.round(p.value)) : "–",
        hideBelow: 520,
      },
    ],
    [],
  );

  return (
    <div className={c("bench-run")}>
      {opened?.tool && (
        <div className={c("bench-play")} data-testid="bench-play">
          <div className={c("row spread")}>
            <strong>
              {run.setups.find((s) => s.id === opened.setupId)?.label} ·{" "}
              {opened.tool.manifest.title}
            </strong>
            <div className={c("row")}>
              <span className={c(`small ${errors[open!] ? "error" : "muted"}`)}>
                {errors[open!]
                  ? `${errors[open!]} errors while running`
                  : "No errors so far"}
              </span>
              <button
                type="button"
                className={c("small-button")}
                onClick={() => setShowCode(!showCode)}
              >
                {showCode ? "Hide code" : "Code"}
              </button>
              <button
                type="button"
                className={c("small-button")}
                onClick={() => setOpen(null)}
              >
                Close
              </button>
            </div>
          </div>
          <p className={c("muted small")}>{opened.tool.manifest.description}</p>
          {showCode ? (
            <pre className={c("bench-code")}>{opened.tool.html}</pre>
          ) : (
            <div className={c("bench-stage")}>
              <ToolFrame
                key={open}
                tool={opened.tool}
                countFailures={false}
                theme={theme}
                progress={progress}
                onEvent={(event) => {
                  if (
                    event.kind === "error" ||
                    (event.kind === "console" && event.level === "error")
                  )
                    setErrors((e) => ({ ...e, [open!]: (e[open!] ?? 0) + 1 }));
                }}
              />
            </div>
          )}
        </div>
      )}

      <DataGrid
        rows={run.prompts}
        columns={columns}
        rowId={(p) => p.id}
        label="Results by prompt and model"
        testId="bench-table"
      />
      <h3>Totals by model</h3>
      <DataGrid
        rows={totals}
        columns={totalColumns}
        rowId={(t) => t.setup.id}
        label="Totals by model"
        testId="bench-totals"
      />
      {!scorable && (
        <p className={c("muted small")}>
          This run is a local file from <code>npm run bench</code>. Save it to
          your account to score it.
        </p>
      )}
    </div>
  );
}

function Score({
  result,
  disabled,
  onSave,
}: {
  result: BenchResult;
  disabled: boolean;
  onSave: (score: number | null, note: string) => Promise<void>;
}) {
  const [note, setNote] = useState(result.note ?? "");
  useEffect(() => setNote(result.note ?? ""), [result.note]);
  return (
    <div className={c("bench-score")}>
      <select
        aria-label="Your score"
        value={result.score ?? ""}
        disabled={disabled}
        onChange={(event) =>
          void onSave(
            event.target.value ? Number(event.target.value) : null,
            note,
          )
        }
      >
        <option value="">Score…</option>
        {Array.from({ length: 10 }, (_, i) => 10 - i).map((n) => (
          <option key={n} value={n}>
            {n}/10
          </option>
        ))}
      </select>
      <input
        type="text"
        maxLength={300}
        placeholder="Note"
        value={note}
        disabled={disabled}
        aria-label="Note"
        onChange={(event) => setNote(event.target.value)}
        onBlur={() =>
          note !== (result.note ?? "") &&
          void onSave(result.score ?? null, note)
        }
      />
    </div>
  );
}
