import "./zod-config";
import { z } from "zod";
import { EFFORTS, ModelIdSchema } from "./ai/generate";

/**
 * A musician's own preferences (the /settings page), stored per account or on the device.
 * Every field falls back to its default on read, so documents written by older versions, or
 * damaged ones, still load.
 */

export const THEME_MODES = ["light", "dark", "system"] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

/**
 * The languages the app is written in (docs/plans/product/i18n.md). English is the source text; the others are
 * translations kept in apps/web/src/i18n/locales. Brazilian Portuguese is "pt".
 */
export const LANGUAGES = ["en", "es", "pt", "fr", "de", "ja"] as const;
export type Language = (typeof LANGUAGES)[number];
/** The language setting: "auto" follows the browser's or phone's languages, else one of LANGUAGES. */
export const LANGUAGE_CHOICES = ["auto", ...LANGUAGES] as const;
export type LanguageChoice = (typeof LANGUAGE_CHOICES)[number];

/** Sounds a musician can prefer; a tool uses it only where it offers that sound. */
export const PREFERRED_SOUNDS = [
  "piano",
  "electric-piano",
  "organ",
  "nylon-guitar",
  "strings",
  "violin",
  "flute",
  "alto-sax",
] as const;

/** An instrument's or a sound set's id in the sound library's manifest ("electric-guitar", "ms-basic"). */
const SOUND_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

/**
 * Instrument id → the sound set the musician chose for it (Settings › Instrument sounds); an
 * instrument left out plays its default. Entries that aren't ids are dropped, never the whole choice.
 */
export const InstrumentSoundsSchema = z
  .record(z.string(), z.unknown())
  .catch({})
  .transform((raw) =>
    Object.fromEntries(
      Object.entries(raw)
        .filter(
          (entry): entry is [string, string] =>
            SOUND_ID.test(entry[0]) &&
            typeof entry[1] === "string" &&
            SOUND_ID.test(entry[1]),
        )
        .slice(0, 60),
    ),
  );
export type InstrumentSounds = Record<string, string>;

/**
 * Pages that are switched off until the musician turns them on under Settings → Beta features.
 * Off, they're left out of the sidebar (the pages still open from a link).
 */
export const BETA_FEATURES = ["lessons", "live", "videos", "calendar"] as const;
export type BetaFeature = (typeof BETA_FEATURES)[number];

export const UserSettingsSchema = z.object({
  // Beta features
  /** Beta pages the musician has turned on; unknown names are dropped. */
  betaFeatures: z
    .array(z.string())
    .max(20)
    .catch([])
    .transform((names) => BETA_FEATURES.filter((name) => names.includes(name))),

  // Practice
  /** Starting tempo for tools with a tempo setting, or null for each tool's own. */
  defaultTempo: z.number().int().min(40).max(300).nullable().catch(null),
  /** Clef for tools that show a staff, or null for each tool's own. */
  clef: z.enum(["treble", "bass"]).nullable().catch(null),
  /** Sound for tools that let you choose one, or null for each tool's own. */
  sound: z.enum(PREFERRED_SOUNDS).nullable().catch(null),
  /** What the musician plays, e.g. "guitar". Given to the AI. */
  instrument: z.string().trim().max(40).catch(""),
  /**
   * The sound set each instrument plays (Settings › Instrument sounds), where the musician chose one
   * other than the site's default. Instruments left out play the default.
   */
  instrumentSounds: InstrumentSoundsSchema,
  /** Routine drill timers count down to zero or up from zero. */
  timerMode: z.enum(["count-down", "count-up"]).catch("count-down"),

  // AI
  /** "No AI": hide every AI feature (building or changing tools with AI, lesson cleanup, the planner). */
  aiOff: z.boolean().catch(false),
  preferredModel: ModelIdSchema.nullable().catch(null),
  /** The calendar planner's model; a lower-cost one by default (DEFAULT_PLANNER_MODEL). */
  plannerModel: ModelIdSchema.nullable().catch(null),
  effort: z.enum(EFFORTS).nullable().catch(null),
  /**
   * Who pays for the next AI request: the musician's OpenRouter key, the one-time free allowance,
   * or paid credits. Null picks the first of those that can run.
   */
  aiPayer: z.enum(["key", "free", "credits"]).nullable().catch(null),
  /** Added to every generation, e.g. "Intermediate guitarist; I prefer tab". */
  generationInstructions: z.string().max(500).catch(""),

  // Appearance
  theme: z.enum(THEME_MODES).catch("system"),
  /** The app's language; "auto" picks the first of the browser's or phone's languages the app has. */
  language: z.enum(LANGUAGE_CHOICES).catch("auto"),
  compactLibrary: z.boolean().catch(false),

  // Community
  /**
   * People the musician blocked in the Community (App Review 1.2): their tools, posts, ratings, reviews
   * and comments are hidden from the musician. The name is kept only to list them under Settings.
   */
  blockedPeople: z
    .array(
      z.object({
        uid: z.string().min(1).max(200),
        name: z.string().max(80).catch(""),
      }),
    )
    .max(500)
    .catch([]),

  // Guidance
  /** Show the tip at the top of each page (what it's for and what it works with). */
  pageTips: z.boolean().catch(true),
  /** Tips the musician hid one by one (tip ids from the app's tour). */
  hiddenTips: z.array(z.string().max(40)).max(60).catch([]),

  // My files
  /**
   * The website's My files folder, as far as an account can keep it. A browser can't carry the folder
   * itself to another browser or past a cleared cache, so this is its name, the folder it is in, the sort
   * order and when it was picked: enough for My files to say "You saved to … before" and pick it again.
   * This and instrumentSounds make 20 fields, the most firestore.rules allows in users/{uid}/settings/prefs:
   * a new setting needs the rule raised first.
   */
  filesFolder: z
    .object({
      name: z.string().max(120),
      parent: z.string().max(120).catch(""),
      sort: z.enum(["newest", "name"]).catch("newest"),
      chosenAt: z.number().int().nonnegative().catch(0),
    })
    .nullable()
    .catch(null),
});
export type UserSettings = z.infer<typeof UserSettingsSchema>;

export const DEFAULT_USER_SETTINGS: UserSettings = UserSettingsSchema.parse({});

/** Read stored settings, keeping what's valid and using defaults for the rest. */
export function parseUserSettings(raw: unknown): UserSettings {
  return UserSettingsSchema.parse(raw && typeof raw === "object" ? raw : {});
}

/** "About me" text for AI requests, from the instrument and generation instructions. */
export function aboutTheMusician(
  settings: Pick<UserSettings, "instrument" | "generationInstructions">,
): string | undefined {
  const parts = [
    settings.instrument.trim()
      ? `Instrument: ${settings.instrument.trim()}.`
      : "",
    settings.generationInstructions.trim(),
  ].filter(Boolean);
  return parts.length ? parts.join("\n").slice(0, 600) : undefined;
}

/** Defaults for a tool's declared settings that come from the musician's preferences. */
export function settingDefaultsFromPreferences(
  settings: Pick<UserSettings, "defaultTempo" | "clef" | "sound">,
): Record<string, string | number> {
  return {
    ...(settings.defaultTempo !== null ? { bpm: settings.defaultTempo } : {}),
    ...(settings.clef !== null ? { clef: settings.clef } : {}),
    ...(settings.sound !== null ? { sound: settings.sound } : {}),
  };
}
