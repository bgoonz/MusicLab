import type { Firestore } from "firebase/firestore";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { useConfirm } from "../app/ConfirmDialog";
import { classes } from "../app/classes";
import { useServices } from "../app/services";
import { useTheme } from "../app/theme";
import { PublishPanel } from "../community/PublishPanel";
import { ToolFrame } from "../sandbox/ToolFrame";
import {
  asNewTool,
  type ToolRecord,
  type ToolVersionRecord,
} from "../services/tools";
import { Badge, Button, Card } from "../ui";
import { DataGrid, type GridColumn } from "../ui/DataGrid";
import { LoadingStatus } from "../ui/LoadingStatus";
import {
  importPromptRun,
  listLocalPromptRuns,
  listPromptRuns,
  loadLocalPromptRun,
  loadPromptRun,
  accountSaver,
  localSaver,
  type PromptSaver,
} from "./bench-store";
import {
  armTotals,
  modelLabel,
  normalizePromptRun,
  pairsOf,
  promptResultKey,
  promptRunTitle,
  resultCost,
  type ArmTotal,
  type Pair,
  type PairRating,
  type PromptBenchResult,
  type PromptBenchRun,
  type PromptRunSummary,
} from "./prompt-bench";
import admin from "./AdminPage.module.css";
import lab from "./ModelLab.module.css";
import styles from "./PromptComparison.module.css";

const c = classes(styles, lab, admin);

const BLIND_KEY = "practice-lab:prompt-bench-blind";

const money = (n: number) =>
  n < 0.1 ? `${(n * 100).toFixed(1)}¢` : `$${n.toFixed(2)}`;
