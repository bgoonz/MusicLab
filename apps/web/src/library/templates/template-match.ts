import type { Template } from "./templates";

/**
 * Words people use for what a template already does, beyond its title and description. A match
 * only needs to be good enough to offer the template: "Build my own anyway" is always one click away.
 */
const SYNONYMS: Record<string, string[]> = {
  "standard-metronome": [
    "metronome",
    "click track",
    "tap tempo",
    "time signature",
    "odd meter",
    "7/8",
    "6/8",
    "subdivision",
    "accent",
    "beat",
    "bpm",
    "speed trainer",
    "drops out",
    "drop out",
    "goes silent",
    "silent bars",
    "silent",
    "inner pulse",
    "inner time",
    "keep time",
    "speeds up",
    "tempo ramp",
    "gap",
  ],
  "gap-click-ramp": [
    "metronome",
    "click",
    "drops out",
    "drop out",
    "silent bars",
    "silent",
    "inner pulse",
    "inner time",
    "keep time",
    "speeds up",
    "tempo ramp",
    "gap",
    "offbeat click",
    "displaced click",
    "click displacement",
    "click on the and",
    "offbeat click metronome",
    "random tempo",
    "shuffled tempos",
    "switch tempos",
    "alternating tempos",
    "three tempo",
  ],
  "interval-ear": [
    "intervals",
    "interval",
    "ear training",
    "name the distance",
    "perfect fifth",
    "major third",
    "chord quality",
    "major 7",
    "maj7",
    "dominant 7",
    "dom7",
    "minor 7",
    "diminished",
    "augmented",
    "hear chords",
    "chord ear",
    "scales by ear",
    "modes",
    "dorian",
    "mixolydian",
    "pentatonic",
    "blues scale",
    "doo-wop",
    "four chord",
    "four-chord",
    "pop progression",
    "singer/songwriter",
    "hopscotch",
    "pop schema",
    "plagal",
    "lament",
    "royal road",
    "twelve-bar blues",
    "flamenco",
    "name the progression",
  ],
  "note-reader": [
    "sight reading",
    "sight-reading",
    "read notes",
    "note reading",
    "staff",
    "treble clef",
    "bass clef",
    "flashcards",
    "note race",
    "against the clock",
    "interval reading",
    "name the interval",
    "interval identification",
    "chord reading",
    "name the chord",
    "chord identification",
    "figured bass",
  ],
  "song-studio": [
    "song chords",
    "chords of a song",
    "chord finder",
    "find the key",
    "song key",
    "bpm of a song",
    "transcribe a song",
    "transcription",
    "song sections",
    "chord progression of a song",
  ],
  "score-player": [
    "musicxml",
    "score player",
    "play my score",
    "sheet music player",
    "mxl",
    "musescore",
    "soundslice",
  ],
  "theory-calculator": [
    "music theory",
    "chord namer",
    "name this chord",
    "what chord is this",
    "roman numeral",
    "roman numerals",
    "chord identifier",
  ],
  "practice-randomizer": [
    "random chord progression",
    "chord randomizer",
    "random progression",
    "roll a progression",
    "practice randomizer",
  ],
  "fretboard-shapes": [
    "fretboard",
    "guitar neck",
    "notes on the guitar",
    "frets",
  ],
  "rhythm-reading": [
    "rhythm reading",
    "read rhythms",
    "clap",
    "tap the rhythm",
    "sight-read rhythms",
  ],
  "groove-pads": [
    "drum machine",
    "drum loop",
    "beat to play along",
    "groove",
    "swing",
  ],
  "chord-play-along": [
    "play along",
    "backing track",
    "chord progression",
    "band",
    "every key",
    "jam",
    "chord chart",
    "walking bass",
    "lead sheet",
    "jam track",
    "all 12 keys",
    "improvise",
    "improvisation",
    "solo over",
    "voicings",
    "voice leading",
    "chord shapes",
    "ukulele chords",
    "guitar chords",
  ],
  "vocal-warm-ups": [
    "vocal warm-up",
    "vocal warm up",
    "warm-ups",
    "warm up my voice",
    "lip trill",
    "lip trills",
    "siren",
    "sirens",
    "vocal exercises",
    "singing exercises",
  ],
  "sing-back": [
    "sing back",
    "sing the note",
    "pitch matching",
    "match pitch",
    "sing intervals",
    "sing a melody",
  ],
  "chromatic-tuner": [
    "chromatic tuner",
    "guitar tuner",
    "bass tuner",
    "ukulele tuner",
    "tune my guitar",
    "tune a guitar",
    "instrument tuner",
    "concert pitch",
    "tuner",
    "long tones",
    "in tune",
    "hold a note",
    "drone",
    "reference pitch",
    "intonation",
    "intonation map",
    "sharp or flat",
    "intonation tendencies",
  ],
  "trade-fours": ["trade fours", "call and response", "trading", "echo"],
  "video-loop-practice": [
    "loop a video",
    "tiktok",
    "instagram",
    "facebook video",
    "youtube",
    "video passage",
    "transcribe",
    "transcription",
    "work out a song",
    "learn by ear",
    "slow down",
    "speed trainer",
    "my recording",
    "audio file",
    "loop the hard bit",
    "chord chart",
    "chords in a song",
    "find the chords",
    "chords of a song",
  ],
  looper: [
    "looper",
    "loop pedal",
    "loop station",
    "overdub",
    "record a loop",
    "layer loops",
  ],
};

