import type { SettingValues } from "@practice-lab/protocol";
import { collection, doc, getDoc, getDocs, query, setDoc, where, type Firestore } from "firebase/firestore";
import type { AppUser } from "./auth";
import { publishedId, type CommunityRepository } from "./community";
import { newDrill, newRoutine, type Drill, type RoutineRecord, type SessionRecord } from "./routines";
import { asNewTool, type ToolRepository } from "./tools";

/**
 * Teacher sharing (phase 14): a routine shared by link, with each drill's exact settings, minutes
 * and goal. A student adds a copy to their own routines; when they finish practicing it they can
 * choose to send the recap back.
 *
 * sharedRoutines/{id}: the shared routine (anyone with the link can read it).
 * sharedRoutines/{id}/recaps/{uid}_{sessionId}: recaps students chose to send (the teacher and
 * that student can read them).
 *
 * Drills on templates are shared as they are. A drill on one of the teacher's own tools is shared
 * through the community: the tool must be published, and the student gets a copy of the published
 * version.
 */

export type SharedDrillSource = { kind: "template"; file: string } | { kind: "community"; publishedId: string };

export interface SharedDrill {
  source: SharedDrillSource;
  title: string;
  minutes: number;
  settings: SettingValues | null;
  goal: string;
  review?: boolean;
}

export interface SharedRoutine {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  /** A message for the student, e.g. "Twice before Thursday; start slow". */
  note: string;
  drills: SharedDrill[];
  routineId: string;
  createdAt: number;
  updatedAt: number;
}

export interface SharedRecap {
  id: string;
  uid: string;
  name: string;
  routineTitle: string;
  endedAt: number;
  seconds: number;
  drills: { title: string; seconds: number; skipped: boolean; summary: string }[];
  pickUp: string;
  /** A Worker-signed completion code: a signed time report of time with the routine open (decision 8), when it's set up. */
  proof?: string;
}

export const SHARE_LIMITS = { note: 1000, name: 40 } as const;

export class UnpublishedToolsError extends Error {
  constructor(readonly titles: string[]) {
    super(`Publish ${titles.map((t) => `"${t}"`).join(", ")} to the community first: shared routines can only include templates and published tools.`);
  }
}

const shares = (db: Firestore) => collection(db, "sharedRoutines");
const newShareId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);

/** Turn a routine's drills into shareable ones, or list the personal tools that need publishing. */
export async function toSharedDrills(drills: Drill[], ownerId: string, community: CommunityRepository): Promise<SharedDrill[]> {
  const unpublished: string[] = [];
  const shared: SharedDrill[] = [];
  for (const drill of drills) {
    const base = { title: drill.title, minutes: drill.minutes, settings: drill.settings, goal: drill.goal, ...(drill.review === undefined ? {} : { review: drill.review }) };
    if (drill.source.kind === "template") {
      shared.push({ ...base, source: { kind: "template", file: drill.source.file } });
      continue;
    }
    const id = publishedId(ownerId, drill.source.id);
    const entry = await community.get(id).catch(() => null);
    if (entry) shared.push({ ...base, source: { kind: "community", publishedId: id } });
    else unpublished.push(drill.title);
  }
  if (unpublished.length) throw new UnpublishedToolsError(unpublished);
  return shared;
}

/** Share a routine (or update the existing share of it, keeping its link). */
export async function shareRoutine(db: Firestore, community: CommunityRepository, user: AppUser, routine: RoutineRecord, note: string, existingId?: string): Promise<SharedRoutine> {
  const drills = await toSharedDrills(routine.drills, user.id, community);
  const now = Date.now();
  const previous = existingId ? await getShared(db, existingId) : null;
  const shared: SharedRoutine = {
    id: previous?.id ?? newShareId(),
    ownerId: user.id,
    ownerName: (user.name || "Your teacher").slice(0, SHARE_LIMITS.name),
    title: routine.title,
    note: note.trim().slice(0, SHARE_LIMITS.note),
    drills,
    routineId: routine.id,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  };
  await setDoc(doc(shares(db), shared.id), shared);
  return shared;
}

export async function getShared(db: Firestore, id: string): Promise<SharedRoutine | null> {
  const snapshot = await getDoc(doc(shares(db), id));
  return snapshot.exists() ? (snapshot.data() as SharedRoutine) : null;
}

/** This teacher's share of a routine, if they've shared it before. */
export async function shareOf(db: Firestore, ownerId: string, routineId: string): Promise<SharedRoutine | null> {
  const snapshot = await getDocs(query(shares(db), where("ownerId", "==", ownerId), where("routineId", "==", routineId)));
  return (snapshot.docs[0]?.data() as SharedRoutine | undefined) ?? null;
}

/**
 * Add a shared routine to the student's own routines. Community tools are copied into their
 * library first, so the routine keeps working if the teacher later changes or unpublishes them.
 */
export async function importShared(shared: SharedRoutine, deps: { userId: string; tools: ToolRepository; community: CommunityRepository; routines: { save(r: RoutineRecord): Promise<RoutineRecord> } }): Promise<RoutineRecord> {
  const drills: Drill[] = [];
  for (const item of shared.drills) {
    let drill: Drill;
    if (item.source.kind === "template") drill = newDrill({ kind: "template", file: item.source.file }, item.title, item.minutes, item.settings, item.goal);
    else {
      const entry = await deps.community.get(item.source.publishedId);
      if (!entry) continue; // Unpublished since it was shared; the rest of the routine still works.
      const { record } = await deps.tools.addVersion({ tool: asNewTool(entry.tool), label: `From ${shared.ownerName}'s shared routine "${shared.title}"`, kind: "copied", basedOn: entry.id });
      drill = newDrill({ kind: "tool", id: record.id }, item.title, item.minutes, item.settings, item.goal);
    }
    if (item.review !== undefined) drill.review = item.review;
    drills.push(drill);
  }
  const routine: RoutineRecord = { ...newRoutine(deps.userId, shared.title, drills), sharedFrom: { id: shared.id, ownerName: shared.ownerName } };
  return deps.routines.save(routine);
}

/** What a student sends back: titles, time and each drill's summary, never saved progress. */
export function recapFrom(session: SessionRecord, user: AppUser, name: string): SharedRecap {
  return {
    id: `${user.id}_${session.id}`,
    uid: user.id,
    name: (name.trim() || user.name || "Student").slice(0, SHARE_LIMITS.name),
    routineTitle: session.routineTitle,
    endedAt: session.endedAt,
    seconds: session.drills.reduce((sum, d) => sum + d.seconds, 0),
    drills: session.drills.map((d) => ({ title: d.title, seconds: d.seconds, skipped: d.skipped, summary: (d.result?.summary ?? "").slice(0, 300) })),
    pickUp: session.pickUp.slice(0, 2000),
  };
}

export async function sendRecap(db: Firestore, shareId: string, recap: SharedRecap) {
  await setDoc(doc(db, "sharedRoutines", shareId, "recaps", recap.id), recap);
}

/** Recaps students sent for one shared routine, newest first (for its teacher). */
export async function listRecaps(db: Firestore, shareId: string): Promise<SharedRecap[]> {
  const snapshot = await getDocs(collection(db, "sharedRoutines", shareId, "recaps"));
  return snapshot.docs.map((d) => d.data() as SharedRecap).sort((a, b) => b.endedAt - a.endedAt);
}
