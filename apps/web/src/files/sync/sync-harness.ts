import { expect } from "vitest";
import { DirectoryStore } from "../storage/directory-store";
import { FakeDirectory, type FakeFile } from "../storage/fake-directory";
import { FileChangedError, type FileEntry } from "../store";
import type { CloudReason, CloudService } from "./clouds/cloud-service";
import { CloudStore } from "./cloud-store";
import { FakeService } from "./fakes/fake-service";
import { folderOwner } from "./folder-owner";
import { DeviceIndex } from "./sync-index";
import {
  SyncEngine,
  entryOf,
  type Network,
  type SyncEvent,
} from "./sync-engine";
import { memoryLocks } from "./sync-locks";

/** Devices for the sync tests, whichever cloud they talk to. */

export const text = (value: string) => new Blob([value]);
export const REC = ["Recordings", "Looper"];
let devices = 0;

export function device(
  service: CloudService,
  {
    name = "Mac",
    root = new FakeDirectory("Practice Lab"),
    connection = "ana",
    database = `device-${++devices}`,
    network = undefined as Network | undefined,
  } = {},
) {
  let now = 0;
  const local = new DirectoryStore(root);
  const index = new DeviceIndex(connection, database);
  const engine = new SyncEngine({
    local,
    service,
    index,
    owner: folderOwner(root),
    locks: memoryLocks(),
    connection,
    device: name,
    network,
    now: () => now,
  });
  const events: SyncEvent[] = [];
  engine.onEvent((event) => events.push(event));
  const store = new CloudStore(local, index, engine);
  const wait = (ms: number) => {
    now += ms;
  };
  return { root, local, index, engine, store, events, database, wait };
}
export type Device = ReturnType<typeof device>;

/** A phone's connection, for `device`. */
export function fakeNetwork() {
  const listeners = new Set<() => void>();
  let metered = false;
  return {
    metered: () => metered,
    onChange(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    set(on: boolean) {
      metered = on;
      for (const listener of [...listeners]) listener();
    },
    listeners,
  };
}

/** Its folder, with bytes and without the hidden owner file. */
export async function onDisk({ local }: Device): Promise<string[]> {
  const files = await local.all();
  const lines = files.map(
    async (file) => `${at(file)}=${await (await local.read(file)).text()}`,
  );
  return (await Promise.all(lines)).sort();
}
export const at = (file: FileEntry) => [...file.path, file.name].join("/");
export const listed = async ({ store }: Device) =>
  (await store.all()).map(at).sort();

/** The file as My files lists it. */
export async function find(
  { store }: Device,
  name: string,
): Promise<FileEntry> {
  const file = (await store.all()).find((item) => item.name === name);
  if (!file) throw new Error(`No ${name} in My files`);
  return file;
}

export async function diskFile({ root }: Device, path: string[], name: string) {
  let dir = root;
  for (const part of path)
    dir = (await dir.getDirectoryHandle(part)) as FakeDirectory;
  return { dir, file: (await dir.getFileHandle(name)) as FakeFile };
}
/** An edit in another app. */
export async function editOnDisk(
  from: Device,
  path: string[],
  name: string,
  value: string,
) {
  const { file } = await diskFile(from, path, name);
  const writable = await file.createWritable();
  await writable.write(text(value));
  await writable.close();
}

/** Two devices of one account, in step with whatever is in the cloud. */
export async function pair(make: () => CloudService) {
  const mac = device(make(), { name: "Mac" });
  const pc = device(make(), { name: "PC" });
  await mac.engine.begin();
  await pc.engine.begin();
  const both = async () => {
    for (let round = 0; round < 3; round++) {
      await mac.engine.sync();
      await pc.engine.sync();
    }
  };
  return { mac, pc, both };
}

/** The same, with the step 1 pretend service. */
export async function fakePair(service = new FakeService()) {
  return { service, ...(await pair(() => service)) };
}

/** A repeatable stream of numbers, so a failing run can be run again. */
export function random(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
    return Math.floor((state / 2 ** 32) * below);
  };
}

