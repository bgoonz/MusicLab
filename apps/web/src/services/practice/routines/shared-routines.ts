import type { SettingValues } from "@practice-lab/protocol";
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  query,
  setDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import type { AppUser } from "../../sign-in/auth";
import { deleteInBatches } from "../../firestore/batch-writes";
import { publishedId, type CommunityRepository } from "../../community/community";
import {
  known,
  needConnection,
  readInTime,
  sendNow,
  sentOrQueued,
} from "../../firestore/queued-write";
import {
  newDrill,
  newRoutine,
  type Drill,
  type RoutineRecord,
  type SessionRecord,
} from "./routines";
import { asNewTool, type ToolRepository } from "../../tools/tools";

/**
 * Teacher sharing (phase 14): a routine shared by link, with each drill's exact settings, minutes
 * and goal. A student adds a copy to their own routines; when they finish practicing it they can
 * choose to send the recap back.
 *
 * sharedRoutines/{id}: the shared routine (anyone with the link can read it).
 * sharedRoutines/{id}/recaps/{uid}_{sessionId}: recaps students chose to send (the teacher and
 * that student can read them).
 * Ids are random; a teacher's shares are found by ownerId and routineId (shareKey: one drill shared on
 * its own has its own share, so its link never turns into the whole routine's). Deleting the routine, all
 * routines or the account, or "Stop sharing", removes the recaps and then the share (stopSharing).
 *
 * Drills on templates are shared as they are. A drill on one of the teacher's own tools is shared
 * through the community: the tool must be published, and the student gets a copy of the published
 * version.
 */

export type SharedDrillSource =
  | { kind: "template"; file: string }
  | { kind: "community"; publishedId: string };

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
  drills: {
    title: string;
    seconds: number;
    skipped: boolean;
    summary: string;
  }[];
  pickUp: string;
  /** A Worker-signed completion code: a signed time report of time with the routine open (decision 8), when it's set up. */
  proof?: string;
}

export const SHARE_LIMITS = { note: 1000, name: 40 } as const;

export class UnpublishedToolsError extends Error {
  constructor(readonly titles: string[]) {
    super(
      `Publish ${titles.map((t) => `"${t}"`).join(", ")} to the community first: shared routines can only include templates and published tools.`,
    );
  }
}

const shares = (db: Firestore) => collection(db, "sharedRoutines");
const newShareId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);

/**
 * Someone else's published tool, copied and not changed since: that published tool's id. Told by how the version it has
 * now was made: a tool moved to an account or imported counts its versions from 1 again.
 */
async function unchangedCopyOf(
  toolId: string,
  tools: Pick<ToolRepository, "get" | "current">,
): Promise<string | undefined> {
  const copy = await tools.get(toolId);
  if (!copy?.fromCommunity) return undefined;
  const version = await tools.current(toolId);
  return version?.kind === "copied" ? copy.basedOn : undefined;
}

/**
 * Turn a routine's drills into shareable ones, or list the personal tools that need publishing. A tool copied from the
 * Community and left as it was is shared as the one it came from: publishing the copy would put it there twice.
 */
export async function toSharedDrills(
  drills: Drill[],
  ownerId: string,
  community: CommunityRepository,
  tools: Pick<ToolRepository, "get" | "current">,
): Promise<SharedDrill[]> {
  const unpublished: string[] = [];
  const shared: SharedDrill[] = [];
  for (const drill of drills) {
    const base = {
      title: drill.title,
      minutes: drill.minutes,
      settings: drill.settings,
      goal: drill.goal,
      ...(drill.review === undefined ? {} : { review: drill.review }),
    };
    if (drill.source.kind === "template") {
      shared.push({
        ...base,
        source: { kind: "template", file: drill.source.file },
      });
      continue;
    }
    const own = publishedId(ownerId, drill.source.id);
    // A lookup that fails throws: it isn't "unpublished".
    let id: string | undefined = own;
    if (!(await community.get(own))) {
      id = await unchangedCopyOf(drill.source.id, tools);
      if (id && !(await community.get(id))) id = undefined;
    }
    if (id)
      shared.push({ ...base, source: { kind: "community", publishedId: id } });
    else unpublished.push(drill.title);
  }
  if (unpublished.length) throw new UnpublishedToolsError(unpublished);
  return shared;
}

export interface OlderPublished {
  toolId: string;
  title: string;
  published: number;
  current: number;
}

