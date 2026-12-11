import {
  optionValue,
  resolveSettings,
  type SettingField,
  type SettingValues,
} from "@practice-lab/protocol";

/**
 * Links that open a tool with chosen settings (like a customized exercise's permanent link): the
 * values a tool's manifest declares, as base64url JSON in `?settings=`. Only values that differ from
 * the tool's defaults go in the link, to keep it short. Opening the link passes the values to the tool
 * as a routine does (`lab.settings.preset` is true); the sandbox controller resolves them again.
 */

export const SETTINGS_PARAM = "settings";

/** Longer than any link this page makes (24 settings of at most 200 characters each, in base64). */
const MAX_PARAM = 9000;

function toBase64Url(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text))
    binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(value: string): string {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) throw new Error("not base64url");
  const binary = atob(
    value.replace(/-/g, "+").replace(/_/g, "/") +
      "===".slice((value.length + 3) % 4),
  );
  return new TextDecoder("utf-8", { fatal: true }).decode(
    Uint8Array.from(binary, (ch) => ch.charCodeAt(0)),
  );
}

/** Whether `value` is a usable value for `field` (a number may still be clamped to the field's range). */
function fits(field: SettingField, value: unknown): boolean {
  switch (field.type) {
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "select":
      return (
        typeof value === "string" &&
        field.options.some((o) => optionValue(o) === value)
      );
    case "text":
      return typeof value === "string";
    case "boolean":
      return typeof value === "boolean";
  }
}

/** The `?settings=` value for these settings: only declared keys, and only those that differ from the defaults. */
export function encodeSettings(
  fields: readonly SettingField[],
  values: SettingValues | null,
): string {
  const chosen = resolveSettings(fields, values);
  const defaults = resolveSettings(fields);
  const changed = Object.fromEntries(
    Object.entries(chosen).filter(([key, value]) => value !== defaults[key]),
  );
  return toBase64Url(JSON.stringify(changed));
}

/**
 * The settings a link carries, checked against the settings the tool declares, or null when there
 * are none to use: no declared settings, a value that isn't ours, or a link whose keys no longer fit
 * the tool (it changed since). Keys that don't fit are dropped; the rest are kept.
 */
export function decodeSettings(
  fields: readonly SettingField[] | undefined,
  param: string | null | undefined,
): SettingValues | null {
  if (!fields?.length || !param || param.length > MAX_PARAM) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(fromBase64Url(param));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const kept: Record<string, unknown> = {};
  for (const field of fields) {
    if (Object.hasOwn(input, field.key) && fits(field, input[field.key]))
      kept[field.key] = input[field.key];
  }
  // Every key is stale or wrong: treat it as a plain link rather than "shared" defaults.
  if (Object.keys(input).length > 0 && Object.keys(kept).length === 0)
    return null;
  return resolveSettings(fields, kept);
}

/**
 * The `?settings=` value for values chosen by a tool itself (lab.openTool), not yet checked against the
 * tool that opens them: decodeSettings checks them there. Null when there are none.
 */
export function rawSettingsParam(
  values: SettingValues | undefined,
): string | null {
  return values && Object.keys(values).length
    ? toBase64Url(JSON.stringify(values))
    : null;
}

/** `path` (with its query) with the settings parameter set to `param`, or removed when `param` is null. */
export function withSettingsParam(path: string, param: string | null): string {
  const url = new URL(path, "https://x.invalid");
  if (param === null) url.searchParams.delete(SETTINGS_PARAM);
  else url.searchParams.set(SETTINGS_PARAM, param);
  return `${url.pathname}${url.search}`;
}
