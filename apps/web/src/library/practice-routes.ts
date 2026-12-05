/** Public practice URLs shared by the router, template cards and pre-rendered pages. */
const slugs = {
  "youtube-practice": "youtube-passage-practice",
  "video-loop-practice": "loop-tiktok-instagram-video",
  "media-speed-trainer": "slow-down-music-speed-trainer",
  "transcribe-helper": "transcribe-music-by-ear",
  "gap-click-ramp": "metronome-with-silent-bars",
  "silent-bar-drift": "rushing-dragging-timing-test",
  "chord-play-along": "chord-progression-play-along",
  "chart-play-along": "jazz-chord-chart-play-along",
  "groove-pads": "online-drum-machine",
  "rhythm-reading": "rhythm-reading-practice",
  "interval-ear": "interval-ear-training",
  "chord-quality-ear": "chord-ear-training",
  "roman-numeral-decoder": "roman-numeral-practice",
  "scale-ear": "scale-and-mode-ear-training",
  "pitch-match": "pitch-matching-practice",
  "vibrato-range-coach": "vibrato-and-vocal-range-test",
  "tuner-long-tones": "online-tuner-long-tones",
  "intonation-drone": "tuning-drone-intonation",
  "intonation-long-tones": "long-tones-intonation-tendencies",
  "note-reader": "note-reading-practice",
  "keyboard-note-finder": "piano-keyboard-notes",
  "fretboard-finder": "guitar-fretboard-notes",
  "trade-fours": "trade-fours-rhythm-call-and-response",
  "chord-voicing-lab": "chord-voicings-guitar-ukulele-piano",
  "practice-timer": "music-practice-timer",
  "polyrhythm-trainer": "polyrhythm-trainer",
  "functional-ear": "functional-ear-training",
  "note-reading-race": "note-reading-race",
  "chord-change-minute": "one-minute-chord-changes",
  "improv-jam-tracks": "jam-tracks-all-12-keys",
  "sight-reading-placement": "sight-reading-level-test",
  "spaced-repetition-quiz": "music-theory-flashcards",
  "wait-mode-play-along": "piano-wait-mode-play-along",
  "sing-back": "sing-back-intervals-melodies",
  "looper": "online-looper-pedal",
  "key-signature-writer": "key-signature-practice",
  "tab-riff-trainer": "guitar-tab-riff-trainer",
  "accidental-helper": "accidental-practice",
  "echo-phrase": "echo-a-phrase-by-ear",
} as const;

/** Pages with no painted picture of their own borrow another page's. */
const borrowedArt: Partial<Record<string, string>> = {
  "key-signature-writer": "music-theory-flashcards.jpg",
  "tab-riff-trainer": "guitar-fretboard-notes.jpg",
  "accidental-helper": "music-theory-flashcards.jpg",
  "echo-phrase": "interval-ear-training.jpg",
};

export function practiceRoute(file: keyof typeof slugs) {
  return { file, slug: slugs[file], socialImage: borrowedArt[file] };
}

const routes = Object.entries(slugs);
export const practiceFile = (slug: string) => routes.find(([, value]) => value === slug)?.[0];
const byFile = new Map<string, string>(routes);
export const practiceSlug = (file: string) => byFile.get(file);

/** A practice page's illustration under apps/web/public/social, painted for search and the templates list. */
export const practiceImageFile = (page: { slug: string; socialImage?: string }) => page.socialImage ?? `${page.slug}.jpg`;
export const practiceImageSrc = (page: { slug: string; socialImage?: string }) => `/social/${practiceImageFile(page)}`;

/** The practice-page illustration for a template file, or null when the template has no public page. */
export function templateImageSrc(file: string) {
  const slug = practiceSlug(file);
  return slug ? practiceImageSrc({ slug, socialImage: borrowedArt[file] }) : null;
}
