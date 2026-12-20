import type { Drawing } from "../../art/Art";
import { chords, looper, metronome, passage, tuner } from "../../art/tools";
import { msg } from "../../i18n";

/**
 * The daily five (professional tool plan, decision 3; intuitive app plan U4): the tools a musician opens
 * most days, as the home page's large cards and first in a routine's step list. Standard Metronome is
 * first: it is the bright card on a first visit.
 */
export const DAILY_FIVE: readonly {
  file: string;
  /** One line under the name. */
  blurb: string;
  art: Drawing;
}[] = [
  {
    file: "standard-metronome",
    blurb: msg("Any tempo and time signature, with accents."),
    art: metronome,
  },
  {
    file: "chromatic-tuner",
    blurb: msg("Tune any instrument, or play long tones on a drone."),
    art: tuner,
  },
  {
    file: "chord-play-along",
    blurb: msg("Type the chords; a band plays them with you."),
    art: chords,
  },
  {
    file: "video-loop-practice",
    blurb: msg("Loop a hard bar of a video or recording."),
    art: passage,
  },
  {
    file: "looper",
    blurb: msg("Record a loop and play over it."),
    art: looper,
  },
];