/** The teacher's own tools in these drills whose published version, the one a student gets, isn't the one they use. */
export async function olderPublished(
  drills: Drill[],
  ownerId: string,
  community: CommunityRepository,
  tools: Pick<ToolRepository, "get" | "versions">,
): Promise<OlderPublished[]> {
  const ids = new Set(
    drills.flatMap((d) => (d.source.kind === "tool" ? [d.source.id] : [])),
  );
  const found = await Promise.all(
    [...ids].map(async (toolId) => {
      const [entry, record, versions] = await Promise.all([
        community.get(publishedId(ownerId, toolId)),
        tools.get(toolId),
        tools.versions(toolId),
      ]);
      const current = versions.find(
        (v) => v.id === record?.currentVersionId,
      )?.number;
      return entry && record && current && current > entry.version
        ? { toolId, title: record.title, published: entry.version, current }
        : null;
    }),
  );
  return found.filter((one) => one !== null);
}

/** The student's newest copy of this shared routine, if they added it before. */
export const copyOf = (
  shareId: string,
  routines: RoutineRecord[],
): RoutineRecord | undefined =>
  routines
    .filter((r) => r.sharedFrom?.id === shareId)
    .sort((a, b) => b.createdAt - a.createdAt)[0];

/** The name on a shared routine's page. */
export const sharedName = (user: Pick<AppUser, "name">) =>
  (user.name || "Your teacher").slice(0, SHARE_LIMITS.name);

/** The routineId a share is kept under: the routine's own id, or `<routineId>--<drillId>` for one drill. */
export const shareKey = (routineId: string, drillId?: string) =>
  drillId ? `${routineId}--${drillId}` : routineId;

/**
 * Share a routine, or update the share made from the same thing, keeping its link. The share to update is
 * looked up here by its key, so one drill's link can't be written over with the whole routine.
 * `drillId` shares just that drill; an undefined note keeps the one the link has.
 */
export async function shareRoutine(
  db: Firestore,
  {
    community,
    tools,
  }: {
    community: CommunityRepository;
    tools: Pick<ToolRepository, "get" | "current">;
  },
  user: AppUser,
  routine: RoutineRecord,
  note: string | undefined,
  drillId?: string,
): Promise<SharedRoutine> {
  // Offline the link this routine already has may not be known here, and a second one would be made.
  needConnection();
  const drill = routine.drills.find((d) => d.id === drillId);
  const key = shareKey(routine.id, drill?.id);
  const drills = await toSharedDrills(
    drill ? [drill] : routine.drills,
    user.id,
    community,
    tools,
  );
  const now = Date.now();
  const [previous] = (await sharesOfRoutine(db, user.id, routine)).filter(
    (share) => share.routineId === key,
  );
  const shared: SharedRoutine = {
    id: previous?.id ?? newShareId(),
    ownerId: user.id,
    ownerName: sharedName(user),
    title: drill?.title ?? routine.title,
    note: (note ?? previous?.note ?? "").trim().slice(0, SHARE_LIMITS.note),
    drills,
    routineId: key,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  };
  await sendNow(() => setDoc(doc(shares(db), shared.id), shared));
  return shared;
}

export async function getShared(
  db: Firestore,
  id: string,
): Promise<SharedRoutine | null> {
  const snapshot = await getDoc(doc(shares(db), id));
  return snapshot.exists() ? (snapshot.data() as SharedRoutine) : null;
}

/** Whether a share's key (shareKey) is this routine, or one drill of it. */
const madeFrom = (key: string, routineId: string) =>
  key === routineId || key.startsWith(`${routineId}--`);

/**
 * Every link this teacher made from a routine, the last updated first: the whole of it, and each drill
 * shared on its own, also one since taken out of the routine (its link still opens, so it must be findable).
 */
