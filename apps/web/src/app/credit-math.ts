/** Benchmarked cost of one tool on Claude Opus 5.5 at medium effort (model-guide.ts). */
export const OPUS_BUILD_MICRO = 170_000;

/** The drawn picture a new tool gets is part of its build (apps/worker/src/picture.ts). */
export const PICTURE_MICRO = 50_000;

/** About how many Opus tool builds, each with its picture (medium effort; high effort uses more) an amount of credit (in millionths of a dollar of model cost) pays for. */
export const estimatedBuilds = (micro: number) =>
  Math.floor(micro / (OPUS_BUILD_MICRO + PICTURE_MICRO));

import { intlLocale } from "../i18n";
export { money } from "../i18n";

/** A whole number with the reader's thousands separator. */
export const count = (n: number) => n.toLocaleString(intlLocale());
