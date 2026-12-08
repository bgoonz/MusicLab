/** Benchmarked cost of one tool on Claude Opus 5.5 at medium effort (model-guide.ts). */
export const OPUS_BUILD_MICRO = 170_000;

/** About how many Opus tool builds (medium effort; high effort uses more) an amount of credit (in millionths of a dollar of model cost) pays for. */
export const estimatedBuilds = (micro: number) =>
  Math.floor(micro / OPUS_BUILD_MICRO);

/** A price in cents, as shown on screen: "$5.00". */
export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** A whole number with the reader's thousands separator. */
export const count = (n: number) => n.toLocaleString();
