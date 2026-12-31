import { LESSON_LIMITS } from "@practice-lab/protocol";
import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import type { AppUser } from "../sign-in/auth";
import { deleteInBatches } from "../firestore/batch-writes";
import { FORMER_OWNER_ID, FORMER_OWNER_NAME } from "../community/community";
import { known, needConnection, sentOrQueued } from "../firestore/queued-write";

/**
 * Live lessons: a one-to-one video call between a teacher and a student, with a transcript that
 * can become a lesson. The call itself is peer to peer (WebRTC); Firestore only carries the
 * handshake and the transcript, under liveLessons/{roomId}:
 *
 * - the room document: who's in it, and the current offer and answer;
 * - signals/{id}: network candidates for the current connection;
 * - transcript/{id}: one document per finished phrase, written by the person who said it.
 *
 * Each open page writes a random session id for its side. A connection is identified by
 * "hostSession:guestSession", so when either person reloads, the other side sees a new key and
 * the two reconnect without anyone pressing anything.
 */

export type Role = "host" | "guest";

export interface SessionDescription {
  /** "hostSession:guestSession" for the connection this description belongs to. */
  key: string;
  sdp: string;
}

export interface LiveRoom {
  id: string;
  title: string;
  hostId: string;
  hostName: string;
  guestId: string | null;
  guestName: string | null;
  hostSession: string | null;
  guestSession: string | null;
  offer: SessionDescription | null;
  answer: SessionDescription | null;
  status: "open" | "ended";
  createdAt: number;
  endedAt: number | null;
  /** Who is recording the call right now (their name), so the other person always knows. */
  recordingBy?: string | null;
  /** Its 30 days are over: it counts as ended, as nothing sent to it is taken any more. */
  expired?: boolean;
}

export interface TranscriptSegment {
  id: string;
  speakerId: string;
  speakerName: string;
  text: string;
  /** When the phrase finished, in ms since 1970 (the speaker's clock). */
  at: number;
}

export const LIVE_LIMITS = { title: 120, segment: 2000, name: 80 } as const;

const ROOMS = "liveLessons";

export const newRoomId = () =>
  crypto.randomUUID().replace(/-/g, "").slice(0, 20);
export const newSessionId = () => crypto.randomUUID().slice(0, 8);

const roomDoc = (db: Firestore, roomId: string) => doc(db, ROOMS, roomId);

/**
 * Rooms and their transcripts are kept 30 days (decision 9), then Firestore's TTL policy on
 * `expiresAt` deletes them. Saving the transcript to Lessons keeps it for good.
 */
export const LIVE_KEEP_DAYS = 30;
export const liveExpiry = (from = Date.now()) =>
  from + LIVE_KEEP_DAYS * 24 * 60 * 60 * 1000;
/** Text the other person wrote, on one line and no longer than the app writes it; null when it isn't text. */
const textOf = (value: unknown, max: number) =>
  typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, max).trim() || null
    : null;
/** The name the other person sees, wherever this account is named in a lesson: as toRoom reads it back. */
export const displayName = (user: Pick<AppUser, "name">) =>
  textOf(user.name, LIVE_LIMITS.name) ?? "Musician";
const sessionOf = (value: unknown) =>
  typeof value === "string" ? value : null;
const descriptionOf = (value: unknown): SessionDescription | null => {
  const { key, sdp } = (value ?? {}) as Partial<SessionDescription>;
  return typeof key === "string" && typeof sdp === "string"
    ? { key, sdp }
    : null;
};

/**
 * A stored room. The other person writes part of it, and the page draws it: whatever isn't what the app writes
 * is left out, so it can't stop the page or the list of lessons from opening (firestore.rules refuses it too,
 * but not in rooms from before 30 December 2026).
 */
