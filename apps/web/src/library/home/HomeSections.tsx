import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Icon } from "../../app/frame/icons";
import { classes } from "../../app/interaction/classes";
import { LoadFailed } from "../../app/load";
import { useServices } from "../../app/services";
import { t, tn } from "../../i18n";
import { readyChime } from "../../practice/chime";
import { StepPicker, type PickedStep } from "../../practice/StepPicker";
import {
  MAX_DRILLS,
  newDrill,
  newRoutine,
  starterRoutine,
  totalMinutes,
  type RoutineRecord,
} from "../../services/practice/routines/routines";
import { sentOrQueued } from "../../services/firestore/queued-write";
import type { ToolRecord } from "../../services/tools/tools";
import { hasVideoResources } from "../../services/tools/youtube-library";
import { Button, ButtonLink, Section } from "../../ui";
import { timeAgo } from "../export/files";
import { templatePath } from "../practice-pages/practice-routes";
import { templateManifest } from "../templates/templates";
import { useListedTemplates } from "../templates/useTemplateStatus";
import type { ContinueItem } from "./continue-list";
import { DAILY_FIVE } from "./daily-five";
import { Art } from "../../art/Art";
import styles from "./Home.module.css";

const c = classes(styles);

/** 1. Continue: the last few tools, one press each. Shown only once there is something. */
export function HomeContinue({ items }: { items: readonly ContinueItem[] }) {
  if (!items.length) return null;
  return (
    <Section
      title={t("Continue")}
      headingId="continue-title"
      className={c("home-section")}
      data-testid="home-continue"
    >
      <ul className={c("continue-row")}>
        {items.map((item, index) => (
          <li key={item.key}>
            <Link
              to={item.path}
              className={c(`continue-card${index === 0 ? " bright" : ""}`)}
              data-testid="continue-card"
            >
              <Icon name="play" size={16} />
              <span className={c("continue-text")}>
                <strong>{item.title}</strong>
                <span className={c("continue-meta")}>
                  {item.kind === "practiced"
                    ? t("Practiced {when}", { when: timeAgo(item.at) })
                    : t("Opened {when}", { when: timeAgo(item.at) })}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/**
 * 2. Start practicing: the daily five as large cards. `bright`: the metronome is the one dark card, unless
 * Continue above has it.
 */
export function DailyFive({ bright: lead }: { bright: boolean }) {
  const { listed } = useListedTemplates();
  const shown = DAILY_FIVE.filter((tool) => listed(tool.file));
  return (
    <Section
      title={t("Start practicing")}
      headingId="start-title"
      className={c("home-section")}
      action={
        <Link
          to="/templates"
          className={c("see-all")}
          data-testid="browse-templates"
        >
          {t("All tools")} <Icon name="arrow" size={16} />
        </Link>
      }
    >
      <ul className={c("daily-grid")} data-testid="daily-five">
        {shown.map((tool, index) => {
          const title = templateManifest(tool.file)?.title ?? tool.file;
          const bright = lead && index === 0;
          return (
            <li key={tool.file}>
              <Link
                to={templatePath(tool.file)}
                className={c(`daily-card${bright ? " bright" : ""}`)}
                data-testid="daily-card"
                data-file={tool.file}
              >
                <strong>{title}</strong>
                <span className={c("daily-blurb")}>{t(tool.blurb)}</span>
                <Art drawing={tool.art} className={c("daily-art")} />
              </Link>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/**
 * 3. Your routines (D2: for everyone, while Calendar stays in Beta). New routine opens one list where
 * several tools are ticked at once, makes the routine and opens it, with Start at the top.
 */
export function HomeRoutines({ myTools }: { myTools: readonly ToolRecord[] }) {
  const { routines, user } = useServices();
  const navigate = useNavigate();
  const [list, setList] = useState<RoutineRecord[] | null>(null);
  // Kept apart from an empty list: the starter routine is only for someone who has none.
  const [listError, setListError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setListError(null);
    routines.list().then(
      (all) =>
        live &&
        setList(
          all.sort(
            (a, b) =>
              (b.lastPracticedAt ?? b.updatedAt) -
              (a.lastPracticedAt ?? a.updatedAt),
          ),
        ),
      (e: unknown) => {
        if (!live) return;
        setList(null);
        setListError(e ?? new Error("No answer"));
      },
    );
    return () => {
      live = false;
    };
  }, [routines, attempt]);

  async function create(routine: RoutineRecord, then: "edit" | "play") {
    if (then === "play") readyChime();
    setBusy(true);
    setError("");
    try {
      await sentOrQueued(routines.save(routine));
      navigate(
        then === "edit"
          ? `/routines/${routine.id}`
          : `/routines/${routine.id}/play`,
      );
    } catch {
      setBusy(false);
      setError(t("Couldn't save the routine. Try again."));
    }
  }

  function fromSteps(steps: PickedStep[]) {
    const title = steps
      .map((step) => step.title)
      .join(" + ")
      .slice(0, 120);
    void create(
      newRoutine(
        user.id,
        title,
        steps.map((step) => newDrill(step.source, step.title)),
      ),
      "edit",
    );
  }

  return (
    <Section
      title={t("Your routines")}
      headingId="routines-title"
      className={c("home-section")}
      data-testid="home-routines"
      action={
        <Button
          icon={<Icon name="plus" size={16} />}
          data-testid="home-new-routine"
          onClick={() => setPicking(true)}
        >
          {t("New routine")}
        </Button>
      }
    >
      {error && !picking && (
        <p className={c("error small")} role="alert">
          {error}
        </p>
      )}
      {listError ? (
        <LoadFailed
          error={listError}
          onRetry={() => setAttempt((n) => n + 1)}
          what={t("Your routines didn't load.")}
        />
      ) : null}
      {list === null ? (
        // The same height as one row, so nothing below moves when the list arrives.
        <div className={c("routine-placeholder")} aria-hidden="true" />
      ) : list.length === 0 ? (
        <div className={c("routine-empty")}>
          <span>
            {t("A routine plays a few tools in a row, with minutes for each.")}
          </span>
          <Button
            data-testid="home-starter-routine"
            disabled={busy}
            onClick={() => void create(starterRoutine(user.id), "play")}
          >
            {t("Try the 10-minute warm-up")}
          </Button>
        </div>
      ) : (
        <ul className={c("routine-list")} data-testid="home-routine-list">
          {list.map((routine) => {
            const canStart =
              routine.drills.length > 0 || hasVideoResources(routine);
            return (
              <li key={routine.id} className={c("routine-row")}>
                <Link
                  to={`/routines/${routine.id}`}
                  className={c("routine-name")}
                >
                  <strong>{routine.title}</strong>
                  <span className={c("continue-meta")}>
                    {t("{minutes} min", { minutes: totalMinutes(routine) })}
                    {" · "}
                    {tn(routine.drills.length, "{count} step", "{count} steps")}
                    {routine.lastPracticedAt
                      ? ` · ${t("Practiced {when}", { when: timeAgo(routine.lastPracticedAt) })}`
                      : ""}
                  </span>
                </Link>
                {canStart && (
                  <ButtonLink
                    to={`/routines/${routine.id}/play`}
                    onClick={readyChime}
                    icon={<Icon name="play" size={16} />}
                    aria-label={t("Start {routine}", {
                      routine: routine.title,
                    })}
                  >
                    {t("Start")}
                  </ButtonLink>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {picking && (
        <StepPicker
          title={t("New routine: pick its tools")}
          action={t("Create routine")}
          myTools={myTools}
          room={MAX_DRILLS}
          busy={busy}
          error={error}
          onPick={fromSteps}
          onClose={() => {
            setPicking(false);
            setError("");
          }}
        />
      )}
    </Section>
  );
}
