import type { Tool } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import {
  MAX_DRILLS,
  applyRoutineEdit,
  changeRoutine,
  editRoutine,
  drillSettings,
  loadDrillTool,
  newDrill,
  sourceKey,
  totalMinutes,
  withDrillSettings,
  type Drill,
  type RoutineEdit,
  type RoutineRecord,
} from "../services/practice/routines/routines";
import type { ToolRecord } from "../services/tools/tools";
import { SettingsForm } from "./SettingsForm";
import { StepPicker, type PickedStep } from "./StepPicker";
import { Icon } from "../app/frame/icons";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/interaction/classes";
import { Button, Card, Field } from "../ui";
import { BoundedNumber } from "../ui/BoundedNumber";
import { DRILL_PLANNED_MAX_MINUTES } from "../services/practice/drill-timer";
import styles from "./RoutinePage.module.css";
import { readyChime } from "./chime";
import { SharePanel } from "./SharePanel";
import { unshareRoutine } from "../services/practice/routines/shared-routines";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { VideoResources } from "../videos/VideoResources";
import { hasVideoResources } from "../services/tools/youtube-library";
import { PageLoadFailed, PageLoading, pageRead, useSlow } from "../app/load";
import { MissingItem, deviceRoutine } from "../app/account/MissingItem";
import { explainActionError, explainError } from "../app/load-state";
import { RetryNotice } from "../app/interaction/undo-and-retry/RetryNotice";
import { t } from "../i18n";
import { showNotice, showUndo } from "../app/interaction/undo-and-retry/undo";
import { sentOrQueued } from "../services/firestore/queued-write";

const c = classes(styles);

/** A drill's tool once asked for: null when it's gone. */
type LoadedTool = Tool | null | "loading" | "failed";

/** Edit a routine: its drills, their minutes, goals and preset settings. Changes save as you go. */
export function RoutinePage() {
  const { routineId } = useParams();
  const { user } = useServices();
  if (!routineId) return null;
  return (
    <RoutineDetail key={`${user.id}:${routineId}`} routineId={routineId} />
  );
}

