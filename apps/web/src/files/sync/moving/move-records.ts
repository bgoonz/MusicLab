import type { DBSchema } from "idb";
import { keptDatabase } from "../../../services/kept-database";
import type { ServiceId } from "../../connect/cloud-name";
import type { CloudFile, Place } from "../clouds/cloud-service";

/**
 * What this browser knows of moving My files from one service to the other (docs/plans/product/move-between-clouds.md): one line
 * for each file, in a database of its own, so that the sync records aren't touched. It has names only while somebody is
 * signed in.
 */

/** The copy at the second service, checked: its checksum was the one these bytes have to have. */
export interface CheckedCopy {
  id: string;
  hash: string;
  size: number;
  /** The original's version it is a copy of. */
  of: string;
  /** This move made it. Otherwise it was there already, and is only counted. */
  made: boolean;
  /** Its name isn't the original's: another file there had that one. */
  renamed: boolean;
  /** Where it was put, and where the original was then. Null after signing out: then a new name isn't followed. */
  place: Place | null;
  from: Place | null;
}

/** Bytes on their way, written down before they go, so that a repeat makes no second file. */
export interface Sending {
  /** For a new file. Null: new bytes for the copy that is there. */
  token: string | null;
  session: string | null;
  /** The checksum they have to have there. */
  hash: string;
  of: string;
  /** Where the new file goes. */
  place: Place;
}

export type CopyProblem =
  /** Bigger than a browser can take in one piece (`BIGGEST_BYTES`). */
  | "large"
  /** One of the two services gave no checksum, or not the right one. */
  | "unverified"
  /** One of the two services refused it. */
  | "refused";

export interface MoveRecord {
  /** The original's id. */
  key: string;
  /** The original as last heard of. */
  from: Pick<CloudFile, "rev" | "size" | "modified" | "hash">;
  place: Place | null;
  /** It was deleted at the first service, and its copy may still have to follow. */
  gone: boolean;
  copy: CheckedCopy | null;
  sending: Sending | null;
  tries: number;
  problem: CopyProblem | null;
  /** It came, or changed, after the second service was put in use. */
  late: boolean;
  /** The original is in the first service's trash. */
  removed: boolean;
  /** It was about to go there; without `removed` or `stays`, the answer never came. */
  going?: boolean;
  /** Asked to remove it, but one of the two had changed. */
  stays: boolean;
}

export const newMove = (file: CloudFile, late: boolean): MoveRecord => ({
  key: file.id,
  from: versionOf(file),
  place: placeOf(file),
  gone: false,
  copy: null,
  sending: null,
  tries: 0,
  problem: null,
  late,
  removed: false,
  stays: false,
});

export const versionOf = ({ rev, size, modified, hash }: CloudFile) => ({
  rev,
  size,
  modified,
  hash,
});
export const placeOf = ({ path, name }: Place): Place => ({
  path: [...path],
  name,
});

/** Whether the second service has this very version, checked. */
export const isCopied = ({ copy, from }: MoveRecord): boolean =>
  copy !== null && copy.of === from.rev;

export type MovePhase =
  /** Started, and not done yet. */
  | "copying"
  /** Stopped by the musician, or "Keep Google Drive": nothing is asked or shown. */
  | "stopped"
  /** Everything that can be is there; the question is which one to use. */
  | "copied"
  /** The second one is in use, and the originals are still at the first. */
  | "used"
  /** The musician said to remove them, and that isn't done yet. */
  | "removing"
  /** The originals went, or stay for good. */
  | "done";

export interface MoveInfo {
  /** `moveId`. */
  id: string;
  /** The Practice Lab account. */
  account: string;
  from: { service: ServiceId; id: string };
  to: { service: ServiceId; id: string };
  phase: MovePhase;
  /** How far the first service's list has been read. */
  cursor: string | null;
}

export const moveId = (from: string, to: string) => `${from}>${to}`;

/** After signing out the names go. */
const nameless = (record: MoveRecord): MoveRecord => ({
  ...record,
  place: null,
  copy: record.copy && { ...record.copy, place: null, from: null },
  // An upload cut off then is looked for by its token, which at Dropbox has the name. It is sent again instead, and a
  // copy that had arrived is found by its bytes.
  sending: null,
});

interface Schema extends DBSchema {
  moves: { key: string; value: MoveInfo };
  files: {
    key: [string, string];
    value: MoveRecord & { move: string };
    indexes: { byMove: string };
  };
}

/** One move's lines. Only the tab with the move's lock changes them. */
export class MoveRecords {
  constructor(
    private readonly id: string,
    private readonly db = database,
  ) {}

  /** Every move of an account, both ways. */
  static async of(account: string, db = database): Promise<MoveInfo[]> {
    const all = await (await db()).getAll("moves");
    return all.filter((move) => move.account === account);
  }

  async info(): Promise<MoveInfo | undefined> {
    return (await this.db()).get("moves", this.id);
  }

  async all(): Promise<MoveRecord[]> {
    const rows = await (
      await this.db()
    ).getAllFromIndex("files", "byMove", this.id);
    return rows.map(({ move: _move, ...record }) => record);
  }

  /** All or nothing. */
  async write(change: {
    put?: readonly MoveRecord[];
    drop?: readonly string[];
    info?: MoveInfo;
  }): Promise<void> {
    const tx = (await this.db()).transaction(["moves", "files"], "readwrite");
    const files = tx.objectStore("files");
    const work: Promise<unknown>[] = [];
    for (const key of change.drop ?? [])
      work.push(files.delete([this.id, key]));
    for (const record of change.put ?? [])
      work.push(files.put({ ...record, move: this.id }));
    if (change.info) work.push(tx.objectStore("moves").put(change.info));
    await Promise.all([...work, tx.done]);
  }

  /** Signed out: the names go, and with them how far the list was read. The same account can still go on. */
  async rest(): Promise<void> {
    const info = await this.info();
    await this.write({
      put: (await this.all()).map(nameless),
      ...(info ? { info: { ...info, cursor: null } } : {}),
    });
  }

  async clear(): Promise<void> {
    await this.write({ drop: (await this.all()).map(({ key }) => key) });
    await (await this.db()).delete("moves", this.id);
  }
}

export type MoveDatabase = typeof database;

export const moveDatabase = (name: string) =>
  keptDatabase<Schema>(name, 1, {
    upgrade(made) {
      made.createObjectStore("moves", { keyPath: "id" });
      made
        .createObjectStore("files", { keyPath: ["move", "key"] })
        .createIndex("byMove", "move");
    },
  });

const database = moveDatabase("practice-lab-files-move");