/** The words people use for a template, for the search on Templates. */
export const searchWords = (file: string) => (SYNONYMS[file] ?? []).join(" ");

const STOP = new Set([
  "a",
  "an",
  "the",
  "for",
  "with",
  "and",
  "or",
  "to",
  "of",
  "in",
  "on",
  "my",
  "me",
  "i",
  "that",
  "it",
  "is",
  "so",
  "can",
  "tool",
  "practice",
  "practicing",
  "app",
  "make",
  "build",
  "want",
  "every",
  "some",
  "help",
  "helps",
  "something",
  "like",
  "where",
  "which",
  "check",
]);

const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}#♭♯]+/u)
    .filter((w) => w.length > 2 && !STOP.has(w));

/**
 * Every template scored against a request, best first: a synonym phrase counts 3, a word in the title
 * 2, a word in the description 1.
 */
function scoreTemplates(templates: Template[], request: string) {
  const text = ` ${request.toLowerCase().replace(/\s+/g, " ")} `;
  const asked = [...new Set(words(request))];
  return {
    asked,
    scored: templates
      .flatMap((template) => {
        if (!template.tool) return [];
        const title = new Set(words(template.tool.manifest.title));
        const description = new Set(words(template.tool.manifest.description));
        // Whole words, allowing a plural ("chord" finds "chords").
        const has = (set: Set<string>, word: string) =>
          set.has(word) ||
          set.has(`${word}s`) ||
          (word.endsWith("s") && set.has(word.slice(0, -1)));
        const phrases = (SYNONYMS[template.file] ?? []).filter((phrase) =>
          text.includes(` ${phrase}`),
        ).length;
        const fromWords = asked.reduce(
          (sum, word) =>
            sum + (has(title, word) ? 2 : has(description, word) ? 1 : 0),
          0,
        );
        return [{ template, phrases, score: phrases * 3 + fromWords }];
      })
      .sort((a, b) => b.score - a.score),
  };
}

/**
 * The template that already does what a build request describes, if one clearly does. Needs 4 with a
 * synonym phrase (6 without one) and a clear lead over the runner-up. Local and free: no AI involved.
 */
export function matchTemplate(
  templates: Template[],
  request: string,
): Template | null {
  const { asked, scored } = scoreTemplates(templates, request);
  if (asked.length < 2) return null;
  const [best, next] = scored;
  // A known phrase ("drops out", "long tones") is a strong sign; loose word overlap needs more.
  if (!best || best.score < (best.phrases ? 4 : 6)) return null;
  if (next && next.score > best.score - 2) return null;
  return best.template;
}

/**
 * The template closest to a request, to play while a tool is built: looser than matchTemplate (a
 * synonym phrase, or a title word and a description word, is enough), but never just anything.
 */
export function closestTemplate(
  templates: Template[],
  request: string,
): Template | null {
  const [best] = scoreTemplates(templates, request).scored;
  return best && best.score >= 3 ? best.template : null;
}
