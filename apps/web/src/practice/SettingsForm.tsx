import {
  optionLabel,
  optionValue,
  resolveSettings,
  type SettingField,
  type SettingValues,
  isEnter,
} from "@practice-lab/protocol";
import { useState } from "react";
import { classes } from "../app/interaction/classes";
import { settingWhileTyping } from "../ui/bounded-number";
import { Card } from "../ui";
import styles from "./SettingsForm.module.css";

const c = classes(styles);

interface SettingsFormProps {
  fields: SettingField[];
  /** Null: the tool opens with its own defaults or the player's last settings. */
  values: SettingValues | null;
  onChange: (values: SettingValues | null) => void;
  idPrefix: string;
  /** Leave out the form's own "Open with these settings" box: the page has its own switch (the Share panel). */
  toggle?: boolean;
}

/**
 * A number that can be typed: digits outside the range stay on screen until the field is left. Clamping each
 * keystroke turned a typed 120 into 300 (the lowest tempo is 40).
 */
function SettingNumber({
  id,
  field,
  value,
  onCommit,
}: {
  id: string;
  field: Extract<SettingField, { type: "number" }>;
  value: number;
  /** Values outside the range are clamped by the form. */
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      id={id}
      type="number"
      min={field.min}
      max={field.max}
      step={field.step ?? 1}
      value={draft ?? String(value)}
      onChange={(event) => {
        const raw = event.target.value;
        setDraft(raw);
        const next = settingWhileTyping(raw, field);
        if (next !== null && next !== value) onCommit(next);
      }}
      onBlur={() => {
        setDraft(null);
        // An emptied box keeps the number it had.
        const next = Number(draft ?? "");
        if (draft?.trim() && Number.isFinite(next) && next !== value)
          onCommit(next);
      }}
      onKeyDown={(event) => {
        if (isEnter(event)) event.currentTarget.blur();
      }}
    />
  );
}

/** A form for a tool's declared settings, used to preset a drill. */
export function SettingsForm({
  fields,
  values,
  onChange,
  idPrefix,
  toggle = true,
}: SettingsFormProps) {
  const current = resolveSettings(fields, values);
  const set = (key: string, value: SettingValues[string]) =>
    onChange(resolveSettings(fields, { ...current, [key]: value }));

  return (
    <Card tone="muted" pad="sm" className={c("settings-form")}>
      {toggle && (
        <label className={c("settings-toggle")}>
          <input
            type="checkbox"
            checked={values !== null}
            onChange={(event) =>
              onChange(event.target.checked ? current : null)
            }
          />
          <span>Open with these settings</span>
        </label>
      )}
      {values === null ? (
        <p className={c("muted small")}>
          The tool opens with the settings you last used in it.
        </p>
      ) : (
        <div className={c("settings-fields")}>
          {fields.map((field) => {
            const id = `${idPrefix}-${field.key}`;
            const value = current[field.key];
            return (
              <label
                key={field.key}
                htmlFor={id}
                className={c(field.type === "boolean" ? "inline" : "field")}
                title={field.help}
              >
                <span
                  className={c(field.type === "boolean" ? "" : "field-label")}
                >
                  {field.label}
                  {field.type === "number" && field.unit
                    ? ` (${field.unit})`
                    : ""}
                </span>
                {field.type === "number" && (
                  <SettingNumber
                    id={id}
                    field={field}
                    value={Number(value)}
                    onCommit={(next) => set(field.key, next)}
                  />
                )}
                {field.type === "select" && (
                  <select
                    id={id}
                    value={String(value)}
                    onChange={(event) => set(field.key, event.target.value)}
                  >
                    {field.options.map((option) => (
                      <option
                        key={optionValue(option)}
                        value={optionValue(option)}
                      >
                        {optionLabel(option)}
                      </option>
                    ))}
                  </select>
                )}
                {field.type === "text" && (
                  <input
                    id={id}
                    type="text"
                    maxLength={field.maxLength ?? 200}
                    value={String(value)}
                    onChange={(event) => set(field.key, event.target.value)}
                  />
                )}
                {field.type === "boolean" && (
                  <input
                    id={id}
                    type="checkbox"
                    checked={Boolean(value)}
                    onChange={(event) => set(field.key, event.target.checked)}
                  />
                )}
              </label>
            );
          })}
        </div>
      )}
    </Card>
  );
}
