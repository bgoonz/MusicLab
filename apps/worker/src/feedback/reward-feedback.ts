import type { CreditLedger } from "../credits/ledger";
import type { D1Database } from "../ai/store";

/**
 * Feedback that can earn credits (migration 0013): the promotion banner's feedback form
 * (/feedback?reward) and the paid-limit report. Signed-in accounts send it; staff read it on the admin page
 * and award credits from the ones they use. Awarded credit is a ledger `grant`, so it is spent on
 * paid AI, which runs on OPENROUTER_PAID_KEY.
 */

export type RewardTopic = "promotion" | "paid-limit";
export type RewardStatus = "new" | "awarded" | "declined";

export interface RewardFeedback {
  id: string;
  /** Empty once the sender deleted their account (`forgetSender`). */
  uid: string;
  topic: RewardTopic;
  message: string;
  page: string | null;
  createdAt: number;
  status: RewardStatus;
  awardedMicro: number | null;
  decidedAt: number | null;
}

export const REWARD_LIMITS = {
  message: 5000,
  /** Messages one account can send in a day. */
  perAccountPerDay: 5,
  /** The most credits one award can give (a typo guard: 500 is the usual $5). */
  maxAwardCredits: 2500,
} as const;

export const REWARD_TOPICS: readonly RewardTopic[] = [
  "promotion",
  "paid-limit",
];

const COLUMNS =
  "id, uid, topic, message, page, created_at AS createdAt, status, awarded_micro AS awardedMicro, decided_at AS decidedAt";

export type AwardResult =
  | { ok: true; feedback: RewardFeedback; creditedMicro: number }
  | { ok: false; reason: "not_found" | "already_awarded" | "sender_gone" };

