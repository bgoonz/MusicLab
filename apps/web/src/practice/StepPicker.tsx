import { useMemo, useState } from "react";
import { Modal } from "../app/interaction/dialogs/Modal";
import { classes } from "../app/interaction/classes";
import { t, tn } from "../i18n";
import { DAILY_FIVE } from "../library/home/daily-five";
import { TEMPLATES } from "../library/templates/templates";
import { useListedTemplates } from "../library/templates/useTemplateStatus";
import type { DrillSource } from "../services/practice/routines/routines";
import type { ToolRecord } from "../services/tools/tools";
import { Button } from "../ui";
import styles from "./StepPicker.module.css";

const c = classes(styles);

export interface PickedStep {
  source: DrillSource;
  title: string;
}

interface Choice extends PickedStep {
  value: string;
}

/**
 * Choose a routine's steps from one list where several tools can be ticked at once (U4 of
 * docs/plans/intuitive-app.md): the daily five first, then the other built-in tools, then yours.
 * Ticks keep the order they were made in, which is the order the steps are added.
 */
export function StepPicker({
  title,
  action,
  myTools,
  room,
  busy = false,
  error = "",
  onPick,
  onClose,
}: {
  title: string;
  /** The button that adds the ticked tools, e.g. "Create routine". */
  action: string;
  myTools: readonly ToolRecord[];
  /** How many more steps the routine can take. */
  room: number;
  busy?: boolean;
  /** Why the ticked tools couldn't be added: the picker lies over the page, which can't say it. */
  error?: string;
  onPick: (steps: PickedStep[]) => void;
  onClose: () => void;
}) {
  // Templates an admin hid or deleted are left out.
  const { listed } = useListedTemplates();
  const [ticked, setTicked] = useState<string[]>([]);
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const daily = new Set<string>(DAILY_FIVE.map((tool) => tool.file));
    const template = (file: string, name: string): Choice => ({
      value: `template:${file}`,
      source: { kind: "template", file },
      title: name,
    });
    const builtIn = TEMPLATES.filter((tpl) => tpl.tool && listed(tpl.file));
    return [
      {
        label: t("Everyday tools"),
        choices: DAILY_FIVE.flatMap((tool) => {
          const found = builtIn.find((tpl) => tpl.file === tool.file);
          return found
            ? [template(found.file, found.tool!.manifest.title)]
            : [];
        }),
      },
      {
        label: t("More built-in tools"),
        choices: builtIn
          .filter((tpl) => !daily.has(tpl.file))
          .map((tpl) => template(tpl.file, tpl.tool!.manifest.title)),
      },
      {
        label: t("Your tools"),
        choices: myTools.map(
          (tool): Choice => ({
            value: `tool:${tool.id}`,
            source: { kind: "tool", id: tool.id },
            title: tool.title,
          }),
        ),
      },
    ];
  }, [listed, myTools]);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (choice: Choice) =>
    words.every((word) => choice.title.toLowerCase().includes(word));
  const all = groups.flatMap((group) => group.choices);
  const full = ticked.length >= room;

  function toggle(value: string, on: boolean) {
    setTicked((list) =>
      on
        ? list.includes(value) || list.length >= room
          ? list
          : [...list, value]
        : list.filter((v) => v !== value),
    );
  }

  return (
    <Modal
      className={c("step-picker")}
      aria-labelledby="step-picker-title"
      data-testid="step-picker"
      onClose={onClose}
    >
      <form
        method="dialog"
        className={c("step-form")}
        onSubmit={(event) => {
          event.preventDefault();
          const steps = ticked.flatMap((value) => {
            const choice = all.find((ch) => ch.value === value);
            return choice
              ? [{ source: choice.source, title: choice.title }]
              : [];
          });
          if (steps.length) onPick(steps);
        }}
      >
        <h2 id="step-picker-title">{title}</h2>
        <p className={c("step-help")}>
          {t("Tick the tools to practice, in the order you want them.")}
        </p>
        <input
          type="search"
          className={c("step-search")}
          aria-label={t("Find a tool")}
          placeholder={t("Find a tool…")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className={c("step-list")}>
          {groups.map((group) => {
            const shown = group.choices.filter(matches);
            if (!shown.length) return null;
            return (
              <fieldset key={group.label} className={c("step-group")}>
                <legend>{group.label}</legend>
                {shown.map((choice) => {
                  const position = ticked.indexOf(choice.value);
                  const on = position >= 0;
                  return (
                    <label key={choice.value} className={c("step-choice")}>
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={!on && full}
                        onChange={(event) =>
                          toggle(choice.value, event.target.checked)
                        }
                      />
                      <span className={c("step-name")}>{choice.title}</span>
                      {on && (
                        <span className={c("step-order")} aria-hidden="true">
                          {position + 1}
                        </span>
                      )}
                    </label>
                  );
                })}
              </fieldset>
            );
          })}
          {!all.some(matches) && (
            <p className={c("step-help")}>
              {t("No tool called “{query}”.", { query })}
            </p>
          )}
        </div>
        <div className={c("step-actions")}>
          {/* In the count's place, so the buttons stay where they are. */}
          {error ? (
            <span className={c("step-count error")} role="alert">
              {error}
            </span>
          ) : (
            <span className={c("step-count")} role="status">
              {ticked.length
                ? tn(
                    ticked.length,
                    "{count} tool ticked",
                    "{count} tools ticked",
                  )
                : t("Nothing ticked yet")}
            </span>
          )}
          <Button onClick={onClose}>{t("Cancel")}</Button>
          <Button
            type="submit"
            variant="primary"
            data-testid="step-picker-add"
            disabled={!ticked.length || busy}
          >
            {action}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
