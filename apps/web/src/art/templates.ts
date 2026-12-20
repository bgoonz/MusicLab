import type { Drawing } from "./Art";
import * as tools from "./tools";

/** The drawing on each template's card, by template file. A test checks that every template has one. */
export const TEMPLATE_ART: Readonly<Record<string, Drawing>> = {
  "chord-change-minute": tools.chordChanges,
  "chord-play-along": tools.chords,
  "chromatic-tuner": tools.tuner,
  "fretboard-shapes": tools.fretboard,
  "gap-click-ramp": tools.timing,
  "groove-pads": tools.pads,
  "interval-ear": tools.earTrainer,
  "key-signature-reader": tools.keySignature,
  "keyboard-shapes": tools.keyboard,
  looper: tools.looper,
  "note-reader": tools.noteReader,
  "polyrhythm-trainer": tools.polyrhythm,
  "practice-randomizer": tools.randomizer,
  "rhythm-reading": tools.rhythm,
  "score-player": tools.score,
  "sight-reading-listen": tools.playAsWritten,
  "sing-back": tools.singBack,
  "song-studio": tools.songStudio,
  "staff-paper": tools.staffPaper,
  "staff-writer": tools.staffWriter,
  "standard-metronome": tools.metronome,
  "tab-riff-trainer": tools.tab,
  "theory-calculator": tools.calculator,
  "trade-fours": tools.tradeFours,
  "video-loop-practice": tools.passage,
  "vocal-warm-ups": tools.warmUps,
};
