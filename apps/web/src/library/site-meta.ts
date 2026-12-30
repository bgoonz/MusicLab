export const SITE_NAME = "Practice Lab Music";
/** Home starts practice (U4, professional tool plan decision 3): the daily tools first, the builder second. */
export const HOME_TITLE = `${SITE_NAME} · Metronome, Tuner and Practice Tools`;
export const HOME_DESCRIPTION =
  "Start practicing in one press: a free metronome, tuner, chord play-along and looper, with no account. When nothing fits, describe a tool and AI builds it.";
/** The iOS and Android app's home title and description: the app has no AI builder. */
export const APP_HOME_TITLE = `${SITE_NAME} · Music Practice Tools`;
export const APP_HOME_DESCRIPTION =
  "Free metronomes, ear trainers, rhythm and reading drills, plus practice tools shared by the community.";

/**
 * The robots meta rule for a page. Indexable pages allow large image previews, so search results can show
 * the page's picture as a thumbnail rather than a small one (Google's default without this rule); pages
 * kept out of search say noindex.
 */
export const robotsContent = (index: boolean) =>
  index ? "max-image-preview:large" : "noindex";

/** Share images for the public pages that are not a single practice tool. */
export const PAGE_ART = {
  home: "/social/home.jpg",
  about: "/social/about.jpg",
  guides: "/social/guides.jpg",
  templates: "/social/template-catalog.jpg",
  community: "/social/community.jpg",
  accuracy: "/social/accuracy.jpg",
  pricing: "/social/pricing.jpg",
} as const;

/** Guides to one tool use that tool's own picture. */
const TOOL_GUIDES: Readonly<Record<string, string>> = {
  "send-a-student-an-exercise": "/social/online-metronome.jpg",
  "three-against-two": "/social/polyrhythm-trainer.jpg",
  "solo-over-your-own-chords": "/social/chord-progression-play-along.jpg",
  "slow-down-and-loop-a-song": "/social/song-chords-tempo-key-score.jpg",
};

/** The picture for one guide, shown on its card, its page, and in search. */
export const guideArt = (slug: string) =>
  TOOL_GUIDES[slug] ?? `/social/guide-${slug}.jpg`;

export const TEMPLATES_TITLE = `Free Music Practice Templates · ${SITE_NAME}`;
export const TEMPLATES_DESCRIPTION =
  "Browse free metronomes, ear trainers, rhythm and sight-reading drills, tuners and play-alongs. Open any tool in your browser without an account.";
