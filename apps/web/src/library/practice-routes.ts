import { isTemplateAvailable } from "../../../../templates/feature-flags";

/** Public practice URLs shared by the router, template cards and pre-rendered pages. */
const slugs = {
  "video-loop-practice": "loop-tiktok-instagram-video",
  "transcribe-helper": "transcribe-music-by-ear",
  "standard-metronome": "online-metronome",
  "gap-click-ramp": "metronome-with-silent-bars",
  "offbeat-click-ladder": "offbeat-click-metronome",
  "tempo-switch-practice": "tempo-switch-practice",
  "chord-play-along": "chord-progression-play-along",
  "groove-pads": "online-drum-machine",
  "rhythm-reading": "rhythm-reading-practice",
  "interval-ear": "interval-ear-training",
  "chord-quality-ear": "chord-ear-training",
  "scale-ear": "scale-and-mode-ear-training",
  "vocal-warm-ups": "vocal-warm-ups-in-your-range",
  "chromatic-tuner": "chromatic-tuner",
  "intonation-drone": "tuning-drone-intonation",
  "note-reader": "note-reading-practice",
  "fretboard-finder": "guitar-fretboard-notes",
  "trade-fours": "trade-fours-rhythm-call-and-response",
  "chord-voicing-lab": "chord-voicings-guitar-ukulele-piano",
  "polyrhythm-trainer": "polyrhythm-trainer",
  "chord-change-minute": "one-minute-chord-changes",
  "sight-reading-listen": "sight-reading-practice",
  "spaced-repetition-quiz": "music-theory-flashcards",
  "wait-mode-play-along": "piano-wait-mode-play-along",
  "sing-back": "sing-back-intervals-melodies",
  looper: "online-looper-pedal",
  "tab-riff-trainer": "guitar-tab-riff-trainer",
  "practice-randomizer": "random-chord-progression",
  "pop-schema-ear": "pop-chord-progression-ear-training",
  "score-player": "musicxml-score-player",
  "scale-reader": "scale-identification-practice",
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

/** Where a template opens: its practice page when it has one, otherwise the template page. */
export const templatePath = (file: string) => {
  const slug = practiceSlug(file);
  return slug ? `/practice/${slug}` : `/templates/${file}`;
};

/** Bump when replacing screenshots so a browser with fresh cached artwork requests the new files. */
const PREVIEW_REVISION = 2;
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