export function toRoom(id: string, data: Record<string, unknown>): LiveRoom {
  const expires = data.expiresAt as { toMillis?: () => number } | undefined;
  const expired = (expires?.toMillis?.() ?? Infinity) <= Date.now();
  return {
    id,
    title: textOf(data.title, LIVE_LIMITS.title) ?? "Live lesson",
    hostId: String(data.hostId),
    hostName: textOf(data.hostName, LIVE_LIMITS.name) ?? "Musician",
    guestId: typeof data.guestId === "string" ? data.guestId : null,
    guestName: textOf(data.guestName, LIVE_LIMITS.name),
    hostSession: sessionOf(data.hostSession),
    guestSession: sessionOf(data.guestSession),
    offer: descriptionOf(data.offer),
    answer: descriptionOf(data.answer),
    status: data.status === "open" && !expired ? "open" : "ended",
    createdAt: typeof data.createdAt === "number" ? data.createdAt : 0,
    endedAt: typeof data.endedAt === "number" ? data.endedAt : null,
    recordingBy: textOf(data.recordingBy, LIVE_LIMITS.name),
    // One that was ended says so, whatever its age.
    ...(expired && data.status === "open" ? { expired } : {}),
  };
}

const untitled = (name: string) =>
  `Lesson with ${name}`.slice(0, LIVE_LIMITS.title);

/** What a room is saved as in this person's Lessons: one left without a title is named after the other person. */
export function savedTitle(
  room: Pick<LiveRoom, "title" | "hostId" | "hostName" | "guestName">,
  userId: string,
): string {
  return room.hostId === userId &&
    room.guestName &&
    room.title === untitled(room.hostName)
    ? untitled(room.guestName)
    : room.title;
}

/** How long a new room may take to reach the server before it's given up. */
const CREATE_WAIT_MS = 15_000;

/** A room to send a link to, so it has to be there: without a connection it says so, and none is made later. */
export async function createRoom(
  db: Firestore,
  user: AppUser,
  title: string,
): Promise<LiveRoom> {
  const room: LiveRoom = {
    id: newRoomId(),
    title:
      title.trim().slice(0, LIVE_LIMITS.title) || untitled(displayName(user)),
    hostId: user.id,
    hostName: displayName(user),
    guestId: null,
    guestName: null,
    hostSession: null,
    guestSession: null,
    offer: null,
    answer: null,
    status: "open",
    createdAt: Date.now(),
    endedAt: null,
    recordingBy: null,
  };
  needConnection();
  const ref = roomDoc(db, room.id);
  const sent = await sentOrQueued(
    setDoc(ref, {
      ...room,
      expiresAt: Timestamp.fromMillis(liveExpiry(room.createdAt)),
    }),
    CREATE_WAIT_MS,
  );
  if (!sent) {
    void deleteDoc(ref).catch(() => {});
    throw Object.assign(new Error("No answer"), { code: "unavailable" });
  }
  return room;
}

export type JoinResult =
  | { room: LiveRoom; role: Role }
  | { error: "not-found" | "full" };

const permissionDenied = (error: unknown) =>
  (error as { code?: string })?.code === "permission-denied";

/**
 * Open a room from its link: the host gets their room back; the first other person becomes the guest. With
 * `take` false a free seat is only looked at, so an account that opened the link by mistake doesn't keep it.
 */
export async function joinRoom(
  db: Firestore,
  roomId: string,
  user: AppUser,
  take = true,
): Promise<JoinResult> {
  // The rules show a room to someone outside it only while it's open with a free seat, so a
  // refusal means it's full, has ended or has expired (or never existed).
  const snapshot = await getDoc(roomDoc(db, roomId)).catch((error: unknown) => {
    if (permissionDenied(error)) return null;
    throw error;
  });
  if (!snapshot) return { error: "full" };
  if (!snapshot.exists()) return { error: "not-found" };
  const room = toRoom(snapshot.id, snapshot.data());
  if (room.hostId === user.id) return { room, role: "host" };
  if (room.guestId === user.id) return { room, role: "guest" };
  if (room.guestId) return { error: "full" };
  if (!take) return { room, role: "guest" };
  // The rules only let this through while the guest seat is empty, so two people can't both take it.
  try {
    await updateDoc(roomDoc(db, roomId), {
      guestId: user.id,
      guestName: displayName(user),
      guestSession: null,
    });
  } catch (error) {
    if (permissionDenied(error)) return { error: "full" };
    throw error;
  }
  return {
    room: { ...room, guestId: user.id, guestName: displayName(user) },
    role: "guest",
  };
}

