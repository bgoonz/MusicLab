import type { D1Database } from "../ai/store";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The moderation_uses table (migration 0025): the publish-time checks each account asked for today. */
export class ModerationUses {
  constructor(private readonly db: D1Database) {}

  /**
   * Take one of the account's checks for the last 24 hours, or say no. Counted in the statement that
   * writes the row, so requests at the same moment can't both take the last one.
   */
  async take(use: {
    id: string;
    uid: string;
    now: number;
    perDay: number;
  }): Promise<boolean> {
    const since = use.now - DAY_MS;
    const [, taken] = await this.db.batch([
      this.db
        .prepare("DELETE FROM moderation_uses WHERE created_at <= ?")
        .bind(since),
      this.db
        .prepare(
          `INSERT INTO moderation_uses (id, uid, created_at)
           SELECT ?, ?, ?
           WHERE (SELECT COUNT(*) FROM moderation_uses WHERE uid = ? AND created_at > ?) < ?`,
        )
        .bind(use.id, use.uid, use.now, use.uid, since, use.perDay),
    ]);
    return (taken?.meta.changes ?? 0) > 0;
  }
}
