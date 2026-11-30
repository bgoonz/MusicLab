import { decodeSharedSettings, describeSettings, encodeSharedSettings, resolveSettings, type SettingValues, type Tool } from "@practice-lab/protocol";
import { useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { SettingsForm } from "../practice/SettingsForm";

/**
 * Shared drills: a built-in tool's settings carried in the page address, so a teacher can send a
 * drill set up the way they want it. Opening the link runs the tool with those settings instead
 * of the ones last used; "Use my own settings" goes back.
 */
export function useSharedPreset(tool: Tool | null) {
  const [params, setParams] = useSearchParams();
  const fields = tool?.manifest.settings;
  const preset = useMemo(() => (fields ? decodeSharedSettings(fields, params) : null), [fields, params]);
  return { preset, clear: () => setParams({}, { replace: true }) };
}

export function SharedPresetBanner({ tool, preset, onClear }: { tool: Tool; preset: SettingValues; onClear: () => void }) {
  const changes = describeSettings(tool.manifest.settings ?? [], preset);
  return (
    <p className="banner" data-testid="shared-preset">
      Opened with shared settings{changes ? `: ${changes}` : " (the tool's defaults)"}.{" "}
      <button type="button" className="link" data-testid="shared-preset-clear" onClick={onClear}>Use my own settings</button>
    </p>
  );
}

/** "Share a drill": choose settings and get a link that opens the tool with them. */
export function ShareDrill({ tool, path, initial }: { tool: Tool; path: string; initial?: SettingValues | null }) {
  const fields = tool.manifest.settings ?? [];
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<SettingValues>(() => resolveSettings(fields, initial));
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  if (!fields.length) return null;
  const query = encodeSharedSettings(fields, values);
  const link = `${location.origin}${path}?${query}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // No clipboard access: select the link so it can be copied by hand.
      input.current?.select();
    }
  }

  return (
    <div className="share-drill">
      <button type="button" data-testid="share-drill" aria-expanded={open} onClick={() => setOpen(!open)}>Share a drill</button>
      {open && (
        <section className="share-drill-panel" data-testid="share-drill-panel" aria-label="Share a drill">
          <p className="muted small">Choose the settings, then send the link. It opens {tool.manifest.title} set up this way, no account needed.</p>
          <SettingsForm fields={fields} values={values} alwaysOn idPrefix="share" onChange={(next) => { setValues(next ?? resolveSettings(fields)); setCopied(false); }} />
          <div className="row">
            <input ref={input} type="text" readOnly value={link} aria-label="Drill link" data-testid="share-drill-link" onFocus={(event) => event.target.select()} />
            <button type="button" className="primary" onClick={() => void copy()}>{copied ? "Copied" : "Copy link"}</button>
            <Link to={`${path}?${query}`} className="button" onClick={() => setOpen(false)}>Try it</Link>
          </div>
        </section>
      )}
    </div>
  );
}