export function watchRoom(
  db: Firestore,
  roomId: string,
  onRoom: (room: LiveRoom | null) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    roomDoc(db, roomId),
    (snapshot) => {
      if (snapshot.exists()) onRoom(toRoom(snapshot.id, snapshot.data()));
      // Offline, a room this device doesn't hold isn't a room that is gone.
      else if (!snapshot.metadata.fromCache) onRoom(null);
    },
    onError,
  );
}

/** The room as the server has it now, bypassing the live listener (null if it's gone). */
export async function fetchRoom(
  db: Firestore,
  roomId: string,
): Promise<LiveRoom | null> {
  const snapshot = await getDocFromServer(roomDoc(db, roomId));
  return snapshot.exists() ? toRoom(snapshot.id, snapshot.data()) : null;
}

/** The parts of a room that move a call along; when two copies differ here, one of them is stale. */
export const handshakeState = (room: LiveRoom) =>
  [
    room.status,
    room.guestId,
    room.hostSession,
    room.guestSession,
    room.offer?.key,
    room.answer?.key,
  ].join("|");

/**
 * Restart Firestore's connection. A phone that put the page in the background can come back with a
 * live connection that looks open but delivers nothing, so the other person's changes never arrive;
 * restarting makes every listener catch up.
 */
export async function restartSync(db: Firestore) {
  await disableNetwork(db);
  await enableNetwork(db);
}

/** Claim this side of the call for this page; the other side reconnects to it. */
export async function claimSession(
  db: Firestore,
  roomId: string,
  role: Role,
  session: string,
) {
  await updateDoc(
    roomDoc(db, roomId),
    role === "host" ? { hostSession: session } : { guestSession: session },
  );
}

/** Give this side's seat back on leaving, so nobody is told this account is still here. */
export async function releaseSession(
  db: Firestore,
  roomId: string,
  role: Role,
) {
  await updateDoc(
    roomDoc(db, roomId),
    role === "host" ? { hostSession: null } : { guestSession: null },
  );
}

export async function setOffer(
  db: Firestore,
  roomId: string,
  offer: SessionDescription,
) {
  await updateDoc(roomDoc(db, roomId), { offer });
}

export async function setAnswer(
  db: Firestore,
  roomId: string,
  answer: SessionDescription,
) {
  await updateDoc(roomDoc(db, roomId), { answer });
}

export async function endRoom(db: Firestore, roomId: string) {
  await updateDoc(roomDoc(db, roomId), {
    status: "ended",
    endedAt: Date.now(),
    recordingBy: null,
  });
}

/** Tell the other person a recording started (their name) or stopped (null). */
export async function setRecordingBy(
  db: Firestore,
  roomId: string,
  name: string | null,
) {
  await updateDoc(roomDoc(db, roomId), {
    recordingBy: name ? name.slice(0, LIVE_LIMITS.name) : null,
  });
}

export async function addSignal(
  db: Firestore,
  roomId: string,
  signal: {
    key: string;
    from: Role;
    uid: string;
    candidate: RTCIceCandidateInit;
  },
) {
  // Handshake candidates are only needed while connecting; they expire after a day.
  await addDoc(collection(db, ROOMS, roomId, "signals"), {
    key: signal.key,
    from: signal.from,
    uid: signal.uid,
    candidate: JSON.stringify(signal.candidate),
    at: Date.now(),
    expiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000),
  });
}

/** Delete handshake candidates (the host's job), keeping the current connection's if given. */
export async function clearSignals(
  db: Firestore,
  roomId: string,
  keepKey?: string,
) {
  const snapshot = await getDocs(collection(db, ROOMS, roomId, "signals"));
  await Promise.all(
    snapshot.docs
      .filter((d) => d.data().key !== keepKey)
      .map((d) => deleteDoc(d.ref)),
  );
}

