/**
 * The one place a real model would be asked. It refuses unless it is told to go ahead AND given a spending limit of
 * at most $5 that the next question still fits under. Even then nothing goes out: no reader is connected until step 2,
 * when Bryan has said go. This file holds no address and reads no key.
 */
export const MOST_USD = 5;

export interface Permission {
  /** --yes-spend-money on the command line. */
  go: boolean;
  limitUsd: number;
  /** What the run has cost so far, as reported. */
  spentUsd: number;
}
export interface Question {
  model: string;
  /** The picture's file. */
  picture: string;
  /** The most this question can cost. */
  mostUsd: number;
}
export interface Answer {
  reading: unknown;
  seconds: number;
  usd: number;
}
export type Reader = (question: Question) => Promise<Answer>;

const money = (n: number) => Number.isFinite(n) && n >= 0;

export async function askModel(
  question: Question,
  permission: Permission,
  reader?: Reader,
): Promise<Answer> {
  const { go, limitUsd, spentUsd } = permission;
  if (go !== true) throw new Error("Not asked: this needs --yes-spend-money");
  if (!money(limitUsd) || limitUsd === 0 || limitUsd > MOST_USD)
    throw new Error(
      `Not asked: --limit must be above 0 and at most ${MOST_USD}`,
    );
  if (!money(spentUsd) || !money(question.mostUsd) || question.mostUsd === 0)
    throw new Error(
      "Not asked: the cost so far or of this question is unknown",
    );
  if (spentUsd + question.mostUsd > limitUsd)
    throw new Error(
      `Not asked: $${spentUsd.toFixed(2)} is spent, and this could go past $${limitUsd}`,
    );
  if (!reader)
    throw new Error(
      "Not asked: no reader is connected yet (step 2 of the plan)",
    );
  return reader(question);
}