const k = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(2)}M`
    : n >= 1000
      ? `${(n / 1000).toFixed(1)}k`
      : String(n);
const letter = (i: number) => String.fromCharCode(65 + i);

type Where = "account" | "local";

/**
 * Prompt comparison (Investigation 07): the same synthetic fixtures built with each prompt arm on one
 * model, side by side and playable. Blind mode hides which arm made which tool (and its cost) until
 * you rate the pair. Runs come from `npm run bench`; a tool you like can go to the community through
 * the normal publish panel, only when you press Publish.
 */
export function PromptComparison({ db }: { db: Firestore | null }) {
  const [runs, setRuns] = useState<PromptRunSummary[] | null>(null);
  const [selected, setSelected] = useState<{ id: string; where: Where } | null>(
    null,
  );
  const [run, setRun] = useState<PromptBenchRun | null>(null);
  const [message, setMessage] = useState("");
  const [blind, setBlind] = useState(() => {
    try {
      return localStorage.getItem(BLIND_KEY) !== "off";
    } catch {
      return true;
    }
  });
  const fileInput = useRef<HTMLInputElement>(null);

  function changeBlind(on: boolean) {
    setBlind(on);
    try {
      localStorage.setItem(BLIND_KEY, on ? "on" : "off");
    } catch {
      // private window: the choice lasts until reload
    }
  }

  async function refreshRuns(select?: { id: string; where: Where }) {
    const [account, local] = await Promise.all([
      db ? listPromptRuns(db).catch(() => []) : [],
      listLocalPromptRuns(),
    ]);
    const merged = [
      ...account,
      ...local.filter((l) => !account.some((a) => a.id === l.id)),
    ];
    // Dry runs (fake model) only show while there's no real run.
    const all = merged.some((r) => !r.dry)
      ? merged.filter((r) => !r.dry)
      : merged;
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
        ? loadPromptRun(db, selected.id)
        : Promise.resolve(null)
      : loadLocalPromptRun(selected.id)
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
      await importPromptRun(db, run);
      setMessage(`Saved "${promptRunTitle(run)}" to the admin account.`);
      await refreshRuns({ id: run.id, where: "account" });
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
  }

  async function importFile(file: File | undefined) {
    if (!file || !db) return;
    try {
      const imported = normalizePromptRun(JSON.parse(await file.text()));
      if (!imported.results.length) throw new Error("That run has no results.");
      setMessage("Importing…");
      await importPromptRun(db, imported);
      setMessage(`Imported "${promptRunTitle(imported)}".`);
      await refreshRuns({ id: imported.id, where: "account" });
    } catch (e) {
      setMessage(`Couldn't import: ${(e as Error).message}`);
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  // The account on the live site; on the dev server a local run saves into its own file.
  const saver: PromptSaver | null = useMemo(
    () =>
      selected?.where === "account" && db
        ? accountSaver(db)
        : selected?.where === "local" && import.meta.env.DEV
          ? localSaver
          : null,
    [db, selected?.where],
  );

  return (
    <Card
      as="section"
      pad="lg"
      id="prompts"
      className={c("admin-card")}
      aria-labelledby="prompts-title"
    >
      <h2 id="prompts-title">Prompt comparison</h2>
      <p className={c("muted small")}>
        The same practice-tool requests built with today&apos;s full builder
        prompt and a smaller one, on the same model and effort, so the prompt is
        the only difference. Play each pair, say which is better, then see which
        prompt made it and what it cost. Runs come from{" "}
        <code>npm run bench</code>; the requests are made up, with no user data.
      </p>

      <div className={c("row")}>
        <label className={c("row small")}>
          <span>Run</span>
          <select
            data-testid="prompt-run"
            value={selected ? `${selected.where}:${selected.id}` : ""}
            onChange={(event) => {
              const [where, ...id] = event.target.value.split(":");
              setSelected({ where: where as Where, id: id.join(":") });
            }}
          >
            {runs?.length === 0 && <option value="">No runs yet</option>}
            {runs?.map((r) => (
              <option key={`${r.where}:${r.id}`} value={`${r.where}:${r.id}`}>
                {promptRunTitle(r)} ·{" "}
                {r.startedAt ? new Date(r.startedAt).toLocaleString() : r.id}
                {r.where === "local" ? " · this computer" : ""}
              </option>
            ))}
          </select>
        </label>
        {db && selected?.where === "local" && run && (
          <Button
            size="sm"
            data-testid="prompt-save"
            onClick={() => void saveToAccount()}
          >
            Save to account
          </Button>
        )}
        {db && (
          <Button size="sm" onClick={() => fileInput.current?.click()}>
            Import a run file
          </Button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => void importFile(event.target.files?.[0])}
        />
        <label className={c("row small")}>
          <input
            type="checkbox"
            data-testid="prompt-blind"
            checked={blind}
            onChange={(event) => changeBlind(event.target.checked)}
          />
          Blind (hide which prompt made each tool until you rate the pair)
        </label>
      </div>
      {message && (
        <p className={c("small")} role="status">
          {message}
        </p>
      )}

      {/* Cost per prompt gives the arms away, so it waits while blind. */}
      {!blind && runs && runs.length > 0 && <AcrossRuns runs={runs} />}

      {run ? (
        <RunView
          key={`${selected?.where}:${run.id}`}
          db={db}
          run={run}
          blind={blind}
          saver={saver}
          onChange={(next) => {
            setRun(next);
            setRuns(
              (list) =>
                list?.map((r) =>
                  r.id === next.id && r.where === selected?.where
                    ? { ...r, ratings: next.ratings, totals: armTotals(next) }
                    : r,
                ) ?? list,
            );
          }}
        />
      ) : runs?.length ? (
        <LoadingStatus>Loading…</LoadingStatus>
      ) : runs ? (
        <p className={c("muted small")}>
          No runs yet. Run <code>npm run bench -- --dry</code> to try the
          plumbing, or a paid run with Bryan&apos;s OK.
        </p>
      ) : null}
    </Card>
  );
}

// ---------- totals ----------

type TotalRow = ArmTotal & { runId: string; dry: boolean };

