/**
 * Whether someone is in a live lesson right now, for the TURN relay (security audit: relay
 * issuance tied to an active lesson). The Worker has no Firestore credentials of its own, so it
 * reads the room through Firestore's REST API with the caller's own Firebase ID token: Firestore's
 * rules decide whether this person may see the room at all (only its host and guest can, once the
 * guest seat is taken), and the Worker then checks they hold a seat and the room is open.
 */

import { apiFetch } from "@practice-lab/protocol";

/** Room ids as the app makes them (a Firestore document id it chose). */
export const ROOM_ID = /^[\w-]{1,128}$/;

export interface LessonRoom {
  hostId: string | null;
  guestId: string | null;
  status: string | null;
  /** Milliseconds since 1970, or null. */
  expiresAt: number | null;
}

/** The room as the caller may see it; null if they may not, or it doesn't exist; "unreachable" if Firestore didn't answer. */
export type ReadLessonRoom = (
  roomId: string,
  idToken: string,
) => Promise<LessonRoom | null | "unreachable">;

type Field = {
  stringValue?: string;
  timestampValue?: string;
  nullValue?: null;
};

/** Reads liveLessons/{roomId} from Firestore with the caller's token. */
export function firestoreLessonRooms(
  projectId: string,
  send?: typeof fetch,
): ReadLessonRoom {
  return async (roomId, idToken) => {
    if (!ROOM_ID.test(roomId)) return null;
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/liveLessons/${roomId}`;
    const response = await apiFetch(
      "once",
      url,
      { headers: { Authorization: `Bearer ${idToken}` } },
      { fetch: send, timeoutMs: 8_000 },
    ).catch(() => null);
    if (!response) return "unreachable";
    // Not allowed (not in the room) or no such room.
    if (response.status === 403 || response.status === 404) return null;
    if (!response.ok) return "unreachable";
    const json = (await response.json().catch(() => null)) as {
      fields?: Record<string, Field>;
    } | null;
    if (!json?.fields) return "unreachable";
    const text = (name: string) => json.fields![name]?.stringValue ?? null;
    const time = json.fields.expiresAt?.timestampValue
      ? Date.parse(json.fields.expiresAt.timestampValue)
      : NaN;
    return {
      hostId: text("hostId"),
      guestId: text("guestId"),
      status: text("status"),
      expiresAt: Number.isFinite(time) ? time : null,
    };
  };
}

/** Whether `uid` holds a seat in a room that is open and hasn't expired. */
export function inActiveLesson(
  room: LessonRoom | null,
  uid: string,
  now: number,
) {
  return Boolean(
    room &&
    (room.hostId === uid || room.guestId === uid) &&
    room.status === "open" &&
    room.expiresAt !== null &&
    room.expiresAt > now,
  );
}
