import "./zod-config";
import { z } from "zod";

/**
 * Tool settings and session results.
 *
 * A tool can declare the settings a musician would want to preset (tempo, clef, which intervals…)
 * in its manifest. The host shows them as a form, saves chosen values in a routine and passes
 * them back when it opens the tool. A tool can also report a session result (reps, accuracy,
 * named measurements, what was missed) that the host keeps in the practice history.
 */

const KEY = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/, "setting keys are letters, digits and _ (max 32)");
const LABEL = z.string().trim().min(1).max(60);

const OptionSchema = z.union([
  z.string().min(1).max(60),
  z.object({ value: z.string().min(1).max(60), label: LABEL }),
]);

export const SettingFieldSchema = z.discriminatedUnion("type", [
  z.object({
    key: KEY, label: LABEL, help: z.string().max(200).optional(),
    type: z.literal("number"), default: z.number(),
    min: z.number().optional(), max: z.number().optional(), step: z.number().positive().optional(),
    unit: z.string().max(12).optional(),
  }),
  z.object({
    key: KEY, label: LABEL, help: z.string().max(200).optional(),
    type: z.literal("select"), default: z.string().max(60), options: z.array(OptionSchema).min(1).max(40),
  }),
  z.object({
    key: KEY, label: LABEL, help: z.string().max(200).optional(),
    type: z.literal("text"), default: z.string().max(200), maxLength: z.number().int().min(1).max(200).optional(),
  }),
  z.object({
    key: KEY, label: LABEL, help: z.string().max(200).optional(),
    type: z.literal("boolean"), default: z.boolean(),
  }),
]);
export type SettingField = z.infer<typeof SettingFieldSchema>;

export const SettingsSchema = z.array(SettingFieldSchema).max(16).refine(
  (fields) => new Set(fields.map((f) => f.key)).size === fields.length,
  "setting keys must be unique",
);

export type SettingValue = number | string | boolean;
export type SettingValues = Record<string, SettingValue>;
export const SettingValuesSchema = z.record(KEY, z.union([z.number(), z.string().max(200), z.boolean()]));

export const optionValue = (option: z.infer<typeof OptionSchema>) => (typeof option === "string" ? option : option.value);
export const optionLabel = (option: z.infer<typeof OptionSchema>) => (typeof option === "string" ? option : option.label);

/** One field's value from `input`, or its default when `input` doesn't fit the field. */
export function resolveSetting(field: SettingField, input: unknown): SettingValue {
  switch (field.type) {
    case "number": {
      if (typeof input !== "number" || !Number.isFinite(input)) return field.default;
      let value = input;
      if (field.min !== undefined) value = Math.max(field.min, value);
      if (field.max !== undefined) value = Math.min(field.max, value);
      return value;
    }
    case "select":
      return typeof input === "string" && field.options.some((o) => optionValue(o) === input) ? input : field.default;
    case "text":
      return typeof input === "string" ? input.slice(0, field.maxLength ?? 200) : field.default;
    case "boolean":
      return typeof input === "boolean" ? input : field.default;
  }
}

/** Every declared setting, from `values` where they fit and defaults otherwise. Unknown keys are dropped. */
export function resolveSettings(fields: readonly SettingField[], values?: Record<string, unknown> | null): SettingValues {
  return Object.fromEntries(fields.map((field) => [field.key, resolveSetting(field, values?.[field.key])]));
}

/** Items a tool is asked to bring back (things recently missed), in the tool's own words. */
export const ReviewItemsSchema = z.array(z.string().trim().min(1).max(60)).max(30);

/** What a tool reports about a practice session with lab.result(). Each report replaces the last. */
export const SessionResultSchema = z.object({
  /** One line for the recap, e.g. "18 of 20 intervals, best streak 9". */
  summary: z.string().trim().max(200).optional(),
  /** Attempts and how many were right, for accuracy. */
  attempts: z.number().int().min(0).max(1_000_000).optional(),
  correct: z.number().int().min(0).max(1_000_000).optional(),
  /** Repetitions completed (clean reps, cycles, rounds). */
  reps: z.number().int().min(0).max(1_000_000).optional(),
  /** Named numbers worth tracking over time, e.g. { "average ms off": 23, "top BPM": 112 }. */
  measurements: z.record(z.string().trim().min(1).max(40), z.number().finite()).optional()
    .refine((m) => !m || Object.keys(m).length <= 10, "at most 10 measurements"),
  /** Items to review later, e.g. ["minor 6th ascending", "F#"]. */
  missed: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
});
export type SessionResult = z.infer<typeof SessionResultSchema>;

/**
 * Shared drill links: a tool's settings in a page address, so a teacher can send a drill set up
 * the way they want. `?_preset` marks the link (setting keys can't start with "_"); only values
 * that differ from the defaults are written, booleans as 1 or 0.
 */
export const SHARED_PRESET_PARAM = "_preset";

export function encodeSharedSettings(fields: readonly SettingField[], values: SettingValues): string {
  const resolved = resolveSettings(fields, values);
  const params = new URLSearchParams();
  params.set(SHARED_PRESET_PARAM, "");
  for (const field of fields) {
    const value = resolved[field.key];
    if (value === field.default) continue;
    params.set(field.key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
  }
  return params.toString().replace(`${SHARED_PRESET_PARAM}=`, SHARED_PRESET_PARAM);
}

/** The settings a shared link carries, or null when the address isn't a shared drill. */
export function decodeSharedSettings(fields: readonly SettingField[], search: string | URLSearchParams): SettingValues | null {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  if (!params.has(SHARED_PRESET_PARAM) || fields.length === 0) return null;
  const raw: Record<string, unknown> = {};
  for (const field of fields) {
    const text = params.get(field.key);
    if (text === null) continue;
    if (field.type === "number") raw[field.key] = text.trim() === "" ? undefined : Number(text);
    else if (field.type === "boolean") raw[field.key] = text === "1" || text === "true" ? true : text === "0" || text === "false" ? false : undefined;
    else raw[field.key] = text;
  }
  return resolveSettings(fields, raw);
}

/** "Tempo 80 BPM · Groove Rock": the settings that differ from the defaults, for a banner. */
export function describeSettings(fields: readonly SettingField[], values: SettingValues): string {
  return fields
    .filter((field) => values[field.key] !== undefined && values[field.key] !== field.default)
    .map((field) => {
      const value = values[field.key]!;
      if (field.type === "boolean") return `${field.label}: ${value ? "on" : "off"}`;
      if (field.type === "select") {
        const option = field.options.find((o) => optionValue(o) === value);
        return `${field.label}: ${option ? optionLabel(option) : String(value)}`;
      }
      return `${field.label}: ${value}${field.type === "number" && field.unit ? ` ${field.unit}` : ""}`;
    })
    .join(" · ");
}
