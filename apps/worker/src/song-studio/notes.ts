/**
 * Song Studio notes (services/transcription/app.py): MuScriptor writing a band's parts on a GPU at Modal. The
 * Worker never sees the song: it hands out a short-lived ticket, the app posts the recording straight to the
 * service, which checks the ticket, deletes the recording when it is written, and reports to `POST /notes/settle` how
 * it ended. The finished notes stay there about 10 minutes, for an app that lost them on the way: `notesAgainToken`.
 *
 * Who pays (Bryan, 20 December 2026): nobody. Free for everyone, signed in or not, up to a monthly number of songs
 * (the budget: about a cent a song on a T4), with brakes so one browser, network or day can't use it up. When it
 * says no, Song Studio writes the song the usual way. The tickets are the separation service's kind (stems.ts),
 * signed with a key of their own made from its secret (`notesKey`), so neither service takes the other's.
 */

import {
  TICKET_SECONDS,
  reportSignatureOk,
  stemsHash,
  stemsToken,
} from "./stems";

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_MS = 30 * DAY_MS;

export interface NotesLimits {
  /** Songs for everyone together in 30 days: the budget. 0 turns the service off. */
  monthly: number;
  /** Songs for everyone together in 24 hours, so one day can't spend the month. */
  daily: number;
  /** Songs one account, or one signed-out browser, may start in 24 hours. Failed ones don't count, up to as many again. */
  perDay: number;
  /** Songs one network may start signed out in 24 hours (a browser cleared starts no new count). */
  networkDaily: number;
  /**
   * How much of a song a piano playing alone takes of `monthly` and `daily`: one model writes it, not three. For a
   * person's and a network's day it is a song like any other. Always from the settings, also with pianos switched off:
   * those written in the last month still count, and as whole songs they could use up everyone's month.
   */
  piano?: number;
  /** Whether the service takes a piano playing alone (NOTES_PIANO). */
  takesPiano?: boolean;
}

/** What a song is: any, or a piano playing alone, which the service writes on a ticket of its own. */
export type NotesSong = "song" | "piano";
/** How a piano's row is told from a song's: its ticket's id. A Worker from before pianos counts it as a whole song. */
const PIANO_ID = "piano-";
/** A new ticket's id for this song, from a random one. */
export const notesId = (song: NotesSong, id: string) =>
  song === "piano" ? `${PIANO_ID}${id}` : id;
/** The songs together, a piano as its share of one (`share`, a bound value). */
const together = (share: string) =>
  `COALESCE(SUM(CASE WHEN id LIKE '${PIANO_ID}%' THEN ${share} ELSE 1.0 END), 0)`;
/** Shares of a song add up a hair over or under. */
const HAIR = 1e-6;
const takes = (song: NotesSong, limits: NotesLimits) =>
  song === "piano" ? (limits.piano ?? 1) : 1;

/** Why a song can't be written by the service now. */
export type NotesRefusal =
  | "notes_monthly"
  | "notes_daily_all"
  | "notes_daily"
  | "notes_network";

type D1 = {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      run(): Promise<{ meta: { changes: number } }>;
      first<T>(): Promise<T | null>;
    };
  };
};

/** Who asks: an account, or a signed-out browser on a network (keyed hashes). */
export type NotesWho = { uid: string } | { device: string; network: string };

/**
 * One person's songs against their limit `max`: those the service says gave no notes are left out (31 December 2026),
 * until there are `max` of them, so that one browser can't spend everyone's day on songs that fail.
 */
const counted = (max: string) =>
  `MAX(COUNT(CASE WHEN outcome = 'failed' THEN NULL ELSE 1 END), COUNT(*) - ${max})`;

/** How long after its ticket a song's notes may be asked for again: the longest job, a wait before it, 10 minutes kept. */
export const NOTES_AGAIN_MS = 30 * 60 * 1000;
/** A ticket for that outlasts the longest job (JOB_SECONDS in services/transcription/app.py). */
const AGAIN_SECONDS = 15 * 60;

/**
 * The notes_uses table (migration 0024): one row per ticket. Every ticket counts against everyone's month and day,
 * failed ones too, so a song that fails over and over (or reports that stop arriving) still can't pass the budget:
 * what the GPU did costs the same.
 */
export class NotesUses {
  constructor(private readonly db: D1) {}

  /** Whether the next song would be given a ticket now; null when it would. */
  async refusal(
    who: NotesWho,
    now: number,
    limits: NotesLimits,
    song: NotesSong = "song",
  ): Promise<NotesRefusal | null> {
    const full = async (since: number, most: number) =>
      ((
        await this.db
          .prepare(
            `SELECT ${together("?1")} AS n FROM notes_uses WHERE created_at > ?2`,
          )
          .bind(limits.piano ?? 1, since)
          .first<{ n: number }>()
      )?.n ?? 0) +
        takes(song, limits) >
      most + HAIR;
    if (await full(now - MONTH_MS, limits.monthly)) return "notes_monthly";
    if (await full(now - DAY_MS, limits.daily)) return "notes_daily_all";
    const spent = async (where: string, value: string, max: number) =>
      ((
        await this.db
          .prepare(
            `SELECT ${counted("?1")} AS n FROM notes_uses WHERE ${where} AND created_at > ?3`,
          )
          .bind(max, value, now - DAY_MS)
          .first<{ n: number }>()
      )?.n ?? 0) >= max;
    if ("uid" in who)
      return (await spent("uid = ?2", who.uid, limits.perDay))
        ? "notes_daily"
        : null;
    if (await spent("device = ?2", who.device, limits.perDay))
      return "notes_daily";
    if (
      await spent(
        "network = ?2 AND uid IS NULL",
        who.network,
        limits.networkDaily,
      )
    )
      return "notes_network";
    return null;
  }