const DAY_MS = 86_400_000;
const EMAIL = /[^\s@<>()[\]"',;:]+@[^\s@<>()[\]"',;:]+\.[\p{L}\p{N}-]+/gu;

/** The words of a message without what says who wrote it: any email address, the account's ID and its name. */
export function withoutSender(
  message: string,
  { uid, name }: { uid: string; name?: string },
): string {
  const cut = message
    .replace(EMAIL, "[email removed]")
    .replaceAll(uid, "[ID removed]");
  const who = name
    ?.trim()
    .split(/\s+/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!who?.[0]) return cut;
  // A one-word name only as written: "will" is a word, "Will" may be the sender.
  return cut.replace(
    new RegExp(
      `(?<![\\p{L}\\p{N}])${who.join("\\s+")}(?![\\p{L}\\p{N}])`,
      who.length > 1 ? "giu" : "gu",
    ),
    "[name removed]",
  );
}

export class RewardFeedbackStore {
  constructor(
    private readonly db: D1Database,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  /**
   * Keep a message. One statement checks the account's daily limit and writes the row, so messages
   * sent at the same moment can't all pass a count taken before any was written. Null: over the limit.
   */
  async submit(entry: {
    uid: string;
    topic: RewardTopic;
    message: string;
    page: string | null;
    now: number;
  }): Promise<RewardFeedback | null> {
    const id = this.newId();
    const made = await this.db
      .prepare(
        `INSERT INTO reward_feedback (id, uid, topic, message, page, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6
         WHERE (SELECT COUNT(*) FROM reward_feedback WHERE uid = ?2 AND created_at > ?7) < ?8`,
      )
      .bind(
        id,
        entry.uid,
        entry.topic,
        entry.message,
        entry.page,
        entry.now,
        entry.now - 86_400_000,
        REWARD_LIMITS.perAccountPerDay,
      )
      .run();
    return made.meta.changes === 1 ? this.get(id) : null;
  }

  async get(id: string): Promise<RewardFeedback | null> {
    return this.db
      .prepare(`SELECT ${COLUMNS} FROM reward_feedback WHERE id = ?`)
      .bind(id)
      .first<RewardFeedback>();
  }

  /** One account's own messages, newest first. */
  async mine(uid: string, limit = 20): Promise<RewardFeedback[]> {
    const { results } = await this.db
      .prepare(
        `SELECT ${COLUMNS} FROM reward_feedback WHERE uid = ? ORDER BY created_at DESC, rowid DESC LIMIT ?`,
      )
      .bind(uid, limit)
      .all<RewardFeedback>();
    return results ?? [];
  }

  /**
   * The account is being deleted: its messages keep their words and lose what leads to the person. The ID goes, and so
   * does the row's own id, which the credit history has beside the account's (`feedback:<id>`); the page, which can be
   * one of their own; the time of day and of the decision, which the credit history has too. Safe to run again.
   */
  async forgetSender(sender: { uid: string; name?: string }): Promise<void> {
    if (!sender.uid) return;
    const { results } = await this.db
      .prepare("SELECT id, message FROM reward_feedback WHERE uid = ?")
      .bind(sender.uid)
      .all<{ id: string; message: string }>();
    for (const row of results ?? [])
      await this.db
        .prepare(
          `UPDATE reward_feedback SET id = ?2, uid = '', message = ?3, page = NULL,
             created_at = created_at - created_at % ${DAY_MS}, decided_at = NULL WHERE id = ?1`,
        )
        .bind(row.id, this.newId(), withoutSender(row.message, sender))
        .run();
  }

  /** Everyone's messages for the admin page, newest first; `status` narrows it. */
  async list(
    options: { status?: RewardStatus; limit?: number } = {},
  ): Promise<RewardFeedback[]> {
    const limit = Math.min(Math.max(1, options.limit ?? 200), 500);
    const statement = options.status
      ? this.db
          .prepare(
            `SELECT ${COLUMNS} FROM reward_feedback WHERE status = ? ORDER BY created_at DESC, rowid DESC LIMIT ?`,
          )
          .bind(options.status, limit)
      : this.db
          .prepare(
            `SELECT ${COLUMNS} FROM reward_feedback ORDER BY created_at DESC, rowid DESC LIMIT ?`,
          )
          .bind(limit);
    const { results } = await statement.all<RewardFeedback>();
    return results ?? [];
  }

  /**
   * Add credit to the sender's account for this message. The ledger entry's ref is `feedback:<id>`,
   * so the same message can't be paid twice, even if two staff press Award at once.
   */
  async award(award: {
    id: string;
    amountMicro: number;
    by: string;
    now: number;
    ledger: CreditLedger;
  }): Promise<AwardResult> {
    const feedback = await this.get(award.id);
    if (!feedback) return { ok: false, reason: "not_found" };
    if (feedback.status === "awarded")
      return { ok: false, reason: "already_awarded" };
    if (!feedback.uid) return { ok: false, reason: "sender_gone" };
    const credited = await award.ledger.credit({
      uid: feedback.uid,
      kind: "grant",
      amountMicro: award.amountMicro,
      ref: `feedback:${feedback.id}`,
      note:
        feedback.topic === "paid-limit"
          ? "Thanks for reporting the AI limit"
          : "Thanks for your feedback",
      now: award.now,
    });
    if (!credited.ok) {
      // Already paid (a second press, or a mark that didn't land): make the row say so, with what was given.
      const given = await this.db
        .prepare(
          "SELECT amount_micro AS amountMicro FROM credit_entries WHERE uid = ?1 AND kind = 'grant' AND ref = ?2",
        )
        .bind(feedback.uid, `feedback:${feedback.id}`)
        .first<{ amountMicro: number }>();
      await this.mark(
        feedback.id,
        "awarded",
        award.by,
        award.now,
        given?.amountMicro ?? null,
      );
      return { ok: false, reason: "already_awarded" };
    }
    await this.mark(
      feedback.id,
      "awarded",
      award.by,
      award.now,
      award.amountMicro,
    );
    return {
      ok: true,
      feedback: (await this.get(feedback.id))!,
      creditedMicro: award.amountMicro,
    };
  }

  /** Mark a message as read and not used (no credit), or back to new. Awarded messages stay awarded. */
  async decide(
    id: string,
    status: "declined" | "new",
    by: string,
    now: number,
  ): Promise<RewardFeedback | null> {
    await this.db
      .prepare(
        "UPDATE reward_feedback SET status = ?2, decided_at = ?3, decided_by = ?4 WHERE id = ?1 AND status <> 'awarded'",
      )
      .bind(
        id,
        status,
        status === "new" ? null : now,
        status === "new" ? null : by,
      )
      .run();
    return this.get(id);
  }

  private async mark(
    id: string,
    status: RewardStatus,
    by: string,
    now: number,
    amountMicro: number | null,
  ) {
    await this.db
      .prepare(
        "UPDATE reward_feedback SET status = ?2, decided_at = ?3, decided_by = ?4, awarded_micro = COALESCE(?5, awarded_micro) WHERE id = ?1",
      )
      .bind(id, status, now, by, amountMicro)
      .run();
  }
}
