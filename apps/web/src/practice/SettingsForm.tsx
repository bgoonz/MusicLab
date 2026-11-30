import { optionLabel, optionValue, resolveSettings, type SettingField, type SettingValues } from "@practice-lab/protocol";

interface SettingsFormProps {
  fields: SettingField[];
  /** Null: the tool opens with its own defaults or the player's last settings. */
  values: SettingValues | null;
  onChange: (values: SettingValues | null) => void;
  idPrefix: string;
  /** Always show the fields, without the "Open with these settings" switch. */
  alwaysOn?: boolean;
}

/** A form for a tool's declared settings, used to preset a drill. */
export function SettingsForm({ fields, values, onChange, idPrefix, alwaysOn }: SettingsFormProps) {
  const current = resolveSettings(fields, values);
  const set = (key: string, value: SettingValues[string]) => onChange(resolveSettings(fields, { ...current, [key]: value }));

  return (
    <div className="settings-form">
      {!alwaysOn && (
        <label className="settings-toggle">
          <input type="checkbox" checked={values !== null} onChange={(event) => onChange(event.target.checked ? current : null)} />
          <span>Open with these settings</span>
        </label>
      )}
      {values === null && !alwaysOn ? (
        <p className="muted small">The tool opens with the settings you last used in it.</p>
      ) : (
        <div className="settings-fields">
          {fields.map((field) => {
            const id = `${idPrefix}-${field.key}`;
            const value = current[field.key];
            return (
              <label key={field.key} htmlFor={id} className={field.type === "boolean" ? "inline" : ""} title={field.help}>
                <span>{field.label}{field.type === "number" && field.unit ? ` (${field.unit})` : ""}</span>
                {field.type === "number" && (
                  <input id={id} type="number" min={field.min} max={field.max} step={field.step ?? 1} value={Number(value)}
                    onChange={(event) => event.target.value !== "" && set(field.key, Number(event.target.value))} />
                )}
                {field.type === "select" && (
                  <select id={id} value={String(value)} onChange={(event) => set(field.key, event.target.value)}>
                    {field.options.map((option) => <option key={optionValue(option)} value={optionValue(option)}>{optionLabel(option)}</option>)}
                  </select>
                )}
                {field.type === "text" && (
                  <input id={id} type="text" maxLength={field.maxLength ?? 200} value={String(value)} onChange={(event) => set(field.key, event.target.value)} />
                )}
                {field.type === "boolean" && (
                  <input id={id} type="checkbox" checked={Boolean(value)} onChange={(event) => set(field.key, event.target.checked)} />
                )}
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