/** What the random runs need of a pretend cloud. */
export interface TestCloud {
  service(): CloudService;
  offline(on: boolean): void;
  /** The next call of this kind goes wrong; `after`: the cloud did it, but the answer never arrived. */
  fault(
    call: "create" | "relocate" | "update" | "read",
    reason: CloudReason,
    after: boolean,
  ): void;
  /** Nothing goes wrong from here. */
  calm(): void;
  /** "Recordings/Take.m4a=bytes" for every file. */
  tree(): Promise<string[]> | string[];
  /** The text whose checksum this is. */
  textOf(hash: string): Promise<string> | string;
}

/** Two devices doing anything, on a bad connection, must end the same with nothing lost. */
export async function randomRun(seed: number, cloud: TestCloud) {
  const pick = random(seed);
  const { mac, pc, both } = await pair(cloud.service);
  const folders = [["Other"], ["Tools"], REC];
  /** Bytes that must still be somewhere at the end: nobody deleted or replaced them. */
  const alive = new Set<string>();
  let count = 0;
  for (let step = 0; step < 40; step++) {
    const on = pick(2) ? mac : pc;
    const files = await on.local.all();
    const file = files[pick(Math.max(1, files.length))];
    cloud.offline(pick(3) === 0);
    if (pick(4) === 0)
      cloud.fault(
        (["create", "relocate", "update", "read"] as const)[pick(4)]!,
        pick(2) ? "offline" : "failed",
        pick(2) === 0,
      );
    const names = ["A.txt", "B.txt", "C.txt"];
    const name = names[pick(3)]!;
    const folder = folders[pick(3)]!;
    const action = pick(7);
    const bytesOf = async (entry: FileEntry) =>
      (await on.local.read(entry)).text();
    const value = `bytes ${++count}`;
    const act = async () => {
      if (action <= 2 || !file) {
        await on.store.save(folder, name, text(value));
        alive.add(value);
      } else if (action === 3) await on.store.rename(file, name);
      else if (action === 4) await on.store.move(file, folder);
      else if (action === 5)
        // In the lock only so that the test knows which bytes it replaced.
        await on.engine.change(async () => {
          const before = await bytesOf(file);
          await editOnDisk(on, [...file.path], file.name, `${value}, edited`);
          alive.delete(before);
          alive.add(`${value}, edited`);
        });
      else {
        const real = on.local.remove.bind(on.local);
        on.local.remove = async (entry) => {
          // A round in the background may be removing one of its own.
          if (entry !== file) return real(entry);
          on.local.remove = real;
          alive.delete(await bytesOf(entry as FileEntry));
          // This device had heard of a newer version, so the delete is of that one too.
          const behind = (await on.index.all()).find(
            (record) =>
              record.behind &&
              record.local &&
              at(entryOf(record.local)) === at(entry as FileEntry),
          );
          if (behind) alive.delete(await cloud.textOf(behind.cloud!.hash!));
          await real(entry);
        };
        await on.store.remove(file).finally(() => {
          on.local.remove = real;
        });
      }
    };
    // A round in the background may have moved the file since it was listed.
    await act().catch((error: Error) => {
      if (
        error.name !== "NotFoundError" &&
        !(error instanceof FileChangedError)
      )
        throw error;
    });
    if (pick(2)) await on.engine.sync();
  }
  cloud.offline(false);
  cloud.calm();
  for (let round = 0; round < 6; round++) {
    mac.wait(3_600_000);
    pc.wait(3_600_000);
    await both();
  }
  const there = await cloud.tree();
  const everything = [there, await onDisk(mac), await onDisk(pc)]
    .flat()
    .join("\n");
  for (const value of alive) expect(everything).toContain(`=${value}`);
  expect(mac.engine.status).toMatchObject({ state: "idle", waiting: 0 });
  expect(pc.engine.status).toMatchObject({ state: "idle", waiting: 0 });
  if (!mac.engine.status.kept && !pc.engine.status.kept) {
    expect(await onDisk(mac)).toEqual(there);
    expect(await onDisk(pc)).toEqual(there);
  }
}
