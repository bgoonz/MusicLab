import {
  parseUserSettings,
  type Theme,
  type ThemeMode,
  type UserSettings,
} from "@practice-lab/protocol";

/** The musician's preferences: localStorage for the guest, users/{uid}/settings/prefs when signed in. */
export interface SettingsRepository {
  /** Stored settings merged with defaults, or null when nothing has been stored yet. */
  load(): Promise<UserSettings | null>;
  /**
   * Store the settings. With `changed`, only those fields are written, so what another tab or device
   * changed since these were read stays. `before`: its lists as they were before their change.
   */
  save(
    settings: UserSettings,
    changed?: readonly (keyof UserSettings)[],
    before?: Partial<UserSettings>,
  ): Promise<void>;
  clear(): Promise<void>;
}

/** Just these fields of the settings. */
export const pickSettings = (
  settings: UserSettings,
  keys: readonly (keyof UserSettings)[],
): Partial<UserSettings> =>
  Object.fromEntries(keys.map((key) => [key, settings[key]]));

const KEY = "practice-lab:settings";

export class LocalSettingsRepository implements SettingsRepository {
  async load() {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return null;
    try {
      return parseUserSettings(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  async save(
    settings: UserSettings,
    changed?: readonly (keyof UserSettings)[],
  ) {
    const stored = changed ? await this.load() : null;
    const next =
      stored && changed
        ? { ...stored, ...pickSettings(settings, changed) }
        : settings;
    localStorage.setItem(KEY, JSON.stringify(next));
  }

  async clear() {
    localStorage.removeItem(KEY);
  }
}

/** The theme on screen, which index.html paints before the app loads, and what was chosen beside it. */
const THEME_KEY = "practice-lab:theme";
const THEME_MODE_KEY = "practice-lab:theme-mode";

export function rememberTheme(theme: Theme, mode: ThemeMode) {
  try {
    localStorage.setItem(THEME_KEY, theme);
    localStorage.setItem(THEME_MODE_KEY, mode);
  } catch {
    // Storage full or blocked: the next visit starts from the system's theme.
  }
}

/** Settings from before the settings page: the theme toggle and the AI bar's model and effort. */
export function legacySettings(): Partial<UserSettings> {
  const result: Record<string, unknown> = {};
  const theme = localStorage.getItem(THEME_KEY);
  // On Auto the theme on screen is only what the system had then, not a choice.
  if (
    (theme === "light" || theme === "dark") &&
    localStorage.getItem(THEME_MODE_KEY) !== "system"
  )
    result.theme = theme;
  try {
    const ai = JSON.parse(
      localStorage.getItem("practice-lab:ai-settings") ?? "{}",
    ) as { model?: string; effort?: string };
    if (ai.model) result.preferredModel = ai.model;
    if (ai.effort) result.effort = ai.effort;
  } catch {
    // ignore
  }
  return result as Partial<UserSettings>;
}
