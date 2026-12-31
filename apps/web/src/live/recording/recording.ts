import type { LiveRoom, Role } from "../../services/lessons/live";
import { toDateKey } from "../../services/practice/calendar/calendar";
import type { DirectoryHandle } from "./useRecorder";
import { safeFileName } from "../../services/lessons/recordings";
import { sideNames } from "../side-names";

/** A recording's name, without the ending: the musician's own day, as the transcript's files have it. */
export const recordingName = (title: string, at = Date.now()) =>
  safeFileName(`${toDateKey(new Date(at))} ${title}`);

/** A new folder for a recording in `parent`. Never one that is there already: its video would be replaced. */
export async function recordingFolder(
  parent: DirectoryHandle,
  title: string,
  at = Date.now(),
): Promise<DirectoryHandle> {
  const time = new Date(at).toTimeString().slice(0, 5).replace(":", "-");
  // The title is cut before the time goes on, so a long one doesn't push it off the end.
  const name = `${safeFileName(recordingName(title, at), 74)} ${time}`;
  for (let n = 1; ; n++) {
    const free = n === 1 ? name : `${name} (${n})`;
    try {
      await parent.getDirectoryHandle(free);
    } catch (error) {
      const why = (error as Error).name;
      if (why === "NotFoundError")
        return parent.getDirectoryHandle(free, { create: true });
      // A file has that name.
      if (why !== "TypeMismatchError") throw error;
    }
  }
}

/** The most of a recording held in memory while it can't be written: about 15 minutes. */
const HOLD_BYTES = 300 * 1024 * 1024;

/**
 * Writes a recording's pieces one at a time, in order. A piece that couldn't be written (the disk was full or busy for
 * a moment) is held and written before the next one, or by `finish`, so that the video has no hole in it.
 */
export function pieceWriter(
  write: (index: number, blob: Blob) => Promise<void>,
  heard: {
    /** What is written now, in bytes. */
    saved(bytes: number): void;
    /** A piece couldn't be written; null once all of them are. */
    trouble(error: Error | null): void;
  },
  most = HOLD_BYTES,
) {
  const held = new Map<number, Blob>();
  let lost = 0;
  let bytes = 0;
  let work = Promise.resolve();
  const next = async () => {
    const before = held.size;
    for (const [index, blob] of held) {
      try {
        await write(index, blob);
      } catch (error) {
        heard.trouble(error as Error);
        return;
      }
      held.delete(index);
      bytes += blob.size;
      heard.saved(bytes);
    }
    if (before > 0) heard.trouble(null);
  };
  return {
    add(index: number, blob: Blob) {
      let holding = 0;
      for (const each of held.values()) holding += each.size;
      // Far too much to hold: this one is lost, and the end of the recording says so.
      if (holding + blob.size <= most) held.set(index, blob);
      else lost++;
      work = work.then(next);
    },
    /** Once more for what is held; gives the pieces that still aren't written, and how many are gone. */
    async finish(): Promise<{
      held: ReadonlyMap<number, Blob>;
      lost: number;
    }> {
      work = work.then(next);
      await work;
      return { held, lost };
    },
  };
}

/** Minutes and seconds; never below zero (the clock on screen ticks once a second, so it can be behind). */
export function formatElapsed(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

type NoticeRoom = Pick<LiveRoom, "recordingBy" | "hostName" | "guestName">;

/**
 * The room has one line for who is recording, and both people can be. Whether the line was left behind by this
 * person, whose page has just opened and so isn't recording (they reloaded while it was). With two people of
 * the same name it can't be told, so it stays: better one notice too many than a recording nobody was told of.
 */
export function noticeIsMine(room: NoticeRoom, role: Role, name: string) {
  const other = role === "host" ? room.guestName : room.hostName;
  return room.recordingBy === name && other !== name;
}

/**
 * Who the page says is recording, when it isn't this person: the other one, by the room's name for them. The line
 * itself holds whatever name its writer sent, this person's own included. `told`: the name this page wrote in the
 * line itself (its own recording, starting or going on), which says nothing about the other one.
 */
export function whoRecords(
  room: NoticeRoom,
  role: Role,
  told: string | null = null,
): string | null {
  if (!room.recordingBy || room.recordingBy === told) return null;
  return (
    sideNames(room)[role === "host" ? "guest" : "host"] ?? room.recordingBy
  );
}