/** Network candidates the other side sent for one connection, as they arrive. */
export function watchSignals(
  db: Firestore,
  roomId: string,
  key: string,
  from: Role,
  onCandidate: (candidate: RTCIceCandidateInit) => void,
) {
  return onSnapshot(
    query(collection(db, ROOMS, roomId, "signals"), where("key", "==", key)),
    (snapshot) => {
      for (const change of snapshot.docChanges()) {
        if (change.type !== "added") continue;
        const data = change.doc.data();
        if (data.from !== from || typeof data.candidate !== "string") continue;
        try {
          onCandidate(JSON.parse(data.candidate) as RTCIceCandidateInit);
        } catch {
          // A malformed candidate is skipped; the others are enough to connect.
        }
      }
    },
  );
}

/** One finished phrase; `at` is in the host's clock, so both people's lines are in the order they were said. */
export async function addSegment(
  db: Firestore,
  roomId: string,
  user: AppUser,
  text: string,
  at = Date.now(),
) {
  const trimmed = text.trim().slice(0, LIVE_LIMITS.segment);
  if (!trimmed) return;
  await addDoc(collection(db, ROOMS, roomId, "transcript"), {
    speakerId: user.id,
    speakerName: displayName(user),
    text: trimmed,
    at,
    expiresAt: Timestamp.fromMillis(liveExpiry()),
  });
}

export function watchTranscript(
  db: Firestore,
  roomId: string,
  onSegments: (segments: TranscriptSegment[]) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    collection(db, ROOMS, roomId, "transcript"),
    (snapshot) =>
      onSegments(
        sortSegments(
          snapshot.docs.map((d) => ({
            ...(d.data() as Omit<TranscriptSegment, "id">),
            id: d.id,
          })),
        ),
      ),
    onError,
  );
}

