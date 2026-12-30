import {
  optionLabel,
  optionValue,
  resolveSettings,
  type SettingField,
  type SettingValues,
} from "@practice-lab/protocol";
import { classes } from "../app/interaction/classes";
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
                  <input
                    id={id}
                    type="number"
                    min={field.min}
                    max={field.max}
                    step={field.step ?? 1}
                    value={Number(value)}
                    onChange={(event) =>
                      event.target.value !== "" &&
                      set(field.key, Number(event.target.value))
                    }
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