  /** Whether this song was asked for by `who`, lately enough for its notes to be there still. */
  async asked(nonce: string, who: NotesWho, now: number): Promise<boolean> {
    const [column, value] =
      "uid" in who ? ["uid", who.uid] : ["device", who.device];
    return (
      (await this.db
        .prepare(
          `SELECT id FROM notes_uses WHERE id = ? AND ${column} = ? AND created_at > ?`,
        )
        .bind(nonce, value, now - NOTES_AGAIN_MS)
        .first<{ id: string }>()) !== null
    );
  }

  /** One song (`nonce` from notesId), if every limit allows it, in one statement so two requests can't both pass. Else why not. */
  async take(
    nonce: string,
    who: NotesWho,
    now: number,
    limits: NotesLimits,
    song: NotesSong = "song",
  ): Promise<"ok" | NotesRefusal> {
    const uid = "uid" in who ? who.uid : null;
    const device = "uid" in who ? null : who.device;
    const network = "uid" in who ? null : who.network;
    const took = await this.db
      .prepare(
        `INSERT INTO notes_uses (id, uid, device, network, created_at)
         SELECT ?1, ?2, ?3, ?4, ?5
         WHERE (SELECT ${together("?12")} FROM notes_uses WHERE created_at > ?6) + ?13 <= ?7
           AND (SELECT ${together("?12")} FROM notes_uses WHERE created_at > ?8) + ?13 <= ?9
           AND (?2 IS NULL OR (SELECT ${counted("?10")} FROM notes_uses WHERE uid = ?2 AND created_at > ?8) < ?10)
           AND (?3 IS NULL OR (SELECT ${counted("?10")} FROM notes_uses WHERE device = ?3 AND created_at > ?8) < ?10)
           AND (?4 IS NULL OR (SELECT ${counted("?11")} FROM notes_uses WHERE network = ?4 AND uid IS NULL AND created_at > ?8) < ?11)`,
      )
      .bind(
        nonce,
        uid,
        device,
        network,
        now,
        now - MONTH_MS,
        limits.monthly + HAIR,
        now - DAY_MS,
        limits.daily + HAIR,
        limits.perDay,
        limits.networkDaily,
        limits.piano ?? 1,
        takes(song, limits),
      )
      .run();
    if (took.meta.changes === 1) return "ok";
    return (await this.refusal(who, now, limits, song)) ?? "notes_daily_all"; // a race: try again
  }

  /** The service's word on one ticket: the first report is kept. False for an unknown ticket. */
  async report(nonce: string, ok: boolean): Promise<boolean> {
    await this.db
      .prepare(
        "UPDATE notes_uses SET outcome = ? WHERE id = ? AND outcome IS NULL",
      )
      .bind(ok ? "ok" : "failed", nonce)
      .run();
    const row = await this.db
      .prepare("SELECT id FROM notes_uses WHERE id = ?")
      .bind(nonce)
      .first<{ id: string }>();
    return row !== null;
  }
}

const text = new TextEncoder();

/**
 * The key notes tickets and reports are signed with: hex HMAC-SHA256 of "notes" under the separation service's
 * secret (`notes_key` in services/transcription/app.py).
 */
export async function notesKey(secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    text.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, text.encode("notes")),
  );
  return [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * A ticket for one song: `{ token, expires }`, as stemsToken makes them, under the notes key. A piano's says so, and the
 * service starts nothing else with it: it was counted as less than a song.
 */
export async function notesToken(
  secret: string,
  now: number,
  nonce: string,
  song: NotesSong = "song",
) {
  return song === "piano"
    ? stemsToken(await notesKey(secret), now, nonce, {
        seconds: TICKET_SECONDS,
        use: "piano",
      })
    : stemsToken(await notesKey(secret), now, nonce);
}

/** A ticket to the same song's finished notes. It says what it is for, so it can't start a song. */
export async function notesAgainToken(
  secret: string,
  now: number,
  nonce: string,
) {
  return stemsToken(await notesKey(secret), now, nonce, {
    seconds: AGAIN_SECONDS,
    use: "again",
  });
}

/** The service's report is signed with the notes key. */
export async function notesReportOk(
  secret: string,
  body: string,
  signature: string,
): Promise<boolean> {
  return reportSignatureOk(await notesKey(secret), body, signature);
}

/** A visitor's browser id or network as a keyed hash (stemsHash, with its own label so the two never match). */
export const notesHash = (
  secret: string,
  label: "device" | "network",
  value: string,
) => stemsHash(secret, label, `notes:${value}`);
