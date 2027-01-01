import type { ModelInfo } from "@practice-lab/protocol";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { AUTO_MODEL, isAuto } from "../../app/ai/ai-progress";
import { menuStep } from "../../app/interaction/menu-keys";
import { focusOpener } from "../../app/interaction/dialogs/Popover";
import { classes } from "../../app/interaction/classes";
import { t } from "../../i18n";
import { AUTO_LABEL, priceLabel } from "./model-choices";
import { MODEL_GUIDE } from "./model-guide";
import styles from "./ModelPicker.module.css";

const c = classes(styles);

/** Who is paying decides what the picker shows (U6). */
export type PickerAccess =
  /** Free builds or free requests: Auto and the short list, no prices. */
  | "free"
  /** Paid credits: the short list, no prices (the Worker only runs the recommended models). */
  | "credits"
  /** The person's own key: the full list with a search box, with prices. */
  | "key";

const GUIDED = new Set(MODEL_GUIDE.map((g) => g.id));

/** "Anthropic: Claude Opus 5.5" → "Claude Opus 5.5". */
const shortName = (m: ModelInfo) => m.name.replace(/^[^:]+:\s*/, "");

interface Row {
  id: string;
  name: string;
  tag?: string;
  price: string;
}

/**
 * The one model picker (Settings, the Workshop's Options and the planner). It shows the current
 * choice, Auto by default, and a "Choose a model" button that opens a short recommended list. With
 * the person's own key the list is every model OpenRouter offers, with a search box; with credits
 * or free builds it stays short (the Worker only runs the recommended models). Prices appear only with the person's own key.
 */
export function ModelPicker({
  models,
  value,
  onChange,
  label,
  testId,
  access,
  defaultOpen = false,
}: {
  models: ModelInfo[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  testId: string;
  access: PickerAccess;
  /** Starts with the list showing (for tests that render the picker once). */
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState("");
  const panelId = useId();
  const byId = new Map(models.map((m) => [m.id, m]));
  const showPrices = access === "key";
  const full = access === "key";

  const recommended: Row[] = MODEL_GUIDE.map((g) => ({
    id: g.id,
    name: g.name,
    tag: g.tag,
    price: showPrices ? priceLabel(byId.get(g.id)) : "",
  }));
  const others: Row[] = full
    ? models
        .filter((m) => !GUIDED.has(m.id) && !m.id.endsWith(":batch"))
        .map((m) => ({
          id: m.id,
          name: shortName(m),
          price: showPrices ? priceLabel(m) : "",
        }))
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];

  const needle = query.trim().toLowerCase();
  const match = (row: Row) =>
    !needle ||
    row.name.toLowerCase().includes(needle) ||
    row.id.toLowerCase().includes(needle);
  const rows = [...recommended, ...others].filter(match);
  // A typed OpenRouter id that isn't listed: own key only.
  const typedId =
    access === "key" && /^[\w.~-]+\/[\w.:~-]+$/.test(query.trim())
      ? query.trim()
      : "";

  const current = isAuto(value)
    ? t(AUTO_LABEL)
    : (rows.find((r) => r.id === value)?.name ??
      [...recommended, ...others].find((r) => r.id === value)?.name ??
      value);

  const root = useRef<HTMLDivElement>(null);
  const pick = (id: string) => {
    // The list goes, so the keyboard goes back to the button.
    focusOpener(root.current);
    onChange(id);
    setOpen(false);
    setQuery("");
  };

  /** The arrow keys only move, as in any list; Enter or Space chooses (on their own the arrows would choose too). */
  function onOptionKey(event: KeyboardEvent<HTMLInputElement>, id: string) {
    if (event.key === "Enter" || (event.key === " " && value === id)) {
      event.preventDefault();
      pick(id);
      return;
    }
    const all = [
      ...(root.current?.querySelectorAll<HTMLInputElement>(
        'input[type="radio"]',
      ) ?? []),
    ];
    const to = menuStep(
      event.key,
      all.indexOf(event.currentTarget),
      all.length,
    );
    if (to === null && !event.key.startsWith("Arrow")) return;
    event.preventDefault();
    if (to !== null) all[to]?.focus();
  }

  const option = (id: string, name: string, extra?: string) => (
    <li key={id}>
      <label className={c("option")}>
        <input
          type="radio"
          name={`${testId}-model`}
          value={id}
          checked={value === id}
          data-testid={`${testId}-option`}
          onChange={() => pick(id)}
          onKeyDown={(event) => onOptionKey(event, id)}
        />
        <span>
          <strong>{name}</strong>
          {extra && <span className={c("extra")}>{extra}</span>}
        </span>
      </label>
    </li>
  );

  return (
    <div
      ref={root}
      className={c("picker")}
      data-testid={testId}
      data-value={value}
    >
      <div className={c("current")}>
        <span className={c("current-name")} data-testid={`${testId}-current`}>
          {current}
        </span>
        <button
          type="button"
          className={c("button-sm")}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`${t("Choose a model")}: ${label}`}
          data-testid={`${testId}-choose`}
          onClick={() => setOpen(!open)}
        >
          {t("Choose a model")}
        </button>
      </div>
      {open && (
        <div
          id={panelId}
          className={c("panel")}
          role="group"
          aria-label={label}
          data-testid={`${testId}-panel`}
        >
          {full && (
            <input
              type="search"
              className={c("search")}
              placeholder={t("Search models")}
              aria-label={t("Search models")}
              data-testid={`${testId}-search`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          )}
          <ul className={c("list")}>
            {!needle && option(AUTO_MODEL, t(AUTO_LABEL))}
            {rows.map((r) =>
              option(
                r.id,
                r.name,
                [r.tag ? t(r.tag) : "", r.price.replace(/^ · /, "")]
                  .filter(Boolean)
                  .join(" · "),
              ),
            )}
            {typedId && !rows.some((r) => r.id === typedId) && (
              <li>
                <button
                  type="button"
                  className={c("button-sm")}
                  data-testid={`${testId}-use-id`}
                  onClick={() => pick(typedId)}
                >
                  {t("Use {id}", { id: typedId })}
                </button>
              </li>
            )}
          </ul>
          {full && rows.length === 0 && !typedId && (
            <p className={c("hint")}>{t("No model matches.")}</p>
          )}
        </div>
      )}
    </div>
  );
}
