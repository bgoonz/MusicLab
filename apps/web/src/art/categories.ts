import type { Category } from "@practice-lab/protocol";
import type { Drawing } from "./Art";
import {
  chordChanges,
  earTrainer,
  fretboard,
  looper,
  metronome,
  noteReader,
  rhythm,
} from "./tools";

/** The drawing for a tool that has no picture of its own yet, by its category. */
const CATEGORY_ART: Readonly<Record<Category, Drawing>> = {
  Metronome: metronome,
  "Play-along": looper,
  Rhythm: rhythm,
  "Ear training": earTrainer,
  Technique: chordChanges,
  "Sight-reading": noteReader,
  Theory: fretboard,
};

/** Community entries can carry a category from an older version: those get the metronome. */
export const categoryArt = (category: string): Drawing =>
  CATEGORY_ART[category as Category] ?? metronome;
