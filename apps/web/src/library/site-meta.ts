export const SITE_NAME = "Practice Lab Music";
export const HOME_TITLE = `${SITE_NAME} · AI Builds Your Practice Tool`;
export const HOME_DESCRIPTION =
  "AI builds a custom music practice tool from a sentence. Turn lesson notes into a routine, or play free metronomes, ear trainers and rhythm drills.";

/** Share images for the public pages that are not a single practice tool. */
export const PAGE_ART = {
  home: "/social/home.jpg",
  about: "/social/about.jpg",
  guides: "/social/guides.jpg",
  templates: "/social/template-catalog.jpg",
  community: "/social/community.jpg",
} as const;

/** The picture for one guide, shown on its card, its page, and in search. */
export const guideArt = (slug: string) => `/social/guide-${slug}.jpg`;

export const TEMPLATES_TITLE = `Free Music Practice Templates · ${SITE_NAME}`;
export const TEMPLATES_DESCRIPTION =
  "Browse free metronomes, ear trainers, rhythm and sight-reading drills, tuners and play-alongs. Open any tool in your browser without an account.";