function RoutineDetail({ routineId }: { routineId: string }) {
  const { confirm, dialog } = useConfirm();
  usePageMeta("Routine | Practice Lab", "Edit a practice routine.", {
    index: false,
  });
  const { routines, tools, db, user } = useServices();
  const navigate = useNavigate();
  const [deleteError, setDeleteError] = useState("");
  const [sharePlace, setSharePlace] = useState<HTMLElement | null>(null);
  const [routine, setRoutine] = useState<RoutineRecord | null | undefined>(
    undefined,
  );
  // A failed read says why and offers Retry, never an empty page (pass 3, B1).
  const [loadError, setLoadError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt((n) => n + 1);
  const slow = useSlow(routine === undefined && !loadError, attempt);
  const [myTools, setMyTools] = useState<ToolRecord[]>([]);
  const [picking, setPicking] = useState(false);
  const [loaded, setLoaded] = useState<Record<string, LoadedTool>>({});
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">(
    "saved",
  );
  const [saveError, setSaveError] = useState("");
  const timer = useRef<number | null>(null);
  const latest = useRef<RoutineRecord | null>(null);
  /** The routine as last read or saved: what differs from it was changed on this page (applyRoutineEdit). */
  const stored = useRef<RoutineEdit | null>(null);
  const writes = useRef(Promise.resolve());
  const mounted = useRef(true);
  const onScreen = useRef(routine);
  onScreen.current = routine;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    setRoutine(undefined);
    setLoadError(null);
    pageRead(() => routines.get(routineId)).then(
      (found) => {
        if (!live) return;
        stored.current = found;
        setRoutine(found);
      },
      (error: unknown) => live && setLoadError(error ?? new Error("No answer")),
    );
    // Only for the step picker: without it, the picker offers templates alone.
    tools.list().then(
      (list) => live && setMyTools(list),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [routineId, routines, tools, attempt]);

  // Each drill's tool, for its title and declared settings.
  useEffect(() => {
    for (const drill of routine?.drills ?? []) {
      const key = sourceKey(drill.source);
      if (key in loaded) continue;
      setLoaded((current) => ({ ...current, [key]: "loading" }));
      void loadDrillTool(drill.source, tools)
        .catch(() => "failed" as const)
        .then((tool) => setLoaded((current) => ({ ...current, [key]: tool })));
    }
  }, [routine, tools, loaded]);

  // Save shortly after the last change, and right away when leaving the page.
  async function flush(closing = false) {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    if (!latest.current) return writes.current;
    const toSave = latest.current;
    latest.current = null;
    // A page that is closing has no time for the save before this one.
    const before = closing ? Promise.resolve() : writes.current;
    const write = before.then(async () => {
      try {
        // On top of what another tab or device saved meanwhile. Offline the edit waits on this device, and is laid
        // over the routine as it is once there is a connection: the next edit and Start don't wait for it.
        const { title, drills } = await editRoutine(
          routines,
          toSave.id,
          stored.current ?? toSave,
          toSave,
        );
        const next = { title, drills };
        stored.current = next;
        const merge = (r: RoutineRecord): RoutineRecord => ({
          ...r,
          ...applyRoutineEdit(next, toSave, r),
        });
        if (latest.current) latest.current = merge(latest.current);
        setRoutine((r) => r && merge(r));
        if (writes.current === write && !latest.current) setSaveState("saved");
      } catch (error) {
        // Kept for the next change, Try again, Start or leaving the page, whichever comes first.
        if (!latest.current) {
          latest.current = toSave;
          setSaveError(explainError(error));
          setSaveState("error");
        }
        // The page with Try again has gone, and the change with it.
        if (!mounted.current)
          showNotice(
            explainActionError(t("Couldn't save the routine."), error),
          );
      }
    });
    writes.current = write;
    return write;
  }
  function saveAgain() {
    setSaveState("saving");
    void flush();
  }
  // Leaving uses the newest flush: `routines` changes once a signed-in account has loaded.
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(
    () => () => {
      void flushRef.current();
    },
    [],
  );
  // Closing the tab: the edit is kept on the device now, and what doesn't get through goes next time.
  useEffect(() => {
    const hide = () => void flushRef.current(true);
    window.addEventListener("pagehide", hide);
    return () => window.removeEventListener("pagehide", hide);
  }, []);

  function update(change: (r: RoutineRecord) => RoutineRecord) {
    setRoutine((current) => {
      if (!current) return current;
      const next = change(current);
      latest.current = next;
      setSaveState("saving");
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), 600);
      return next;
    });
  }
  const updateDrill = (id: string, change: Partial<Drill>) =>
    update((r) => ({
      ...r,
      drills: r.drills.map((d) => (d.id === id ? { ...d, ...change } : d)),
    }));
  const move = (index: number, by: -1 | 1) =>
    update((r) => {
      const drills = [...r.drills];
      const [drill] = drills.splice(index, 1);
      drills.splice(index + by, 0, drill!);
      return { ...r, drills };
    });

  /** A step goes at once; the Undo message puts it back where it was, even after leaving the page. */
  function removeDrill(drill: Drill, index: number) {
    update((r) => ({
      ...r,
      drills: r.drills.filter((d) => d.id !== drill.id),
    }));
    let full = false;
    const putBack = (r: RoutineRecord): RoutineRecord => {
      if (r.drills.some((d) => d.id === drill.id)) return r;
      if (r.drills.length >= MAX_DRILLS) {
        full = true;
        return r;
      }
      const drills = [...r.drills];
      drills.splice(Math.min(index, drills.length), 0, drill);
      return { ...r, drills };
    };
    showUndo({
      message: t('Removed "{title}" from the routine.', { title: drill.title }),
      onUndo: async () => {
        if (mounted.current) {
          full = (onScreen.current?.drills.length ?? 0) >= MAX_DRILLS;
          if (!full) update(putBack);
        } else {
          // Left the page: its last save may still be on its way, so wait for it to land first.
          await writes.current;
          const stored = await routines.get(routineId);
          if (!stored) throw new Error(t("Routine no longer available"));
          await changeRoutine(routines, stored, putBack);
        }
        if (full)
          showNotice(
            t(
              "A routine holds {count} steps. Take one out before bringing this one back.",
              { count: MAX_DRILLS },
            ),
          );
      },
    });
  }

  /** Steps ticked in the step picker, added in the order they were ticked. */
  function addSteps(steps: PickedStep[]) {
    update((r) => ({
      ...r,
      drills: [
        ...r.drills,
        ...steps.map((step) => newDrill(step.source, step.title)),
      ].slice(0, MAX_DRILLS),
    }));
  }

  async function remove() {
    if (
      !routine ||
      !(await confirm({
        title: `Delete the routine "${routine.title}"?`,
        body: (
          <p>
            Your practice history stays. If you shared it with students, the
            link stops working, and the recaps they sent you through it are
            deleted for good.
          </p>
        ),
        action: "Delete routine",
      }))
    )
      return;
    const typed = latest.current;
    latest.current = null;
    await flush();
    const unsaved = typed ?? latest.current;
    latest.current = null;
    setDeleteError("");
    try {
      // A share must not outlive its routine (nothing would lead back to it to stop it).
      if (db && !user.isGuest) await unshareRoutine(db, user.id, routine.id);
      await sentOrQueued(routines.remove(routine.id));
    } catch (error) {
      setDeleteError(
        explainActionError(t("Couldn't delete the routine."), error),
      );
      // The routine stays, and so does an edit that was still to be saved.
      latest.current ??= unsaved;
      void flush();
      return;
    }
    navigate("/calendar");
  }

  const back = { to: "/calendar", label: t("Back to the calendar") };
  if (loadError)
    return <PageLoadFailed error={loadError} onRetry={retry} back={back} />;
  if (routine === undefined) return <PageLoading slow={slow} onRetry={retry} />;
  if (routine === null)
    return (
      <MissingItem
        id={routineId}
        find={deviceRoutine}
        detail={t("This routine may have been deleted.")}
        onMoved={retry}
        back={back}
      />
    );

  return (
    <main className={c("page routine-editor")}>
      {dialog}
      <div className={c("tool-head")}>
        <div className={c("grow")}>
          <p className={c("crumbs")}>
            <Link to="/calendar">Calendar</Link>
          </p>
          <input
            className={c("title-input")}
            aria-label="Routine name"
            data-testid="routine-title"
            maxLength={120}
            value={routine.title}
            onChange={(event) =>
              update((r) => ({ ...r, title: event.target.value }))
            }
          />
          <p className={c("muted small")}>
            {totalMinutes(routine)} min · {routine.drills.length}{" "}
            {routine.drills.length === 1 ? "drill" : "drills"} ·{" "}
            <span data-testid="save-state">
              {saveState === "saving"
                ? "Saving…"
                : saveState === "error"
                  ? "Couldn't save"
                  : "Saved"}
            </span>
            {saveState === "error" && (
              <>
                {" "}
                <RetryNotice
                  message={t("Couldn't save the routine.")}
                  detail={saveError}
                  onRetry={saveAgain}
                  whenClosed={
                    <Button variant="link" onClick={saveAgain}>
                      {t("Try again")}
                    </Button>
                  }
                />
              </>
            )}
          </p>
        </div>
        <div className={c("row routine-actions")}>
          <Button
            variant="primary"
            data-testid="play-routine"
            disabled={!routine.drills.length && !hasVideoResources(routine)}
            onClick={() => {
              readyChime();
              void flush().then(() => navigate(`/routines/${routine.id}/play`));
            }}
          >
            Start
          </Button>
          {/* SharePanel's button comes here; the panel itself opens under the heading. */}
          <span className={c("share-place")} ref={setSharePlace} />
          <Button variant="danger" onClick={() => void remove()}>
            Delete
          </Button>
        </div>
      </div>
      {deleteError && (
        <p className={c("error small")} role="alert">
          {deleteError}
        </p>
      )}

      <SharePanel
        key={routine.id}
        routine={routine}
        flush={flush}
        buttonPlace={sharePlace}
      />
      {routine.sharedFrom && (
        <p className={c("muted small")}>
          {/* The teacher's note is only there, and says what they wrote last. */}
          From{" "}
          <Link to={`/shared/${routine.sharedFrom.id}`}>
            {routine.sharedFrom.ownerName}'s shared routine
          </Link>
          .
        </p>
      )}

      <ol className={c("drills")} data-testid="drills">
        {routine.drills.map((drill, index) => {
          const entry = loaded[sourceKey(drill.source)];
          const tool = typeof entry === "object" ? entry : null;
          const fields = tool?.manifest.settings ?? [];
          return (
            <Card
              as="li"
              pad="sm"
              key={drill.id}
              className={c("drill")}
              data-testid="drill"
            >
              <div className={c("drill-head")}>
                <span className={c("drill-number")}>{index + 1}</span>
                <strong>{tool?.manifest.title ?? drill.title}</strong>
                {entry === null && (
                  <span className={c("error small")}>Tool not found</span>
                )}
                {entry === "failed" && (
                  <span className={c("error small")}>
                    {t("The tool didn't load.")}{" "}
                    <Button
                      variant="link"
                      onClick={() =>
                        setLoaded((now) =>
                          Object.fromEntries(
                            Object.entries(now).filter(
                              ([, tool]) => tool !== "failed",
                            ),
                          ),
                        )
                      }
                    >
                      {t("Try again")}
                    </Button>
                  </span>
                )}
                <label className={c("drill-minutes")}>
                  <BoundedNumber
                    min={1}
                    max={DRILL_PLANNED_MAX_MINUTES}
                    value={drill.minutes}
                    aria-label={`Minutes for ${drill.title}`}
                    commitWhenRemoved
                    onCommit={(minutes) => updateDrill(drill.id, { minutes })}
                  />
                  <span>min</span>
                </label>
                <div className={c("row")}>
                  <button
                    type="button"
                    aria-label={`Move ${drill.title} up`}
                    // Not disabled: a step that reaches the end would take the keyboard's place with it.
                    aria-disabled={index === 0 || undefined}
                    onClick={() => index > 0 && move(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${drill.title} down`}
                    aria-disabled={
                      index === routine.drills.length - 1 || undefined
                    }
                    onClick={() =>
                      index < routine.drills.length - 1 && move(index, 1)
                    }
                  >
                    ↓
                  </button>
                  <Button
                    variant="danger"
                    aria-label={`Remove ${drill.title}`}
                    onClick={() => removeDrill(drill, index)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
              <Field label="Goal">
                <input
                  type="text"
                  maxLength={300}
                  value={drill.goal}
                  placeholder="What to focus on in this drill"
                  onChange={(event) =>
                    updateDrill(drill.id, { goal: event.target.value })
                  }
                />
              </Field>
              {tool?.manifest.review && (
                <label className={c("settings-toggle")}>
                  <input
                    type="checkbox"
                    checked={drill.review !== false}
                    onChange={(event) =>
                      updateDrill(drill.id, { review: event.target.checked })
                    }
                  />
                  <span>Bring back what I missed recently</span>
                </label>
              )}
              {fields.length > 0 ? (
                <SettingsForm
                  idPrefix={drill.id}
                  fields={fields}
                  values={drillSettings(drill)}
                  onChange={(settings) => {
                    const change = withDrillSettings(drill.source, settings);
                    // The same tool under its present name: its form stays on screen.
                    setLoaded((now) => ({
                      ...now,
                      [sourceKey(change.source)]: tool,
                    }));
                    updateDrill(drill.id, change);
                  }}
                />
              ) : tool ? (
                <p className={c("muted small")}>
                  This tool has no presettable settings; it opens as you last
                  left it.
                </p>
              ) : null}
            </Card>
          );
        })}
      </ol>

      <div className={c("add-drill")}>
        <Button
          data-testid="add-steps"
          icon={<Icon name="plus" size={16} />}
          disabled={routine.drills.length >= MAX_DRILLS}
          onClick={() => setPicking(true)}
        >
          {t("Add steps")}
        </Button>
      </div>
      {picking && (
        <StepPicker
          title={t("Add steps")}
          action={t("Add to the routine")}
          myTools={myTools}
          room={MAX_DRILLS - routine.drills.length}
          onPick={(steps) => {
            addSteps(steps);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
      <VideoResources
        resources={routine}
        kind="routine"
        onChange={async (change) => {
          const saved = await changeRoutine(routines, routine, (current) => ({
            ...current,
            ...change(current),
          }));
          setRoutine(
            (current) =>
              current && {
                ...current,
                videos: saved.videos,
                playlistIds: saved.playlistIds,
              },
          );
          return true;
        }}
      />
    </main>
  );
}
