/**
 * K-2 (Bryan, 16 December 2026): old practice and template addresses inside the app. Hosting sends them on
 * with a 301 (firebase.json `hosting.redirects`), but the iPhone app claims /practice/* and /templates/*
 * links and shows them itself, and a link inside the site (a lesson plan, a post) never asks Hosting: both
 * showed "Not found" or the merged tool without its preset. The router sends them on the same way.
 * legacy-links.test.ts keeps this list equal to firebase.json: add a redirect there and here together.
 */
export const LEGACY_LINKS: ReadonlyMap<string, string> = new Map([
  ["/practice/twelve-tone-matrix", "/templates"],
  ["/templates/twelve-tone-matrix", "/templates"],
  ["/templates/twelve-tone-matrix/edit", "/templates"],
  ["/practice/twelve-tone-matrix-calculator", "/templates"],
  ["/templates/tone-row-matrix", "/templates"],
  ["/templates/tone-row-matrix/edit", "/templates"],
  [
    "/practice/youtube-passage-practice",
    "/practice/loop-tiktok-instagram-video",
  ],
  ["/templates/youtube-practice", "/practice/loop-tiktok-instagram-video"],
  ["/templates/youtube-practice/edit", "/templates/video-loop-practice/edit"],
  [
    "/practice/rushing-dragging-timing-test",
    "/practice/metronome-with-silent-bars",
  ],
  ["/templates/silent-bar-drift", "/practice/metronome-with-silent-bars"],
  ["/templates/silent-bar-drift/edit", "/templates/gap-click-ramp/edit"],
  [
    "/practice/note-reading-race",
    "/practice/note-reading-practice?settings=eyJtb2RlIjoicmFjZSJ9",
  ],
  [
    "/templates/note-reading-race",
    "/practice/note-reading-practice?settings=eyJtb2RlIjoicmFjZSJ9",
  ],
  ["/templates/note-reading-race/edit", "/templates/note-reader/edit"],
  [
    "/practice/jazz-chord-chart-play-along",
    "/practice/chord-progression-play-along?settings=eyJkcnVtcyI6InN3aW5nIiwiYmFzcyI6IndhbGtpbmcifQ",
  ],
  [
    "/templates/chart-play-along",
    "/practice/chord-progression-play-along?settings=eyJkcnVtcyI6InN3aW5nIiwiYmFzcyI6IndhbGtpbmcifQ",
  ],
  ["/templates/chart-play-along/edit", "/templates/chord-play-along/edit"],
  [
    "/practice/online-tuner-long-tones",
    "/practice/chromatic-tuner?settings=eyJob2xkIjp0cnVlfQ",
  ],
  [
    "/templates/tuner-long-tones",
    "/practice/chromatic-tuner?settings=eyJob2xkIjp0cnVlfQ",
  ],
  ["/templates/tuner-long-tones/edit", "/templates/chromatic-tuner/edit"],
  [
    "/practice/pitch-matching-practice",
    "/practice/sing-back-intervals-melodies",
  ],
  ["/templates/pitch-match", "/practice/sing-back-intervals-melodies"],
  ["/templates/pitch-match/edit", "/templates/sing-back/edit"],
  [
    "/practice/long-tones-intonation-tendencies",
    "/practice/chromatic-tuner?settings=eyJ0b29sIjoiZHJvbmUifQ",
  ],
  [
    "/templates/intonation-long-tones",
    "/practice/chromatic-tuner?settings=eyJ0b29sIjoiZHJvbmUifQ",
  ],
  ["/templates/intonation-long-tones/edit", "/templates/chromatic-tuner/edit"],
  [
    "/practice/song-chord-map",
    "/practice/loop-tiktok-instagram-video?settings=eyJzb3VyY2UiOiJyZWNvcmRpbmcifQ",
  ],
  [
    "/templates/song-chord-map",
    "/practice/loop-tiktok-instagram-video?settings=eyJzb3VyY2UiOiJyZWNvcmRpbmcifQ",
  ],
  ["/templates/song-chord-map/edit", "/templates/video-loop-practice/edit"],
  [
    "/practice/slow-down-music-speed-trainer",
    "/practice/loop-tiktok-instagram-video?settings=eyJzb3VyY2UiOiJyZWNvcmRpbmcifQ",
  ],
  [
    "/templates/media-speed-trainer",
    "/practice/loop-tiktok-instagram-video?settings=eyJzb3VyY2UiOiJyZWNvcmRpbmcifQ",
  ],
  [
    "/templates/media-speed-trainer/edit",
    "/templates/video-loop-practice/edit",
  ],
  ["/practice/metric-modulation-metronome", "/practice/online-metronome"],
  ["/templates/metric-modulation-metronome", "/practice/online-metronome"],
  ["/templates/metric-modulation-metronome/edit", "/templates"],
  ["/practice/echo-a-phrase-by-ear", "/practice/sing-back-intervals-melodies"],
  ["/templates/echo-phrase", "/practice/sing-back-intervals-melodies"],
  ["/templates/echo-phrase/edit", "/templates"],
  ["/practice/functional-ear-training", "/practice/interval-ear-training"],
  ["/templates/functional-ear", "/practice/interval-ear-training"],
  ["/templates/functional-ear/edit", "/templates"],
  ["/practice/note-ear-training", "/practice/interval-ear-training"],
  ["/templates/note-ear", "/practice/interval-ear-training"],
  ["/templates/note-ear/edit", "/templates"],
  ["/practice/music-practice-timer", "/templates"],
  ["/templates/practice-timer", "/templates"],
  ["/templates/practice-timer/edit", "/templates"],
  [
    "/practice/vibrato-and-vocal-range-test",
    "/practice/vocal-warm-ups-in-your-range",
  ],
  ["/templates/vibrato-range-coach", "/practice/vocal-warm-ups-in-your-range"],
  ["/templates/vibrato-range-coach/edit", "/templates"],
  ["/practice/sight-reading-level-test", "/practice/sight-reading-practice"],
  ["/templates/sight-reading-placement", "/practice/sight-reading-practice"],
  ["/templates/sight-reading-placement/edit", "/templates"],
  ["/practice/accidental-practice", "/templates"],
  ["/templates/accidental-helper", "/templates"],
  ["/templates/accidental-helper/edit", "/templates"],
  [
    "/practice/piano-keyboard-notes",
    "/practice/piano-interval-chord-identification",
  ],
  [
    "/templates/keyboard-note-finder",
    "/practice/piano-interval-chord-identification",
  ],
  ["/templates/keyboard-note-finder/edit", "/templates"],
  ["/practice/roman-numeral-practice", "/templates"],
  ["/templates/roman-numeral-decoder", "/templates"],
  ["/templates/roman-numeral-decoder/edit", "/templates"],
  [
    "/practice/jam-tracks-all-12-keys",
    "/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJiYXNzIjoid2Fsa2luZyIsImtleXMiOiI1Iiwic2NhbGUiOiJrZXlib2FyZCJ9",
  ],
  [
    "/templates/improv-jam-tracks",
    "/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJiYXNzIjoid2Fsa2luZyIsImtleXMiOiI1Iiwic2NhbGUiOiJrZXlib2FyZCJ9",
  ],
  ["/templates/improv-jam-tracks/edit", "/templates/chord-play-along/edit"],
  [
    "/practice/interval-identification-practice",
    "/practice/note-reading-practice?settings=eyJyZWFkIjoiaW50ZXJ2YWxzIn0",
  ],
  [
    "/templates/interval-reader",
    "/practice/note-reading-practice?settings=eyJyZWFkIjoiaW50ZXJ2YWxzIn0",
  ],
  ["/templates/interval-reader/edit", "/templates/note-reader/edit"],
  [
    "/practice/chord-identification-practice",
    "/practice/note-reading-practice?settings=eyJyZWFkIjoiY2hvcmRzIn0",
  ],
  [
    "/templates/chord-reader",
    "/practice/note-reading-practice?settings=eyJyZWFkIjoiY2hvcmRzIn0",
  ],
  ["/templates/chord-reader/edit", "/templates/note-reader/edit"],
  [
    "/practice/key-signature-practice",
    "/practice/key-signature-identification?settings=eyJ0YXNrIjoid3JpdGUifQ",
  ],
  [
    "/templates/key-signature-writer",
    "/practice/key-signature-identification?settings=eyJ0YXNrIjoid3JpdGUifQ",
  ],
  [
    "/templates/key-signature-writer/edit",
    "/templates/key-signature-reader/edit",
  ],
  [
    "/practice/guitar-fretboard-notes",
    "/practice/guitar-fretboard-intervals-chords?settings=eyJ0b29sIjoiZmluZGVyIn0",
  ],
  [
    "/templates/fretboard-finder",
    "/templates/fretboard-shapes?settings=eyJ0b29sIjoiZmluZGVyIn0",
  ],
  ["/templates/fretboard-finder/edit", "/templates/fretboard-shapes/edit"],
  [
    "/practice/scale-identification-practice",
    "/practice/note-reading-practice?settings=eyJyZWFkIjoic2NhbGVzIn0",
  ],
  [
    "/templates/scale-reader",
    "/templates/note-reader?settings=eyJyZWFkIjoic2NhbGVzIn0",
  ],
  ["/templates/scale-reader/edit", "/templates/note-reader/edit"],
  [
    "/practice/chord-ear-training",
    "/practice/interval-ear-training?settings=eyJoZWFyIjoiY2hvcmRzIn0",
  ],
  [
    "/templates/chord-quality-ear",
    "/templates/interval-ear?settings=eyJoZWFyIjoiY2hvcmRzIn0",
  ],
  ["/templates/chord-quality-ear/edit", "/templates/interval-ear/edit"],
  [
    "/practice/scale-and-mode-ear-training",
    "/practice/interval-ear-training?settings=eyJoZWFyIjoic2NhbGVzIn0",
  ],
  [
    "/templates/scale-ear",
    "/templates/interval-ear?settings=eyJoZWFyIjoic2NhbGVzIn0",
  ],
  ["/templates/scale-ear/edit", "/templates/interval-ear/edit"],
  [
    "/practice/pop-chord-progression-ear-training",
    "/practice/interval-ear-training?settings=eyJoZWFyIjoicHJvZ3Jlc3Npb25zIn0",
  ],
  [
    "/templates/pop-schema-ear",
    "/templates/interval-ear?settings=eyJoZWFyIjoicHJvZ3Jlc3Npb25zIn0",
  ],
  ["/templates/pop-schema-ear/edit", "/templates/interval-ear/edit"],
  [
    "/practice/offbeat-click-metronome",
    "/practice/metronome-with-silent-bars?settings=eyJkcmlsbCI6Im9mZmJlYXRzIn0",
  ],
  [
    "/templates/offbeat-click-ladder",
    "/templates/gap-click-ramp?settings=eyJkcmlsbCI6Im9mZmJlYXRzIn0",
  ],
  ["/templates/offbeat-click-ladder/edit", "/templates/gap-click-ramp/edit"],
  [
    "/practice/tempo-switch-practice",
    "/practice/metronome-with-silent-bars?settings=eyJkcmlsbCI6InN3aXRjaCJ9",
  ],
  [
    "/templates/tempo-switch-practice",
    "/templates/gap-click-ramp?settings=eyJkcmlsbCI6InN3aXRjaCJ9",
  ],
  ["/templates/tempo-switch-practice/edit", "/templates/gap-click-ramp/edit"],
  [
    "/practice/piano-wait-mode-play-along",
    "/practice/sight-reading-practice?settings=eyJwbGF5Ijoid2FpdCJ9",
  ],
  [
    "/templates/wait-mode-play-along",
    "/templates/sight-reading-listen?settings=eyJwbGF5Ijoid2FpdCJ9",
  ],
  [
    "/templates/wait-mode-play-along/edit",
    "/templates/sight-reading-listen/edit",
  ],
  [
    "/practice/transcribe-music-by-ear",
    "/practice/loop-tiktok-instagram-video?settings=eyJzb3VyY2UiOiJyZWNvcmRpbmcifQ",
  ],
  [
    "/templates/transcribe-helper",
    "/templates/video-loop-practice?settings=eyJzb3VyY2UiOiJyZWNvcmRpbmcifQ",
  ],
  ["/templates/transcribe-helper/edit", "/templates/video-loop-practice/edit"],
  [
    "/practice/tuning-drone-intonation",
    "/practice/chromatic-tuner?settings=eyJ0b29sIjoiZHJvbmUifQ",
  ],
  [
    "/templates/intonation-drone",
    "/templates/chromatic-tuner?settings=eyJ0b29sIjoiZHJvbmUifQ",
  ],
  ["/templates/intonation-drone/edit", "/templates/chromatic-tuner/edit"],
  [
    "/practice/chord-voicings-guitar-ukulele-piano",
    "/practice/chord-progression-play-along?settings=eyJzaGFwZXMiOiJndWl0YXIiLCJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBBNyIsImJwbSI6NzB9",
  ],
  [
    "/templates/chord-voicing-lab",
    "/templates/chord-play-along?settings=eyJzaGFwZXMiOiJndWl0YXIiLCJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBBNyIsImJwbSI6NzB9",
  ],
  ["/templates/chord-voicing-lab/edit", "/templates/chord-play-along/edit"],
  [
    "/practice/music-theory-flashcards",
    "/practice/key-signature-identification",
  ],
  ["/templates/spaced-repetition-quiz", "/templates/key-signature-reader"],
  [
    "/templates/spaced-repetition-quiz/edit",
    "/templates/key-signature-reader/edit",
  ],
]);

/** Where an old address goes now (with the query and hash it came with), or null for any other address. */
export function legacyLink(
  pathname: string,
  search = "",
  hash = "",
): string | null {
  const path =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  const to = LEGACY_LINKS.get(path);
  if (to === undefined) return null;
  // The preset in the new address wins; anything else the old link carried comes along.
  const [base, query = ""] = to.split("?");
  const params = new URLSearchParams(search);
  for (const [key, value] of new URLSearchParams(query)) params.set(key, value);
  const joined = params.toString();
  return `${base}${joined ? `?${joined}` : ""}${hash}`;
}