/** Rooms the user hosted or joined, newest first. */
export async function listMyRooms(
  db: Firestore,
  userId: string,
): Promise<LiveRoom[]> {
  const [hosted, joined] = await Promise.all([
    getDocs(query(collection(db, ROOMS), where("hostId", "==", userId))),
    getDocs(query(collection(db, ROOMS), where("guestId", "==", userId))),
  ]);
  // Of the two lists one is often empty; none at all, from this device alone, isn't "no lessons yet".
  if (hosted.empty) known(joined);
  if (joined.empty) known(hosted);
  const rooms = new Map<string, LiveRoom>();
  for (const snapshot of [...hosted.docs, ...joined.docs])
    rooms.set(snapshot.id, toRoom(snapshot.id, snapshot.data()));
  return [...rooms.values()].sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Leave no live lesson behind when an account is deleted: the rooms this person hosted go, with their
 * transcripts. In someone else's room, only what this person said and their name go; the seat stays
 * taken, so nobody new can open the room.
 */
export async function deleteMyRooms(db: Firestore, userId: string) {
  for (const room of await listMyRooms(db, userId)) {
    const ref = roomDoc(db, room.id);
    const signals = collection(ref, "signals");
    const transcript = collection(ref, "transcript");
    const hosted = room.hostId === userId;
    // The other person may still have it open: it ends for them as with End, and their page keeps its transcript.
    if (hosted && room.status === "open")
      await endRoom(db, room.id).catch(() => {});
    const found = await Promise.all(
      hosted
        ? [getDocs(signals), getDocs(transcript)]
        : [
            getDocs(query(signals, where("uid", "==", userId))),
            getDocs(query(transcript, where("speakerId", "==", userId))),
          ],
    );
    await deleteInBatches(
      db,
      found.flatMap((snapshot) => snapshot.docs.map((d) => d.ref)),
      hosted ? ref : undefined,
    );
    if (!hosted)
      await updateDoc(ref, {
        guestId: FORMER_OWNER_ID,
        guestName: FORMER_OWNER_NAME,
        guestSession: null,
        answer: null,
        ...(room.recordingBy === room.guestName ? { recordingBy: null } : {}),
      });
  }
}

export function sortSegments(
  segments: TranscriptSegment[],
): TranscriptSegment[] {
  return [...segments].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}

/**
 * The transcript as plain "Speaker: what they said" lines, the format the Lessons page and its AI
 * cleanup read. Consecutive phrases from the same person are joined into one line. Cut to fit a
 * lesson, keeping the start, with a note when anything was left out.
 */
export function transcriptText(
  segments: TranscriptSegment[],
  limit: number = LESSON_LIMITS.transcript,
): string {
  const lines: { speaker: string; text: string }[] = [];
  // Two people with one name stay two: the second to speak is "Musician 2".
  const people = new Map<string, string[]>();
  const nameOf = ({ speakerId, speakerName }: TranscriptSegment) => {
    const ids = people.get(speakerName) ?? [];
    if (!ids.includes(speakerId)) ids.push(speakerId);
    people.set(speakerName, ids);
    const n = ids.indexOf(speakerId);
    return n ? `${speakerName} ${n + 1}` : speakerName;
  };
  for (const segment of sortSegments(segments)) {
    const text = segment.text.trim();
    if (!text) continue;
    const speaker = nameOf(segment);
    const last = lines.at(-1);
    if (last && last.speaker === speaker) last.text = `${last.text} ${text}`;
    else lines.push({ speaker, text });
  }
  const full = lines.map((line) => `${line.speaker}: ${line.text}`).join("\n");
  if (full.length <= limit) return full;
  const note = "\n(The rest of the lesson didn't fit.)";
  return `${full.slice(0, Math.max(0, limit - note.length))}${note}`;
}

/** The transcript as a WebVTT caption file, timed from the first phrase. */
export function transcriptVtt(segments: TranscriptSegment[]): string {
  const sorted = sortSegments(segments).filter((s) => s.text.trim());
  const start = sorted[0]?.at ?? 0;
  const stamp = (ms: number) => {
    const t = Math.max(0, ms);
    const h = Math.floor(t / 3_600_000);
    const m = Math.floor((t % 3_600_000) / 60_000);
    const s = Math.floor((t % 60_000) / 1000);
    const pad = (n: number, w = 2) => String(n).padStart(w, "0");
    return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(t % 1000, 3)}`;
  };
  const cues = sorted.map((segment, i) => {
    // A phrase is stamped when it ends; show it from the previous phrase's end (at most 10 s before).
    const end = segment.at - start;
    const begin = Math.max(i > 0 ? sorted[i - 1]!.at - start : 0, end - 10_000);
    return `${stamp(begin)} --> ${stamp(Math.max(end, begin + 500))}\n<v ${segment.speakerName}>${segment.text.trim()}`;
  });
  return `WEBVTT\n\n${cues.join("\n\n")}\n`;
}

/**
 * Ask for full-quality stereo music audio instead of the speech defaults: stereo Opus at a high
 * bitrate, error correction on, and no silence detection (which cuts quiet sustained notes).
 * Applied to the SDP each side sends, which is where Opus receivers state what they want.
 */
export function tuneOpus(sdp: string, kbps = 256): string {
  const eol = sdp.includes("\r\n") ? "\r\n" : "\n";
  const lines = sdp.split(eol);
  const payload = lines
    .map((line) => /^a=rtpmap:(\d+) opus\/48000/i.exec(line)?.[1])
    .find(Boolean);
  if (!payload) return sdp;
  const prefix = `a=fmtp:${payload} `;
  const wanted: Record<string, string> = {
    stereo: "1",
    "sprop-stereo": "1",
    maxaveragebitrate: String(kbps * 1000),
    maxplaybackrate: "48000",
    useinbandfec: "1",
    usedtx: "0",
  };
  const index = lines.findIndex((line) => line.startsWith(prefix));
  const params = new Map<string, string>();
  if (index >= 0) {
    for (const part of lines[index]!.slice(prefix.length).split(";")) {
      const [name, value = ""] = part.trim().split("=");
      if (name) params.set(name, value);
    }
  }
  for (const [name, value] of Object.entries(wanted)) params.set(name, value);
  const line = `${prefix}${[...params].map(([name, value]) => `${name}=${value}`).join(";")}`;
  if (index >= 0) lines[index] = line;
  else
    lines.splice(
      lines.findIndex((l) => l.startsWith(`a=rtpmap:${payload} `)) + 1,
      0,
      line,
    );
  return lines.join(eol);
}
