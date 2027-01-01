import type { UserSettings } from "@practice-lab/protocol";
import { listOver } from "../kept-edits/list-over";

/** Lists and maps: each is stored whole, so a change of one entry is laid over the stored ones. */
export type SettingsLists = Pick<
  UserSettings,
  "blockedPeople" | "betaFeatures" | "hiddenTips" | "instrumentSounds"
>;

/** `now`, changed here from `before`, over what is stored: only the entries changed here differ from that. */
const OVER: {
  [K in keyof SettingsLists]: (
    stored: SettingsLists[K],
    before: SettingsLists[K],
    now: SettingsLists[K],
  ) => SettingsLists[K];
} = {
  blockedPeople: (stored, before, now) =>
    listOver(stored, before, now, (p) => p.uid).slice(-500),
  betaFeatures: (...lists) => listOver(...lists),
  // None left: every tip was asked for again, also those hidden elsewhere.
  hiddenTips: (stored, before, now) =>
    now.length ? listOver(stored, before, now).slice(-60) : [],
  instrumentSounds: (stored, before, now) => {
    const next: Record<string, string | undefined> = { ...stored };
    const [was, is]: Record<string, string | undefined>[] = [before, now];
    for (const id of Object.keys({ ...was, ...is })) {
      if (was![id] === is![id]) continue;
      if (is![id] === undefined) delete next[id];
      else next[id] = is![id];
    }
    return next as SettingsLists["instrumentSounds"];
  },
};
export const SETTINGS_LISTS = Object.keys(OVER) as (keyof SettingsLists)[];

/** The lists in `now`, each changed here from the one in `before`, laid over the stored ones. */
export function laySettingsLists(
  stored: SettingsLists,
  before: Partial<SettingsLists>,
  now: Partial<SettingsLists>,
): Partial<SettingsLists> {
  const laid: Partial<SettingsLists> = {};
  const lay = <K extends keyof SettingsLists>(key: K) => {
    const [was, is] = [before[key], now[key]] as (
      | SettingsLists[K]
      | undefined
    )[];
    if (was && is) laid[key] = OVER[key](stored[key], was, is);
  };
  SETTINGS_LISTS.forEach(lay);
  return laid;
}