function totalColumns(showRun: boolean): GridColumn<TotalRow>[] {
  return [
    ...(showRun
      ? [
          {
            colId: "model",
            headerName: "Model",
            minWidth: 150,
            valueGetter: (p: { data?: TotalRow }) =>
              p.data &&
              `${modelLabel(p.data.model)} · ${p.data.effort}${p.data.dry ? " (dry)" : ""}`,
          } as GridColumn<TotalRow>,
        ]
      : []),
    { field: "arm", headerName: "Prompt", minWidth: 110 },
    {
      colId: "passed",
      headerName: "Built",
      minWidth: 110,
      valueGetter: (p) => p.data && `${p.data.passed}/${p.data.evaluations}`,
    },
    {
      field: "firstPass",
      headerName: "First try",
      minWidth: 90,
      type: "rightAligned",
    },
    {
      field: "cost",
      headerName: "Cost",
      minWidth: 90,
      type: "rightAligned",
      valueFormatter: (p) => money(Number(p.value ?? 0)),
    },
    {
      field: "costPerPass",
      headerName: "Per built tool",
      minWidth: 120,
      type: "rightAligned",
      valueFormatter: (p) =>
        typeof p.value === "number" ? money(p.value) : "–",
    },
    {
      field: "calls",
      headerName: "Calls",
      minWidth: 80,
      type: "rightAligned",
    },
    {
      field: "cacheWrite",
      headerName: "Cache write",
      minWidth: 110,
      type: "rightAligned",
      valueFormatter: (p) => k(Number(p.value ?? 0)),
      hideBelow: 520,
    },
    {
      field: "cacheRead",
      headerName: "Cache read",
      minWidth: 110,
      type: "rightAligned",
      valueFormatter: (p) => k(Number(p.value ?? 0)),
      hideBelow: 520,
    },
    {
      field: "seconds",
      headerName: "Avg time",
      minWidth: 100,
      type: "rightAligned",
      valueFormatter: (p) => `${Math.round(Number(p.value ?? 0))}s`,
      hideBelow: 520,
    },
    {
      colId: "wins",
      headerName: "Won",
      minWidth: 90,
      type: "rightAligned",
      valueGetter: (p) =>
        p.data && (p.data.rated ? `${p.data.wins}/${p.data.rated}` : "–"),
    },
    {
      field: "score",
      headerName: "Score",
      minWidth: 90,
      type: "rightAligned",
      valueFormatter: (p) =>
        typeof p.value === "number" ? `${p.value.toFixed(1)}/10` : "–",
      hideBelow: 520,
    },
  ];
}

function AcrossRuns({ runs }: { runs: PromptRunSummary[] }) {
  const rows = useMemo<TotalRow[]>(
    () =>
      runs.flatMap((r) =>
        (r.totals ?? []).map((t) => ({
          ...t,
          runId: `${r.where}:${r.id}`,
          dry: r.dry,
        })),
      ),
    [runs],
  );
  const columns = useMemo(() => totalColumns(true), []);
  if (!rows.length) return null;
  return (
    <details className={c("bench-new")} data-testid="prompt-across">
      <summary>Totals per model and prompt, every run</summary>
      <DataGrid
        rows={rows}
        columns={columns}
        rowId={(t) => `${t.runId}:${t.arm}`}
        label="Totals per model and prompt"
      />
    </details>
  );
}

// ---------- one run ----------

function RunView({
  db,
  run,
  blind,
  saver,
  onChange,
}: {
  db: Firestore | null;
  run: PromptBenchRun;
  blind: boolean;
  saver: PromptSaver | null;
  onChange: (run: PromptBenchRun) => void;
}) {
  const pairs = useMemo(() => pairsOf(run, blind), [run, blind]);
  const totals = useMemo<TotalRow[]>(
    () => armTotals(run).map((t) => ({ ...t, runId: run.id, dry: run.dry })),
    [run],
  );
  const columns = useMemo(() => totalColumns(false), []);
  const rated = Object.keys(run.ratings ?? {}).length;
  // In blind mode the totals give the arms away, so they wait until every pair is rated.
  const showTotals = !blind || rated >= pairs.length;

  return (
    <div className={c("bench-run")}>
      <h3 data-testid="prompt-run-heading">
        {modelLabel(run.settings.model)} run: {rated} of {pairs.length} pairs
        rated
      </h3>
      <p className={c("muted small")} data-testid="prompt-run-meta">
        {modelLabel(run.settings.model)} at {run.settings.effort} effort ·{" "}
        {run.results.length} tools · commit <code>{run.commit}</code>
        {run.capUsd !== null ? ` · cap $${run.capUsd}` : ""}
        {run.keySpendUsd !== undefined
          ? ` · OpenRouter counted ${money(run.keySpendUsd)}`
          : ""}
        {run.dry ? " · dry run (fake model, no spend)" : ""}
        {run.stoppedBecause ? ` · stopped early: ${run.stoppedBecause}` : ""}
        {` · ${rated} of ${pairs.length} pairs rated`}
      </p>
      {!saver && (
        <p className={c("muted small")}>
          This run is a file on this computer. Save it to the account to rate
          pairs and score tools.
        </p>
      )}
      <CopyRatings run={run} />

      <h3>Totals for this run</h3>
      {showTotals ? (
        <DataGrid
          rows={totals}
          columns={columns}
          rowId={(t) => t.arm}
          label="Totals per prompt"
          testId="prompt-totals"
        />
      ) : (
        <p className={c("muted small")} data-testid="prompt-totals-hidden">
          Hidden while blind: rate every pair (or turn Blind off) to see cost
          and wins per prompt.
        </p>
      )}

      <h3>Pairs</h3>
      <div className={c("pairs")}>
        {pairs.map((pair) => (
          <PairView
            key={pair.key}
            db={db}
            run={run}
            pair={pair}
            blind={blind}
            saver={saver}
            onChange={onChange}
          />
        ))}
      </div>
    </div>
  );
}

