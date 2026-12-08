import { parseUserSettings, type UserSettings } from "@practice-lab/protocol";

/** The musician's preferences: localStorage for the guest, users/{uid}/settings/prefs when signed in. */
export interface SettingsRepository {
  /** Stored settings merged with defaults, or null when nothing has been stored yet. */
  load(): Promise<UserSettings | null>;
  save(settings: UserSettings): Promise<void>;
  clear(): Promise<void>;
}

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

  async save(settings: UserSettings) {
    localStorage.setItem(KEY, JSON.stringify(settings));
  }

  async clear() {
    localStorage.removeItem(KEY);
  }
}

/** Settings from before the settings page: the theme toggle and the AI bar's model and effort. */
export function legacySettings(): Partial<UserSettings> {
  const result: Record<string, unknown> = {};
  const theme = localStorage.getItem("practice-lab:theme");
  if (theme === "light" || theme === "dark") result.theme = theme;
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
