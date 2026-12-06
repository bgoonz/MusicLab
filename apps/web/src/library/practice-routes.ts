/** Public practice URLs shared by the router, template cards and pre-rendered pages. */
const slugs = {
  "youtube-practice": "youtube-passage-practice",
  "video-loop-practice": "loop-tiktok-instagram-video",
  "media-speed-trainer": "slow-down-music-speed-trainer",
  "song-chord-map": "song-chord-map",
  "transcribe-helper": "transcribe-music-by-ear",
  "gap-click-ramp": "metronome-with-silent-bars",
  "offbeat-click-ladder": "offbeat-click-metronome",
  "metric-modulation-metronome": "metric-modulation-metronome",
  "tempo-switch-practice": "tempo-switch-practice",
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
  "vocal-warm-ups": "vocal-warm-ups-in-your-range",
  "tuner-long-tones": "online-tuner-long-tones",
  "chromatic-tuner": "chromatic-tuner",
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
  "practice-randomizer": "random-chord-progression",
  "pop-schema-ear": "pop-chord-progression-ear-training",
  "score-player": "musicxml-score-player",
} as const;

export function practiceRoute(file: keyof typeof slugs) {
  return { file, slug: slugs[file] };
}

const routes = Object.entries(slugs);
export const practiceFile = (slug: string) => routes.find(([, value]) => value === slug)?.[0];
const byFile = new Map<string, string>(routes);
export const practiceSlug = (file: string) => byFile.get(file);

/** Bump when replacing screenshots so a browser with fresh cached artwork requests the new files. */
const PREVIEW_REVISION = 2;
export const templatePreviewSrc = (file: string) => `/social/${file}?v=${PREVIEW_REVISION}`;

/** A practice page's screenshot under apps/web/public/social, for sharing and the templates list. */
export const practiceImageSrc = (page: { slug: string }) => templatePreviewSrc(`${page.slug}.jpg`);

/** The practice-page illustration for a template file, or null when the template has no public page. */
export function templateImageSrc(file: string) {
  const slug = practiceSlug(file);
  return slug ? practiceImageSrc({ slug }) : null;
}
