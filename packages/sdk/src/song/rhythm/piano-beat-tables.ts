/**
 * What piano-beat.ts knows of written music and of pianists, in natural logs. Learned on 31 December 2026 from 18 of the
 * repository's own scores, each played by three invented players (steady, free, a beginner), and 12 real recordings with
 * their notes on record; another 18 scores were kept aside to mark it (docs/features/tools/song-studio.md).
 */
export interface BeatTables {
  /** A step landing on a place this strong, and passing over one; [simple, compound][level]. */
  land: number[][];
  skip: number[][];
  mixed: number;
  thirds: number;
  /** The first note's place; how a moment looks and what the tracker heard at each: [level][…]. */
  first: number[];
  look: number[][];
  heard: number[][];
  /** Each of SHAPES. */
  meter: number[];
  usual: number;
  spread: number;
  sway: number;
  jitter: number;
  loose: number;
  over: number;
  broken: number;
}
export const TABLES: BeatTables = {
  land: [
    [0.53, -0.1, 0.94, -0.28, -1.17, -1.5],
    [1.03, 0.91, 0, 1.01, -2.8, 0],
  ],
  skip: [
    [-3.02, -2.65, -1.54, -1.54, -0.54, 0.3],
    [-1.09, -1.04, 0.03, -1.65, -0.85, 0],
  ],
  mixed: -2.21,
  thirds: 3.02,
  first: [-0.12, -4.42, -5.11, -5.81, -4.55, -6.21],
  look: [
    [-0.71, 0.01, -0.09, 0.46, 0.47, 0.62, 0.61, 0.76, 0.97],
    [-0.52, 0.18, 0.68, 0.29, 0.21, 0.71, 0, 0.27, 0.69],
    [-0.25, 0.19, -0.43, -0.05, 0.69, 0.24, 0.41, 0.56, -0.18],
    [-0.02, 0.02, 0.55, 0.05, -0.28, -0.21, -0.16, -0.44, -0.56],
    [0.5, -0.31, -2.94, -0.33, -1.83, -2.78, -1.57, -2.67, -1.1],
    [0.5, -0.28, -3, -2.7, -2.89, -2.18, -0.69, -2.5, -3],
  ],
  heard: [
    [-2.406, -0.41, 2.688],
    [-1.101, 2.099, 0.538],
    [-1.306, 2.15, 0.794],
    [0.614, -1.587, -1.894],
    [0.973, -4.045, -4.685],
    [0.998, -4.48, -5.734],
  ],
  meter: [0, 0, -8, 0, -3],
  usual: 88,
  spread: 0.45,
  sway: 0.035,
  jitter: 0.011,
  loose: 0.08,
  over: -3.5,
  broken: -14,
};