function PairView({
  db,
  run,
  pair,
  blind,
  saver,
  onChange,
}: {
  db: Firestore | null;
  run: PromptBenchRun;
  pair: Pair;
  blind: boolean;
  saver: PromptSaver | null;
  onChange: (run: PromptBenchRun) => void;
}) {
  const rating = run.ratings?.[pair.key];
  const hidden = blind && !rating;
  const [choice, setChoice] = useState("");
  const [note, setNote] = useState(rating?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = (i: number) =>
    hidden
      ? `Tool ${letter(i)}`
      : (pair.results[i]?.arm ?? run.arms[i]?.variant ?? letter(i));
  const fixture = pair.fixture;

  async function rate() {
    if (!saver || !choice) return;
    // Choices name the shown position; the rating keeps the arm, so it survives a reshuffle.
    const winner =
      choice === "same" || choice === "neither"
        ? choice
        : (pair.results[Number(choice)]?.arm ?? "");
    if (!winner) return;
    setBusy(true);
    setError("");
    try {
      const next = await saver.rate(run, pair.key, {
        winner,
        ...(note.trim() ? { note: note.trim().slice(0, 300) } : {}),
        at: Date.now(),
      } satisfies PairRating);
      onChange(next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      className={c("pair")}
      data-testid="prompt-pair"
      aria-label={`Pair ${pair.fixtureId}`}
    >
      <header className={c("pair-head")}>
        <div>
          <strong>{fixture?.prompt ?? pair.fixtureId}</strong>
          <div className={c("muted small")}>
            <Badge>{fixture?.mode ?? "fixture"}</Badge> {pair.fixtureId}
            {fixture?.base ? ` · starts from ${fixture.base}` : ""}
            {pair.rep > 1 ? ` · repeat ${pair.rep}` : ""}
          </div>
        </div>
        {fixture?.checks.length ? (
          <details className={c("small")}>
            <summary>What to check</summary>
            <ul>
              {fixture.checks.map((check) => (
                <li key={check}>{check}</li>
              ))}
              {fixture.errors?.map((e) => (
                <li key={e}>
                  Fixes: <code>{e}</code>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </header>

      <div className={c("pair-tools")}>
        {pair.results.map((result, i) => (
          <ToolSide
            key={result ? promptResultKey(result) : i}
            db={db}
            run={run}
            result={result}
            name={name(i)}
            hidden={hidden}
            saver={saver}
            onChange={onChange}
          />
        ))}
      </div>

      {rating ? (
        <p className={c("small")} data-testid="prompt-rating">
          Rated:{" "}
          <strong>
            {rating.winner === "same"
              ? "about the same"
              : rating.winner === "neither"
                ? "neither works"
                : `${rating.winner} better`}
          </strong>
          {rating.note ? ` · ${rating.note}` : ""}
        </p>
      ) : (
        <fieldset className={c("pair-rate")} disabled={!saver || busy}>
          <legend className={c("small")}>Which is better?</legend>
          {pair.results.map((_, i) => (
            <label key={i} className={c("inline small")}>
              <input
                type="radio"
                name={`rate-${run.id}-${pair.key}`}
                value={String(i)}
                checked={choice === String(i)}
                onChange={() => setChoice(String(i))}
              />
              {name(i)}
            </label>
          ))}
          <label className={c("inline small")}>
            <input
              type="radio"
              name={`rate-${run.id}-${pair.key}`}
              checked={choice === "same"}
              onChange={() => setChoice("same")}
            />
            About the same
          </label>
          <label className={c("inline small")}>
            <input
              type="radio"
              name={`rate-${run.id}-${pair.key}`}
              checked={choice === "neither"}
              onChange={() => setChoice("neither")}
            />
            Neither works
          </label>
          <input
            type="text"
            maxLength={300}
            placeholder="Note (optional)"
            aria-label="Note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <Button
            size="sm"
            variant="primary"
            data-testid="prompt-rate"
            disabled={!choice}
            onClick={() => void rate()}
          >
            {blind ? "Rate and reveal" : "Rate"}
          </Button>
          {error && <span className={c("error small")}>{error}</span>}
        </fieldset>
      )}
    </article>
  );
}

function ToolSide({
  db,
  run,
  result,
  name,
  hidden,
  saver,
  onChange,
}: {
  db: Firestore | null;
  run: PromptBenchRun;
  result: PromptBenchResult | undefined;
  name: string;
  hidden: boolean;
  saver: PromptSaver | null;
  onChange: (run: PromptBenchRun) => void;
}) {
  const { progress } = useServices();
  const { theme } = useTheme();
  const [view, setView] = useState<"none" | "play" | "code">("none");
  const [errors, setErrors] = useState(0);
  const cost = result ? resultCost(result) : null;

  if (!result)
    return (
      <div className={c("side")}>
        <strong>{name}</strong>
        <span className={c("muted small")}>
          Not run (the run stopped first).
        </span>
      </div>
    );

  return (
    <div className={c("side")} data-testid="prompt-side">
      <div className={c("row spread")}>
        <strong data-testid="prompt-side-name">{name}</strong>
        {result.ok ? (
          <Badge tone="good">Built</Badge>
        ) : (
          <Badge tone="bad">Failed</Badge>
        )}
      </div>
      {result.ok && result.tool ? (
        <>
          <span className={c("small")}>{result.tool.manifest.title}</span>
          {!hidden && cost && (
            <span className={c("muted small")} data-testid="prompt-side-cost">
              {money(cost.cost)} · {cost.calls}{" "}
              {cost.calls === 1 ? "call" : "calls"}
              {cost.firstPass ? " · first try" : " · needed a fix"} · cache{" "}
              {k(cost.cacheWrite)} written, {k(cost.cacheRead)} read ·{" "}
              {k(cost.completionTokens)} out · {Math.round(result.seconds)}s
              {cost.unknown ? ` · ${cost.unknown} without a cost` : ""}
            </span>
          )}
          <div className={c("row")}>
            <Button
              size="sm"
              variant={view === "play" ? "secondary" : "primary"}
              data-testid="prompt-play"
              onClick={() => setView(view === "play" ? "none" : "play")}
            >
              {view === "play" ? "Stop" : "Play"}
            </Button>
            <Button
              size="sm"
              onClick={() => setView(view === "code" ? "none" : "code")}
            >
              {view === "code" ? "Hide code" : "Code"}
            </Button>
            <Score
              result={result}
              disabled={!saver}
              onSave={async (score) => {
                if (!saver) return;
                await saver.score(run, result, score);
                onChange({
                  ...run,
                  results: run.results.map((r) =>
                    promptResultKey(r) === promptResultKey(result)
                      ? { ...r, score: score ?? undefined }
                      : r,
                  ),
                });
              }}
            />
          </div>
          {view === "play" && (
            <>
              <span className={c(`small ${errors ? "error" : "muted"}`)}>
                {errors ? `${errors} errors while running` : "No errors so far"}
              </span>
              <div className={c("bench-stage side-stage")}>
                <ToolFrame
                  tool={result.tool}
                  countFailures={false}
                  theme={theme}
                  progress={progress}
                  onEvent={(event) => {
                    if (
                      event.kind === "error" ||
                      (event.kind === "console" && event.level === "error")
                    )
                      setErrors((n) => n + 1);
                  }}
                />
              </div>
            </>
          )}
          {view === "code" && (
            <pre className={c("bench-code")}>{result.tool.html}</pre>
          )}
          {db && !run.dry && (
            <PublishFromComparison run={run} result={result} />
          )}
        </>
      ) : (
        <span className={c("error small")} title={result.error}>
          {result.error?.slice(0, 200) ?? "No tool came back."}
          {!hidden && cost
            ? ` · ${money(cost.cost)} over ${cost.calls} calls`
            : ""}
        </span>
      )}
    </div>
  );
}

function Score({
  result,
  disabled,
  onSave,
}: {
  result: PromptBenchResult;
  disabled: boolean;
  onSave: (score: number | null) => Promise<void>;
}) {
  return (
    <select
      className={c("side-score")}
      aria-label="Your score"
      value={result.score ?? ""}
      disabled={disabled}
      onChange={(event) =>
        void onSave(event.target.value ? Number(event.target.value) : null)
      }
    >
      <option value="">Score…</option>
      {Array.from({ length: 10 }, (_, i) => 10 - i).map((n) => (
        <option key={n} value={n}>
          {n}/10
        </option>
      ))}
    </select>
  );
}

/**
 * Keep a tool from the comparison (Bryan, 11 December: "the option to actually add them to my library if I
 * like them"): Add to my tools saves it as a copy in Your tools. Publish… does the same after asking, then
 * opens the usual publish panel, with the automatic check, tags and its own Publish button. Nothing is
 * published until you press that.
 */
function PublishFromComparison({
  run,
  result,
}: {
  run: PromptBenchRun;
  result: PromptBenchResult;
}) {
  const { tools, user } = useServices();
  const { confirm, dialog } = useConfirm();
  const [saved, setSaved] = useState<{
    record: ToolRecord;
    version: ToolVersionRecord;
  } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");

  if (user.isGuest || !result.tool) return null;

  async function keep() {
    if (saved) return saved;
    setState("busy");
    try {
      const kept = await tools.addVersion({
        tool: asNewTool(result.tool!),
        label: `From the prompt comparison (${result.fixtureId}, ${result.arm}, ${modelLabel(run.settings.model)})`,
        kind: "copied",
        ...(result.usage ? { usage: result.usage } : {}),
      });
      setSaved(kept);
      setState("idle");
      return kept;
    } catch {
      setState("error");
      return null;
    }
  }

  async function publish() {
    const tool = result.tool!;
    if (
      !saved &&
      !(await confirm({
        title: `Add "${tool.manifest.title}" to your tools?`,
        body: (
          <p>
            It is saved to your tools as a copy, so it can be published like any
            tool you made. The publish panel opens next; nothing goes to the
            community until you press Publish there.
          </p>
        ),
        action: "Add to my tools",
        tone: "primary",
      }))
    )
      return;
    if (await keep()) setPublishing(true);
  }

  return (
    <div className={c("side-publish")}>
      {dialog}
      {saved && (
        <span className={c("small")} data-testid="prompt-kept">
          In your tools: <Link to={`/t/${saved.record.id}`}>open it</Link>.
        </span>
      )}
      {saved && publishing ? (
        <PublishPanel record={saved.record} version={saved.version} />
      ) : (
        <span className={c("row")}>
          {!saved && (
            <Button
              size="sm"
              data-testid="prompt-keep"
              disabled={state === "busy"}
              onClick={() => void keep()}
            >
              Add to my tools
            </Button>
          )}
          <Button
            size="sm"
            data-testid="prompt-publish"
            disabled={state === "busy"}
            onClick={() => void publish()}
          >
            Publish…
          </Button>
        </span>
      )}
      {state === "error" && (
        <span className={c("error small")}>
          Couldn&apos;t add it to your tools. Try again.
        </span>
      )}
    </div>
  );
}

/**
 * Every rating and score of a run as plain text, to paste into a chat with Claude Code for analysis
 * (the live site's ratings are in the admin account, which Claude can't read).
 */
function CopyRatings({ run }: { run: PromptBenchRun }) {
  const [copied, setCopied] = useState("");
  const rated = Object.keys(run.ratings ?? {}).length;
  const scored = run.results.filter((r) => typeof r.score === "number").length;
  if (!rated && !scored) return null;

  async function copy() {
    const lines = [
      `Prompt comparison ratings: ${run.id} (${promptRunTitle(run)})`,
      ...pairsOf(run, false).map((pair) => {
        const rating = run.ratings?.[pair.key];
        const scores = pair.results
          .map((r) =>
            r
              ? `${r.arm} ${typeof r.score === "number" ? `${r.score}/10` : "–"}`
              : "",
          )
          .filter(Boolean)
          .join(", ");
        return `${pair.fixtureId}: ${rating ? `winner ${rating.winner}` : "not rated"}; scores ${scores}${rating?.note ? `; note: ${rating.note}` : ""}`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied("Copied. Paste it into the chat.");
    } catch {
      setCopied("Couldn't copy here.");
    }
  }

  return (
    <p className={c("row small")}>
      <Button size="sm" data-testid="prompt-copy" onClick={() => void copy()}>
        Copy ratings
      </Button>
      <span className={c("muted")}>
        {rated} pairs rated, {scored} tools scored{copied ? ` · ${copied}` : ""}
      </span>
    </p>
  );
}
