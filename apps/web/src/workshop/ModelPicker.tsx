import type { ModelInfo } from "@practice-lab/protocol";
import { useId, useState } from "react";
import { AUTO_MODEL, isAuto } from "../app/ai-progress";
import { classes } from "../app/classes";
import { t } from "../i18n";
import { AUTO_LABEL, priceLabel } from "./model-choices";
import { MODEL_GUIDE } from "./model-guide";
import styles from "./ModelPicker.module.css";

const c = classes(styles);

/** Who is paying decides what the picker shows (U6). */
export type PickerAccess =
  /** Free builds or free requests: Auto and the short list, no prices. */
  | "free"
  /** Paid credits: the short list, with the full list behind "Show all models"; no prices. */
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
  /** Not run for credits: shown but can't be picked. */
  locked: boolean;
}

/**
 * The one model picker (Settings, the Workshop's Options and the planner). It shows the current
 * choice, Auto by default, and a "Choose a model" button that opens a short recommended list. With
 * the person's own key the list is every model OpenRouter offers, with a search box; with credits
 * the full list is behind "Show all models". Prices appear only with the person's own key.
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
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState("");
  const panelId = useId();
  const byId = new Map(models.map((m) => [m.id, m]));
  const showPrices = access === "key";
  const full = access === "key" || (access === "credits" && all);

  const recommended: Row[] = MODEL_GUIDE.map((g) => ({
    id: g.id,
    name: g.name,
    tag: g.tag,
    price: showPrices ? priceLabel(byId.get(g.id)) : "",
    locked: false,
  }));
  const others: Row[] = full
    ? models
        .filter((m) => !GUIDED.has(m.id) && !m.id.endsWith(":batch"))
        .map((m) => ({
          id: m.id,
          name: shortName(m),
          price: showPrices ? priceLabel(m) : "",
          locked: access === "credits",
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

  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery("");
  };

  const option = (id: string, name: string, extra?: string, locked = false) => (
    <li key={id}>
      <label className={c(locked ? "option locked" : "option")}>
        <input
          type="radio"
          name={`${testId}-model`}
          value={id}
          checked={value === id}
          disabled={locked}
          data-testid={`${testId}-option`}
          onChange={() => pick(id)}
        />
        <span>
          <strong>{name}</strong>
          {extra && <span className={c("extra")}>{extra}</span>}
          {locked && (
            <span className={c("extra")}>{t("Needs your own key")}</span>
          )}
        </span>
      </label>
    </li>
  );

  return (
    <div className={c("picker")} data-testid={testId} data-value={value}>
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
                r.locked,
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
          {access === "credits" && (
            <button
              type="button"
              className={c("link")}
              data-testid={`${testId}-more`}
              onClick={() => setAll(!all)}
            >
              {all ? t("Show fewer models") : t("Show all models")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
