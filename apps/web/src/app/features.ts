import { useFlag } from "./flags";

/**
 * Features that are built but not finished stay hidden until they're switched on with a feature flag
 * on the admin page (Feature flags). Each lists the app addresses it owns: they're left out of the
 * menu and the page tips, and the pages answer "Not found" while the flag is off.
 */
export const UNFINISHED = {
  /** Public profiles, Discover and posts (phase 15): not tried end to end yet. */
  profiles: ["/discover", "/u", "/profile", "/posts"],
} as const;

export type UnfinishedFeature = keyof typeof UNFINISHED;

/** Whether an unfinished feature is switched on (its flag on the admin page). */
export function useFeature(name: UnfinishedFeature): boolean {
  return useFlag(name, false);
}

/** The app addresses hidden right now. */
export function useHiddenPaths(): string[] {
  const profiles = useFeature("profiles");
  return profiles ? [] : [...UNFINISHED.profiles];
}

export const isHiddenPath = (path: string, hidden: readonly string[]) =>
  hidden.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