export async function sharesOfRoutine(
  db: Firestore,
  ownerId: string,
  routine: Pick<RoutineRecord, "id">,
): Promise<SharedRoutine[]> {
  const snapshot = await getDocs(
    query(shares(db), where("ownerId", "==", ownerId)),
  );
  return known(snapshot)
    .docs.map((d) => d.data() as SharedRoutine)
    .filter((share) => madeFrom(String(share.routineId ?? ""), routine.id))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Every tool in it has been unpublished since: there is no routine left to add. */
export class NothingToAddError extends Error {}

/**
 * Add a shared routine to the student's own routines. Community tools are copied into their
 * library first, so the routine keeps working if the teacher later changes or unpublishes them.
 */
export async function importShared(
  shared: SharedRoutine,
  deps: {
    userId: string;
    tools: ToolRepository;
    community: CommunityRepository;
    routines: { save(r: RoutineRecord): Promise<RoutineRecord> };
    /** Told each drill left out because its tool isn't published any more. */
    leftOut?: (title: string) => void;
    /**
     * The student's copy of each tool, however many drills use it. Given again after a failure, the tools copied
     * by then aren't copied twice.
     */
    copies?: Map<string, string>;
  },
): Promise<RoutineRecord> {
  const drills: Drill[] = [];
  const copies = deps.copies ?? new Map<string, string>();
  for (const item of shared.drills) {
    let drill: Drill;
    if (item.source.kind === "template")
      drill = newDrill(
        { kind: "template", file: item.source.file },
        item.title,
        item.minutes,
        item.settings,
        item.goal,
      );
    else {
      const { publishedId } = item.source;
      let copy = copies.get(publishedId);
      if (!copy) {
        const entry = await deps.community.get(publishedId);
        if (!entry) {
          // Unpublished since it was shared; the rest of the routine still works.
          deps.leftOut?.(item.title);
          continue;
        }
        const { record } = await deps.tools.addVersion({
          tool: asNewTool(entry.tool),
          label: `From ${shared.ownerName}'s shared routine "${shared.title}"`,
          kind: "copied",
          basedOn: entry.id,
          fromCommunity: true,
        });
        copy = record.id;
        copies.set(publishedId, copy);
      }
      drill = newDrill(
        { kind: "tool", id: copy },
        item.title,
        item.minutes,
        item.settings,
        item.goal,
      );
    }
    if (item.review !== undefined) drill.review = item.review;
    drills.push(drill);
  }
  if (!drills.length && shared.drills.length) throw new NothingToAddError();
  const routine: RoutineRecord = {
    ...newRoutine(deps.userId, shared.title, drills),
    sharedFrom: { id: shared.id, ownerName: shared.ownerName },
  };
  // Offline the account's copy waits on this device; the page goes on.
  await sentOrQueued(deps.routines.save(routine));
  return routine;
}

/** What a student sends back: titles, time and each drill's summary, never saved progress. */
export function recapFrom(
  session: SessionRecord,
  user: AppUser,
  name: string,
): SharedRecap {
  return {
    id: `${user.id}_${session.id}`,
    uid: user.id,
    name: (name.trim() || user.name || "Student").slice(0, SHARE_LIMITS.name),
    routineTitle: session.routineTitle,
    endedAt: session.endedAt,
    seconds: session.drills.reduce((sum, d) => sum + d.seconds, 0),
    drills: session.drills.map((d) => ({
      title: d.title,
      seconds: d.seconds,
      skipped: d.skipped,
      summary: (d.result?.summary ?? "").slice(0, 300),
    })),
    pickUp: session.pickUp.slice(0, 2000),
  };
}

/**
 * Whether the teacher has stopped sharing (or deleted the routine or the account): a recap would arrive where nobody
 * reads it. True only when the account's answer says so; with no answer in time it is sent as usual.
 */
export async function sharingStopped(
  db: Firestore,
  shareId: string,
): Promise<boolean> {
  const missing = getShared(db, shareId).then((share) => share === null);
  return (await readInTime(missing).answer) === true;
}

export async function sendRecap(
  db: Firestore,
  shareId: string,
  recap: SharedRecap,
) {
  await setDoc(doc(db, "sharedRoutines", shareId, "recaps", recap.id), recap);
}

/** Delete every recap this student sent to a teacher (when their account is deleted). */
export async function deleteSentRecaps(db: Firestore, uid: string) {
  const sent = await getDocs(
    query(collectionGroup(db, "recaps"), where("uid", "==", uid)),
  );
  await deleteInBatches(
    db,
    sent.docs.map((d) => d.ref),
  );
}

/** What stopping a share needs from the database; Firestore in the app (firestoreShares), a small fake in tests. */
export interface ShareStore {
  /** This owner's shares (id and the routine each was made from). */
  sharesOf(ownerId: string): Promise<{ id: string; routineId: string }[]>;
  recapIds(shareId: string): Promise<string[]>;
  /** All of them or, refused, none. */
  deleteRecaps(shareId: string, recapIds: string[]): Promise<void>;
  deleteShare(shareId: string): Promise<void>;
}

export function firestoreShares(db: Firestore): ShareStore {
  return {
    // From the server, never this device's copy: offline that may know of no share, and one would outlive its routine.
    async sharesOf(ownerId) {
      const snapshot = await getDocsFromServer(
        query(shares(db), where("ownerId", "==", ownerId)),
      );
      return snapshot.docs.map((d) => ({
        id: d.id,
        routineId: String((d.data() as Partial<SharedRoutine>).routineId ?? ""),
      }));
    },
    async recapIds(shareId) {
      return known(
        await getDocs(collection(db, "sharedRoutines", shareId, "recaps")),
      ).docs.map((d) => d.id);
    },
    deleteRecaps: (shareId, recapIds) =>
      deleteInBatches(
        db,
        recapIds.map((id) => doc(db, "sharedRoutines", shareId, "recaps", id)),
      ),
    deleteShare: (shareId) => deleteDoc(doc(shares(db), shareId)),
  };
}

/** Recaps deleted at once: one write to the database holds 500. */
const RECAPS_AT_ONCE = 450;

const storeOf = (db: Firestore | ShareStore): ShareStore =>
  "deleteShare" in db ? db : firestoreShares(db);
const denied = (error: unknown) =>
  (error as { code?: string }).code === "permission-denied";

/**
 * Stop one share: its students' recaps first, then the share, so the link stops working. A recap the
 * database won't let the teacher delete (permission-denied) is left; once the share is gone nobody but
 * the student who sent it can read it. Returns how many recaps were left.
 */
export async function stopSharing(
  db: Firestore | ShareStore,
  shareId: string,
): Promise<number> {
  needConnection();
  const store = storeOf(db);
  let left = 0;
  const recaps = await store.recapIds(shareId).catch((error: unknown) => {
    if (denied(error)) return [];
    throw error;
  });
  /** Whether the database took the deletion. */
  const deleted = async (some: string[]) => {
    try {
      await store.deleteRecaps(shareId, some);
      return true;
    } catch (error) {
      if (!denied(error)) throw error;
      return false;
    }
  };
  for (let i = 0; i < recaps.length; i += RECAPS_AT_ONCE) {
    const some = recaps.slice(i, i + RECAPS_AT_ONCE);
    if (await deleted(some)) continue;
    // One that can't go holds back the others: one at a time, then.
    for (const recapId of some) if (!(await deleted([recapId]))) left += 1;
  }
  await store.deleteShare(shareId);
  return left;
}

/** Stop sharing a routine: its link and any single-drill links made from it (`<routineId>--<drillId>`). */
export async function unshareRoutine(
  db: Firestore | ShareStore,
  ownerId: string,
  routineId: string,
): Promise<void> {
  needConnection();
  const store = storeOf(db);
  for (const share of await store.sharesOf(ownerId)) {
    if (madeFrom(share.routineId, routineId))
      await stopSharing(store, share.id);
  }
}

/** Stop every share this owner made (deleting all routines, or the account). */
export async function unshareAll(
  db: Firestore | ShareStore,
  ownerId: string,
): Promise<void> {
  const store = storeOf(db);
  for (const share of await store.sharesOf(ownerId))
    await stopSharing(store, share.id);
}

const recapText = (value: unknown, max: number) =>
  typeof value === "string" ? value.slice(0, max) : "";
const recapNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0;

/** A stored recap as the page draws it: every part of the kind it should be, whatever wrote it. */
export function toRecap(
  id: string,
  data: Record<string, unknown>,
): SharedRecap {
  return {
    id,
    uid: recapText(data.uid, 128),
    name: recapText(data.name, SHARE_LIMITS.name) || "Student",
    routineTitle: recapText(data.routineTitle, 200),
    endedAt: recapNumber(data.endedAt),
    seconds: recapNumber(data.seconds),
    drills: (Array.isArray(data.drills) ? (data.drills as unknown[]) : [])
      .filter(
        (drill): drill is Record<string, unknown> =>
          typeof drill === "object" && drill !== null && !Array.isArray(drill),
      )
      .slice(0, 30)
      .map((drill) => ({
        title: recapText(drill.title, 200),
        seconds: recapNumber(drill.seconds),
        skipped: drill.skipped === true,
        summary: recapText(drill.summary, 300),
      })),
    pickUp: recapText(data.pickUp, 2000),
    ...(typeof data.proof === "string" ? { proof: data.proof } : {}),
  };
}

/** Recaps students sent for one shared routine, newest first (for its teacher). */
export async function listRecaps(
  db: Firestore,
  shareId: string,
): Promise<SharedRecap[]> {
  const snapshot = await getDocs(
    collection(db, "sharedRoutines", shareId, "recaps"),
  );
  return known(snapshot)
    .docs.map((d) => toRecap(d.id, d.data()))
    .sort((a, b) => b.endedAt - a.endedAt);
}
