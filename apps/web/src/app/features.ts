import { useFlag } from "./flags";
import { IS_NATIVE } from "../platform";

/**
 * Features that are built but not finished stay hidden until they're switched on with a feature flag
 * on the admin page (Feature flags). Each lists the app addresses it owns: they're left out of the
 * menu and the page tips, and the pages answer "Not found" while the flag is off.
 *
 * To try one on this device only, without switching it on for everyone, run in the browser console:
 *   localStorage.setItem("practice-lab:features", "audio,profiles")
 */
export const UNFINISHED = {
  /** Public profiles, Discover and posts (phase 15): not tried end to end yet. */
  profiles: ["/discover", "/u", "/profile", "/posts"],
  /** Your audio (phase 16): needs a saved audio library that tools can use too. */
  audio: ["/audio"],
  /** Page help, the "?" chat paid with credits (docs/plans/page-help-chat.md): owns no pages. */
  help: [],
} as const;

export type UnfinishedFeature = keyof typeof UNFINISHED;

/**
 * The flags the admin page lists. Each one is a key of `UNFINISHED`; the page turns it on for
 * everyone with a checkbox, and a browser can preview it alone with `practice-lab:features`.
 */
export const FEATURE_FLAGS = [
  { name: "profiles", summary: "Public profiles, Discover, and posts." },
  {
    name: "audio",
    summary: "Your audio. Leave this off until a saved audio library exists.",
  },
  { name: "help", summary: "The ? chat on each page, paid with credits." },
] as const satisfies readonly { name: UnfinishedFeature; summary: string }[];

const PREVIEW_KEY = "practice-lab:features";

function previewed(name: string): boolean {
  try {
    return (localStorage.getItem(PREVIEW_KEY) ?? "")
      .split(",")
      .map((s) => s.trim())
      .includes(name);
  } catch {
    return false;
  }
}

/**
 * Whether an unfinished feature is switched on (its flag on the admin page, or previewed here).
 * Always off in the iOS and Android apps: a flag switched on from the admin page would add a feature
 * App Review never saw (guideline 2.3.1), so unfinished features reach the apps only in a new release.
 */
export function useFeature(name: UnfinishedFeature): boolean {
  const on = useFlag(name, false) || previewed(name);
  return !IS_NATIVE && on;
}

/**
 * Pages the iOS and Android apps leave out (App.tsx shows "On the website" there instead). Live lessons
 * is a video call with chat, left out of the store builds (Bryan, 10 December 2026; app-store-listing.md).
 */
const WEB_ONLY_PATHS = ["/new", "/admin", "/live"];

/** Beta features the apps don't offer at all: their switch isn't shown in Settings there. */
export const WEB_ONLY_BETA = ["live"] as const;

/** The app addresses hidden right now. */
export function useHiddenPaths(): string[] {
  const profiles = useFeature("profiles");
  const audio = useFeature("audio");
  return [
    ...(profiles ? [] : UNFINISHED.profiles),
    ...(audio ? [] : UNFINISHED.audio),
    ...(IS_NATIVE ? WEB_ONLY_PATHS : []),
  ];
}

export const isHiddenPath = (path: string, hidden: readonly string[]) =>
  hidden.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
