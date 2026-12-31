import { isTemplateAvailable } from "../../../../../templates/feature-flags";
import { practiceRoute } from "../practice-pages/practice-routes";

/** What a card shows of a practice page. */
export interface PopularPage {
  file: string;
  slug: string;
  title: string;
  description: string;
}

/**
 * Free tools that work with no account, in the order a new visitor is most likely to want them. The words are copies of
 * those in practice-pages/seo.ts, so home downloads these six and not every practice page's text;
 * popular-pages.test.ts keeps the two equal.
 */
const POPULAR: PopularPage[] = [
  {
    ...practiceRoute("standard-metronome"),
    title: "Online Metronome with Silent Bars",
    description:
      "A free online metronome that can go silent for whole bars or drop beats at random, with tap tempo, 1/4 to 12/8, groove patterns and a speed trainer.",
  },
  {
    ...practiceRoute("interval-ear"),
    title: "Interval and Chord Ear Training",
    description:
      "Free ear training: name intervals, chord qualities, scales and modes, or a chord progression a band loops. Each tracks your accuracy.",
  },
  {
    ...practiceRoute("chromatic-tuner"),
    title: "Chromatic Tuner and Drone",
    description:
      "Tune guitar, bass, ukulele, strings or winds in cents with a steady needle, or play long tones against a drone tuned pure. Concert pitch from 415 to 466 Hz.",
  },
  {
    ...practiceRoute("groove-pads"),
    title: "Online Drum Machine for Practice",
    description:
      "A free 16-step drum machine to practice along with. Start from a preset groove, make it up to four bars long, edit the steps, add swing and accents.",
  },
  {
    ...practiceRoute("fretboard-shapes"),
    title: "Guitar Fretboard Notes and Shapes",
    description:
      "Name the note, interval or chord marked on a guitar, bass, ukulele or banjo neck, or find a named note string by string. Misses come back.",
  },
  {
    ...practiceRoute("note-reader"),
    title: "Note, Interval, Scale and Chord Reading",
    description:
      "Read the staff four ways: find a note on the keyboard, name an interval, name a written scale, or name a chord and its inversion. Any clef.",
  },
];

export const popularPages = (): PopularPage[] =>
  POPULAR.filter(({ file }) => isTemplateAvailable(file));
