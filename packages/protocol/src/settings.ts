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

const KEY = z
  .string()
  .regex(
    /^[a-zA-Z][a-zA-Z0-9_]{0,31}$/,
    "setting keys are letters, digits and _ (max 32)",
  );
const LABEL = z.string().trim().min(1).max(60);

const OptionSchema = z.union([
  z.string().min(1).max(60),
  z.object({ value: z.string().min(1).max(60), label: LABEL }),
]);

export const SettingFieldSchema = z.discriminatedUnion("type", [
  z.object({
    key: KEY,
    label: LABEL,
    help: z.string().max(200).optional(),
    type: z.literal("number"),
    default: z.number(),
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().positive().optional(),
    unit: z.string().max(12).optional(),
  }),
  z.object({
    key: KEY,
    label: LABEL,
    help: z.string().max(200).optional(),
    type: z.literal("select"),
    default: z.string().max(60),
    options: z.array(OptionSchema).min(1).max(40),
  }),
  z.object({
    key: KEY,
    label: LABEL,
    help: z.string().max(200).optional(),
    type: z.literal("text"),
    default: z.string().max(200),
    maxLength: z.number().int().min(1).max(200).optional(),
  }),
  z.object({
    key: KEY,
    label: LABEL,
    help: z.string().max(200).optional(),
    type: z.literal("boolean"),
    default: z.boolean(),
  }),
]);
export type SettingField = z.infer<typeof SettingFieldSchema>;

/**
 * How many settings a tool may declare. 24 since 11 December 2026 (was 16): a merged template keeps every
 * setting of the tools it replaced (docs/plans/template-reduction-2.md, Task 8).
 */
export const MAX_SETTINGS = 24;

export const SettingsSchema = z
  .array(SettingFieldSchema)
  .max(MAX_SETTINGS)
  .refine(
    (fields) => new Set(fields.map((f) => f.key)).size === fields.length,
    "setting keys must be unique",
  );

export type SettingValue = number | string | boolean;
export type SettingValues = Record<string, SettingValue>;
export const SettingValuesSchema = z.record(
  KEY,
  z.union([z.number(), z.string().max(200), z.boolean()]),
);

export const optionValue = (option: z.infer<typeof OptionSchema>) =>
  typeof option === "string" ? option : option.value;
export const optionLabel = (option: z.infer<typeof OptionSchema>) =>
  typeof option === "string" ? option : option.label;

/** One field's value from `input`, or its default when `input` doesn't fit the field. */
export function resolveSetting(
  field: SettingField,
  input: unknown,
): SettingValue {
  switch (field.type) {
    case "number": {
      if (typeof input !== "number" || !Number.isFinite(input))
        return field.default;
      let value = input;
      if (field.min !== undefined) value = Math.max(field.min, value);
      if (field.max !== undefined) value = Math.min(field.max, value);
      return value;
    }
    case "select":
      return typeof input === "string" &&
        field.options.some((o) => optionValue(o) === input)
        ? input
        : field.default;
    case "text":
      return typeof input === "string"
        ? input.slice(0, field.maxLength ?? 200)
        : field.default;
    case "boolean":
      return typeof input === "boolean" ? input : field.default;
  }
}

/** Every declared setting, from `values` where they fit and defaults otherwise. Unknown keys are dropped. */
export function resolveSettings(
  fields: readonly SettingField[],
  values?: Record<string, unknown> | null,
): SettingValues {
  return Object.fromEntries(
    fields.map((field) => [
      field.key,
      resolveSetting(field, values?.[field.key]),
    ]),
  );
}

/** Items a tool is asked to bring back (things recently missed), in the tool's own words. */
export const ReviewItemsSchema = z
  .array(z.string().trim().min(1).max(60))
  .max(30);

/**
 * One item to bring back, with its spaced-repetition state (FSRS; boxes 1–5 group items by how long
 * they wait): box 1 is due again straight away; each correct answer (lab.result({ correctItems }))
 * makes it wait longer. Times are milliseconds since 1970.
 */
export const ReviewItemSchema = z.object({
  item: z.string().trim().min(1).max(60),
  box: z.number().int().min(1).max(5),
  /** When it became due. */
  due: z.number().finite().optional(),
  /** When the tool last reported it. */
  seen: z.number().finite().optional(),
  /** How many sessions it was missed in. */
  misses: z.number().int().min(0).max(1_000_000).optional(),
});
export type ReviewItem = z.infer<typeof ReviewItemSchema>;
export const ReviewScheduleSchema = z.array(ReviewItemSchema).max(30);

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
  measurements: z
    .record(z.string().trim().min(1).max(40), z.number().finite())
    .optional()
    .refine(
      (m) => !m || Object.keys(m).length <= 10,
      "at most 10 measurements",
    ),
  /** Items to review later, e.g. ["minor 6th ascending", "F#"]. */
  missed: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  /** Items answered right this session, in the same words: each moves up a review box (lab.review). */
  correctItems: z.array(z.string().trim().min(1).max(60)).max(60).optional(),
});
export type SessionResult = z.infer<typeof SessionResultSchema>;

/**
 * A drill's result when its tool started again (a reload, Back to the drills, Reset): the tool counts from nothing,
 * so what it says now goes with `before`, the result from before that start. The same for a tool of several modes, each
 * counting from nothing. A percentage comes only from tries that were scored: next to those, the tries of a mode that
 * has no right answers are left to its summary.
 */
export function joinResults(
  before: SessionResult | undefined,
  now: SessionResult,
): SessionResult {
  if (!before) return now;
  const sum = (
    key: "attempts" | "correct" | "reps",
  ): Pick<SessionResult, "attempts" | "correct" | "reps"> =>
    before[key] === undefined && now[key] === undefined
      ? {}
      : { [key]: Math.min(1_000_000, (before[key] ?? 0) + (now[key] ?? 0)) };
  const scored = (result: SessionResult) =>
    Boolean(result.attempts) && result.correct !== undefined;
  const tries = () => {
    if (scored(before) !== scored(now)) {
      const { attempts, correct } = scored(now) ? now : before;
      return { attempts, correct };
    }
    const attempts = sum("attempts");
    // Neither was scored: right answers without tries, or 0 of 0, don't go with the other's tries.
    return scored(now) || !attempts.attempts
      ? { ...attempts, ...sum("correct") }
      : attempts;
  };
  const items = (key: "missed" | "correctItems", most: number) => {
    // The newest are kept when there are too many.
    const all = [...new Set([...(now[key] ?? []), ...(before[key] ?? [])])];
    return all.length ? { [key]: all.slice(0, most) } : {};
  };
  const measurements = Object.entries({
    ...now.measurements,
    ...before.measurements,
    ...now.measurements,
  }).slice(0, 10);
  const both = [before.summary, now.summary].filter(Boolean).join("; ");
  const summary = both.length <= 200 ? both : (now.summary ?? before.summary);
  return {
    ...(summary ? { summary } : {}),
    ...tries(),
    ...sum("reps"),
    ...(measurements.length
      ? { measurements: Object.fromEntries(measurements) }
      : {}),
    ...items("missed", 30),
    ...items("correctItems", 60),
  };
}
