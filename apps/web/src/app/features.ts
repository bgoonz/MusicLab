import { cachedFlag, flagsLoaded, useFlag } from "./flags";
import { IS_NATIVE } from "../platform";

/**
 * Features that are built but not finished stay hidden until they're switched on with a feature flag
 * on the admin page (Feature flags). Each lists the app addresses it owns: they're left out of the
 * menu and the page tips, and the pages answer "Not found" while the flag is off.
 *
 * To try one on this device only, without switching it on for everyone, run in the browser console:
 *   localStorage.setItem("practice-lab:features", "profiles,help")
 */
export const UNFINISHED = {
  /** Public profiles, Discover and posts (phase 15): not tried end to end yet. */
  profiles: ["/discover", "/u", "/profile", "/posts"],
  /** Page help, the "?" chat paid with credits (docs/plans/page-help-chat.md): owns no pages. */
  help: [],
  /**
   * Record a YouTube video's sound from a link in the media player (lab.media.offer open "link", Song
   * Studio 2). Off until Bryan accepts the risk YouTube's developer policies leave (the sound is kept in
   * memory only, never saved). Owns no pages.
   */
  videoLink: [],
  /**
   * My files sync through the musician's own Google Drive or Dropbox (docs/plans/my-files-sync.md). Google
   * Drive is built and not tried with the real one yet; the Worker's CLOUD_SYNC has to be on too. Owns no pages
   * (/files/connect only takes Google's answer).
   */
  filesSync: [],
} as const;

export type UnfinishedFeature = keyof typeof UNFINISHED;

/**
 * The flags the admin page lists. Each one is a key of `UNFINISHED`; the page turns it on for
 * everyone with a checkbox, and a browser can preview it alone with `practice-lab:features`.
 */
export const FEATURE_FLAGS = [
  { name: "profiles", summary: "Public profiles, Discover, and posts." },
  { name: "help", summary: "The ? chat on each page, paid with credits." },
  {
    name: "videoLink",
    summary:
      "Record a YouTube video's sound from a link in the media player (Chrome and Edge on a computer). Kept in memory only.",
  },
  {
    name: "filesSync",
    summary:
      "My files sync with Google Drive or Dropbox. Not finished: switching it on does nothing yet.",
  },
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
 * The same as useFeature, read once outside React (a tool frame's start-up): the flag as last loaded on
 * this page, or previewed here. Off in the apps.
 */
export function featureNow(name: UnfinishedFeature): boolean {
  return !IS_NATIVE && (cachedFlag(name) || previewed(name));
}

/** The same, with null while the flags haven't come: for what must not take "not yet" for "off". */
export function featureKnown(name: UnfinishedFeature): boolean | null {
  return featureNow(name) || (IS_NATIVE || flagsLoaded() ? false : null);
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
  return [
    ...(profiles ? [] : UNFINISHED.profiles),
    ...(IS_NATIVE ? WEB_ONLY_PATHS : []),
  ];
}

export const isHiddenPath = (path: string, hidden: readonly string[]) =>
  hidden.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
