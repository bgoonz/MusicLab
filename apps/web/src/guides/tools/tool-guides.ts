import { toolGuideSlug } from "../../library/practice-pages/practice-routes";

/**
 * The guides to each tool on the templates list: what the Guides page, the sitemap and the search data need. Their
 * words are in words/{file}.ts, which only the guide's own page loads (load.ts).
 *
 * A guide and its tool's practice page answer different searches, so neither repeats the other: the practice page is
 * for someone who wants the tool ("online metronome"), the guide for someone who wants to know how to use it, what a
 * setting does or how it works. Titles and summaries here say so (docs/features/operations/search-and-indexing.md).
 */
export interface ToolGuideEntry {
  /** The template file (templates/{file}.html). */
  file: string;
  /** The page's heading: short, so the tool under it still fits a phone's first screen. */
  title: string;
  /** The title in search results and the browser's tab, when the heading is too long for it. */
  searchTitle?: string;
  /** The meta description, and the line under the title on the Guides page. At most 160 characters. */
  summary: string;
  /** When it first appeared and when its words last changed in substance (YYYY-MM-DD). */
  published: string;
  updated: string;
}

export const TOOL_GUIDES: readonly ToolGuideEntry[] = [
  {
    file: "standard-metronome",
    title: "How to use the metronome",
    searchTitle: "How to Use a Metronome: Every Setting",
    summary:
      "Set a tempo, choose a time signature, drop out whole bars or random beats, and speed up bit by bit. What every metronome setting does, and how it keeps time.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "chord-play-along",
    title: "How to make a backing track",
    searchTitle: "Make a Backing Track from Any Chords",
    summary:
      "Enter chords by pressing notes or typing a chart, choose a groove and bass line, loop hard bars and change key. Every Chord Play-Along setting explained.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "chromatic-tuner",
    title: "How to use the tuner and drone",
    searchTitle: "How to Tune an Instrument and Use a Drone",
    summary:
      "Tune any instrument by microphone, hold a note steady, and play long tones against a drone. What cents, A4 and every tuner setting mean, and how it hears you.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "vocal-warm-ups",
    title: "How to warm up your voice",
    searchTitle: "How to Warm Up Your Voice: Every Setting",
    summary:
      "Find your range, choose an exercise and sing it up and down by half steps. What each vocal warm-up is for, what every setting does, and when to stop.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "trade-fours",
    title: "How to trade fours",
    searchTitle: "How to Trade Fours: Echo and Answer",
    summary:
      "Hear a phrase, then play it back or answer with your own. How to choose the length, difficulty and band, what your score means, and how your playing is heard.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "looper",
    title: "How to use a looper pedal",
    searchTitle: "How to Use a Looper Pedal Online",
    summary:
      "Record a loop that closes on the beat, add layers and keep them in time. Every looper setting explained, with help for headphones, delay and saving your loop.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "note-reader",
    title: "How to learn to read music",
    searchTitle: "How to Read Notes, Intervals and Chords",
    summary:
      "Read notes, intervals, scales and chords on the staff, one small step at a time. How to choose what to practice, every setting, and ways to answer faster.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "key-signature-reader",
    title: "How to learn key signatures",
    searchTitle: "How to Learn and Read Key Signatures",
    summary:
      "Name any major or minor key from its sharps or flats, then write the signature yourself. The rules that help, every setting, and how missed keys come back.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "fretboard-shapes",
    title: "How to learn the fretboard",
    searchTitle: "How to Learn the Notes on the Fretboard",
    summary:
      "Find any note on guitar or bass and name intervals and chords from their shapes. How to begin with a few strings, and what each fretboard setting changes.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "interval-ear",
    title: "How to train your ear",
    searchTitle: "How to Train Your Ear: Where to Begin",
    summary:
      "Learn to hear intervals, chords, scales and progressions, in an order that builds up. What every ear training setting does and how missed sounds come back.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "groove-pads",
    title: "How to program a drum beat",
    searchTitle: "How to Program a Drum Beat, Step by Step",
    summary:
      "Build a drum pattern on 16 steps, add accents and swing, then play along or save it as MIDI or audio. Every drum machine setting, and how to test your time.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "polyrhythm-trainer",
    title: "How to practice polyrhythms",
    searchTitle: "How to Practice Polyrhythms: 3 Against 2",
    summary:
      "Play 3 against 2, 4 against 3 and more, one voice at a time and then both. How to use the trainer, what each setting does, and how your timing is scored.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "rhythm-reading",
    title: "How to practice rhythm reading",
    searchTitle: "How to Read Rhythms: Tap, Clap and Check",
    summary:
      "Read a rhythm, tap or clap it, and see which notes came early or late. How to choose a level, sight-read new bars, and understand every setting and score.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "sight-reading-listen",
    title: "How to practice sight-reading",
    searchTitle: "How to Practice Sight-Reading by Yourself",
    summary:
      "Play a tune from the page and see each note marked right, early, late or wrong. Set up a microphone or MIDI keyboard, slow down, and use every setting well.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "score-player",
    title: "How to play a MusicXML file",
    searchTitle: "How to Open and Play a MusicXML File",
    summary:
      "Open a MusicXML score, hear it, loop hard bars and switch off the part you want to play. Every score player setting explained, including Wait for me.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "song-studio",
    title: "How to turn a song into sheet music",
    searchTitle: "Get Chords and Sheet Music from a Song",
    summary:
      "Open a recording and get its chords, a lead sheet and a score. How to fix the timing, hear one instrument alone, change key, and save a PDF or MIDI file.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "tab-riff-trainer",
    title: "How to practice a riff from tab",
    searchTitle: "How to Practice a Guitar Riff from Tab",
    summary:
      "Follow a riff on tab and neck, loop hard bars and bring it up to speed. How to write your own riff, open a Guitar Pro file, and what every setting does.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "staff-paper",
    title: "How to print staff paper",
    searchTitle: "How to Print Staff Paper at True Size",
    summary:
      "Choose staves, clefs, tab or bar lines, then save a PDF that prints at the right size. What each blank staff paper setting does, and how to fix printing.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
  {
    file: "theory-calculator",
    title: "How to use the theory calculator",
    searchTitle: "How to Find the Name of a Chord",
    summary:
      "Press notes to find out which chord, scale or interval they make, or choose one to see and hear it. How keys and Roman numerals work, and every setting.",
    published: "2026-12-31",
    updated: "2026-12-31",
  },
];

export const toolGuideOf = (file: string | undefined) =>
  TOOL_GUIDES.find((guide) => guide.file === file);

/** The guide at /guides/{slug}, if it is one of these. */
export const toolGuideAt = (slug: string) =>
  TOOL_GUIDES.find((guide) => toolGuideSlug(guide.file) === slug);

/** Its address on the site. */
export const toolGuidePath = (guide: ToolGuideEntry) =>
  `/guides/${toolGuideSlug(guide.file)}`;
