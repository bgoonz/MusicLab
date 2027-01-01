import { expect } from "vitest";
import type { ServiceId } from "../../connect/cloud-name";
import { CloudMove } from "./cloud-move";
import type { CloudFile, CloudService, Place } from "../clouds/cloud-service";
import { Dropbox } from "../clouds/dropbox";
import { FakeDrive } from "../fakes/fake-drive";
import { FakeDropbox } from "../fakes/fake-dropbox";
import { GoogleDrive } from "../clouds/google-drive";
import { MoveRecords, moveDatabase, moveId } from "./move-records";
import { memoryLocks } from "../sync-locks";

/** The pretend Drive and Dropbox behind one face, for the tests of moving between them in both directions. */

const signal = new AbortController().signal;
const tokens = () => ({ get: async () => "token", refuse() {} });

export interface Trouble {
  call: "create" | "read" | "look" | "list" | "trash" | "update";
  /** Without one the connection drops. */
  status?: number;
  reason?: string;
  after?: boolean;
}

export interface PretendCloud {
  id: ServiceId;
  fake: FakeDrive | FakeDropbox;
  /** What the move asks it, apart from the musician's own requests. */
  asked: string[];
  /** For the move. */
  service(): CloudService;
  /** The musician, on another device. */
  mine: CloudService;
  tree(): string[];
  trouble(...troubles: Trouble[]): void;
  put(
    place: string,
    text: string | Blob,
    modified?: number,
  ): Promise<CloudFile>;
  file(place: string): Promise<CloudFile>;
  edit(place: string, text: string): Promise<CloudFile>;
  rename(place: string, to: string): Promise<CloudFile>;
  remove(place: string): Promise<void>;
}

export const at = (text: string): Place => {
  const path = text.split("/");
  return { name: path.pop()!, path };
};
const nameOf = (place: Place) => [...place.path, place.name].join("/");

const DRIVE = {
  create: { method: "POST", at: "/upload/" },
  update: { method: "PATCH", at: "/upload/" },
  read: { method: "GET", at: "alt=media" },
  look: { method: "GET", at: "/files/" },
  list: { method: "GET", at: "/files?" },
  trash: { method: "PATCH", at: "/v3/files/" },
};
const DROPBOX = {
  create: "files/upload",
  update: "files/upload",
  read: "files/download",
  look: "files/get_metadata",
  list: "files/list_folder",
  trash: "files/delete_v2",
};

export function pretend(id: ServiceId): PretendCloud {
  const fake = id === "google-drive" ? new FakeDrive() : new FakeDropbox();
  const asked: string[] = [];
  const connect = (send: typeof fetch): CloudService =>
    id === "google-drive"
      ? new GoogleDrive(tokens(), { fetch: send })
      : new Dropbox(tokens(), { fetch: send });
  const mine = connect(fake.fetch);
  const live = async () => {
    const { changes } = await mine.changes(null, signal);
    return changes.flatMap((item) => (item.type === "file" ? [item.file] : []));
  };
  let edits = 0;
  const upload = (place: Place, blob: Blob, modified: number) => ({
    ...place,
    blob,
    modified,
    session: null,
    onSession: async () => {},
    signal,
  });
  const cloud: PretendCloud = {
    id,
    fake,
    asked,
    mine,
    service: () =>
      connect((input, init) => {
        const { pathname } = new URL(String(input));
        asked.push(`${init?.method ?? "GET"} ${pathname}`);
        return fake.fetch(input as string, init);
      }),
    tree: () => fake.tree(),
    trouble(...troubles) {
      if (fake instanceof FakeDrive)
        fake.faults = troubles.map(({ call, status, reason, after }) => ({
          ...DRIVE[call],
          status,
          reason,
          after,
        }));
      else
        fake.faults = troubles.map(({ call, status, reason, after }) => ({
          at: DROPBOX[call],
          status,
          summary: reason,
          after,
        }));
    },
    async put(place, text, modified = 5_000_000) {
      const blob = text instanceof Blob ? text : new Blob([text]);
      const up = upload(at(place), blob, modified);
      const { file } = await mine.create(await mine.reserve(signal, up), up);
      return file;
    },
    async file(place) {
      const file = (await live()).find((item) => nameOf(item) === place);
      if (!file) throw new Error(`No ${place} in ${id}`);
      return file;
    },
    async edit(place, text) {
      const file = await cloud.file(place);
      const modified = 6_000_000 + 1_000 * ++edits;
      const up = upload(file, new Blob([text]), modified);
      return mine.update(file.id, file.rev, up);
    },
    async rename(place, to) {
      return mine.relocate((await cloud.file(place)).id, at(to), signal);
    },
    async remove(place) {
      const file = await cloud.file(place);
      await mine.trash(file.id, file.rev, signal);
    },
  };
  return cloud;
}

let moves = 0;

/** A move from one to the other. `again()`: the page was closed and opened. */
export function moving(from: PretendCloud, to: PretendCloud) {
  const id = moveId(`${from.id}-1`, `${to.id}-1`);
  const records = new MoveRecords(id, moveDatabase(`move-${++moves}`));
  const locks = memoryLocks();
  const waits: number[] = [];
  const state = {
    /** Runs whenever the move waits. */
    waiting: null as ((ms: number) => void | Promise<void>) | null,
  };
  const again = () =>
    new CloudMove({
      from: from.service(),
      to: to.service(),
      records,
      locks,
      move: {
        id,
        account: "ana",
        from: { service: from.id, id: `${from.id}-1` },
        to: { service: to.id, id: `${to.id}-1` },
      },
      wait: async (ms, stop) => {
        waits.push(ms);
        await state.waiting?.(ms);
        // So that a test that forgot to end the trouble doesn't go round for ever.
        if (waits.length > 200 && !stop.aborted) throw new Error("Waits on");
      },
    });
  return { records, waits, state, again, move: again() };
}

/** The move never writes to the first service, and never deletes anything for good. */
export function expectSafe(from: PretendCloud, to: PretendCloud) {
  const reads =
    /^GET |files\/(list_folder|list_folder\/continue|get_metadata|list_revisions|download)$/;
  expect(from.asked.filter((call) => !reads.test(call))).toEqual([]);
  expectNoGoodbye(from, to);
}
/** Removing only looks, renames and puts in the trash: at Dropbox a delete by our mark, at Drive a flag. */
export function expectOnlyTrash(from: PretendCloud) {
  const fine =
    /^GET |files\/(list_folder|list_folder\/continue|get_metadata|list_revisions|download|move_v2|delete_v2)$|^PATCH \/drive\/v3\/files\/[^/]+$/;
  expect(from.asked.filter((call) => !fine.test(call))).toEqual([]);
  expectNoGoodbye(from);
}
export function expectNoGoodbye(...clouds: PretendCloud[]) {
  for (const { asked } of clouds)
    expect(
      asked.filter((call) => /^DELETE|permanently|emptyTrash/i.test(call)),
    ).toEqual([]);
}
