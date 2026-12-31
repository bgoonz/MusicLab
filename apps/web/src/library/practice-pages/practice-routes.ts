import { UNLISTED_TEMPLATES } from "../../../../../templates/catalog-status";
import { isTemplateAvailable } from "../../../../../templates/feature-flags";

/** Public practice URLs shared by the router, template cards and pre-rendered pages. */
const slugs = {
  "video-loop-practice": "loop-tiktok-instagram-video",
  "standard-metronome": "online-metronome",
  "gap-click-ramp": "metronome-with-silent-bars",
  "chord-play-along": "chord-progression-play-along",
  "groove-pads": "online-drum-machine",
  "rhythm-reading": "rhythm-reading-practice",
  "interval-ear": "interval-ear-training",
  "vocal-warm-ups": "vocal-warm-ups-in-your-range",
  "chromatic-tuner": "chromatic-tuner",
  "note-reader": "note-reading-practice",
  "trade-fours": "trade-fours-rhythm-call-and-response",
  "polyrhythm-trainer": "polyrhythm-trainer",
  "chord-change-minute": "one-minute-chord-changes",
  "sight-reading-listen": "sight-reading-practice",
  "sing-back": "sing-back-intervals-melodies",
  looper: "online-looper-pedal",
  "tab-riff-trainer": "guitar-tab-riff-trainer",
  "practice-randomizer": "random-chord-progression",
  "score-player": "musicxml-score-player",
  "song-studio": "song-chords-tempo-key-score",
  "key-signature-reader": "key-signature-identification",
  "keyboard-shapes": "piano-interval-chord-identification",
  "fretboard-shapes": "guitar-fretboard-intervals-chords",
  "staff-paper": "printable-staff-paper",
  "staff-writer": "write-notes-intervals-chords-on-staff",
  "theory-calculator": "music-theory-calculator",
} as const;

export function practiceRoute(file: keyof typeof slugs) {
  return { file, slug: slugs[file] };
}

const routes = Object.entries(slugs).filter(([file]) =>
  isTemplateAvailable(file),
);
export const practiceFile = (slug: string) =>
  routes.find(([, value]) => value === slug)?.[0];
const byFile = new Map<string, string>(routes);
export const practiceSlug = (file: string) => byFile.get(file);

/**
 * A listed tool's guide is at /guides/{its practice slug}-guide. Worked out from the tool alone, so a practice page can
 * link to it, and the app can tell whose guide an address is, without loading the guides (guides/tools).
 */
const GUIDE = "-guide";
export const toolGuideSlug = (file: string) => {
  const slug = UNLISTED_TEMPLATES.has(file) ? undefined : practiceSlug(file);
  return slug && slug + GUIDE;
};
export const toolGuideFile = (slug: string) => {
  const file = slug.endsWith(GUIDE)
    ? practiceFile(slug.slice(0, -GUIDE.length))
    : undefined;
  return file && !UNLISTED_TEMPLATES.has(file) ? file : undefined;
};

/** How many tools have a practice page and are on the templates list. */
export const listedPracticeCount = () =>
  routes.filter(([file]) => !UNLISTED_TEMPLATES.has(file)).length;

/** Where a template opens: its practice page when it has one, otherwise the template page. */
export const templatePath = (file: string) => {
  const slug = practiceSlug(file);
  return slug ? `/practice/${slug}` : `/templates/${file}`;
};

/** Bump when replacing screenshots so a browser with fresh cached artwork requests the new files. */
const PREVIEW_REVISION = 3;
export const templatePreviewSrc = (file: string) =>
  `/social/${file}?v=${PREVIEW_REVISION}`;

/** A practice page's screenshot under apps/web/public/social, for sharing and the templates list. */
export const practiceImageSrc = (page: { slug: string }) =>
  templatePreviewSrc(`${page.slug}.jpg`);

/** The practice-page illustration for a template file, or null when the template has no public page. */
export function templateImageSrc(file: string) {
  const slug = practiceSlug(file);
  return slug ? practiceImageSrc({ slug }) : null;
}
