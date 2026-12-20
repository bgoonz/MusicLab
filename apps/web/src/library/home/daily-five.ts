import type { IconName } from "../../app/icons";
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
  icon: IconName;
}[] = [
  {
    file: "standard-metronome",
    blurb: msg("Any tempo and time signature, with accents."),
    icon: "metronome",
  },
  {
    file: "chromatic-tuner",
    blurb: msg("Tune any instrument, or play long tones on a drone."),
    icon: "ear",
  },
  {
    file: "chord-play-along",
    blurb: msg("Choose the chords; a band plays them with you."),
    icon: "music",
  },
  {
    file: "interval-ear",
    blurb: msg("Name intervals, chords, scales and progressions."),
    icon: "audio",
  },
  {
    file: "looper",
    blurb: msg("Record a loop and play over it."),
    icon: "audio",
  },
];
