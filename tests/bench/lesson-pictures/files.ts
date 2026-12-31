/** Reads the test set and saved answers from disk. */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PAGES, type RightAnswer } from "./pages";

export const PICTURES = join(import.meta.dirname, "pictures");
export const STAND_INS = join(import.meta.dirname, "stand-ins");

const json = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

export const names = PAGES.map((page) => page.name);
export const pictureOf = (name: string) => join(PICTURES, `${name}.jpg`);
export const rightAnswer = (name: string) =>
  json(join(PICTURES, `${name}.json`)) as RightAnswer;

/** An answer as the trial saves it: what the reader sent back, untouched, and what it took. */
export interface SavedAnswer {
  model: string;
  seconds: number;
  usd: number;
  reading: unknown;
}
export function savedAnswer(folder: string, name: string): SavedAnswer | null {
  const file = join(folder, `${name}.json`);
  return existsSync(file) ? (json(file) as SavedAnswer) : null;
}
