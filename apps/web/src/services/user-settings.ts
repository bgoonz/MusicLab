import { parseUserSettings, type UserSettings } from "@practice-lab/protocol";
import { deleteDoc, doc, getDoc, setDoc, type Firestore } from "firebase/firestore";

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

export class FirestoreSettingsRepository implements SettingsRepository {
  constructor(private readonly db: Firestore, private readonly uid: string) {}

  #ref() {
    return doc(this.db, "users", this.uid, "settings", "prefs");
  }

  async load() {
    const snapshot = await getDoc(this.#ref());
    return snapshot.exists() ? parseUserSettings(snapshot.data()) : null;
  }

  async save(settings: UserSettings) {
    await setDoc(this.#ref(), settings);
  }

  async clear() {
    await deleteDoc(this.#ref());
  }
}

/** Settings from before the settings page: the theme toggle and the AI bar's model and effort. */
export function legacySettings(): Partial<UserSettings> {
  const result: Record<string, unknown> = {};
  const theme = localStorage.getItem("practice-lab:theme");
  if (theme === "light" || theme === "dark") result.theme = theme;
  try {
    const ai = JSON.parse(localStorage.getItem("practice-lab:ai-settings") ?? "{}") as { model?: string; effort?: string };
    if (ai.model) result.preferredModel = ai.model;
    if (ai.effort) result.effort = ai.effort;
  } catch {
    // ignore
  }
  return result as Partial<UserSettings>;
}
