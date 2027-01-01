import { IDBFactory } from "fake-indexeddb";
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CloudError, type Upload } from "./cloud-service";
import { FakeDrive, type DriveFault } from "../fakes/fake-drive";
import { GoogleDrive, type AccessTokens } from "./google-drive";
import {
  REC,
  find,
  listed,
  onDisk,
  pair,
  randomRun,
  text,
} from "../sync-harness";
import type { SyncStatus } from "../sync-engine";

const signal = new AbortController().signal;
const FIVE_MB = 5 * 1024 * 1024;

function tokens(): AccessTokens & { asked: number } {
  let refused = false;
  return {
    asked: 0,
    async get() {
      if (this.asked === 0 || refused) this.asked++;
      refused = false;
      return this.asked === 1 ? "token" : `token-${this.asked}`;
    },
    refuse() {
      refused = true;
    },
  };
}

/** One device's Drive; `now` is only for how fresh its own files are. */
const connect = (drive: FakeDrive, keys = tokens()) =>
  new GoogleDrive(keys, { fetch: drive.fetch });

function upload(
  path: string[],
  name: string,
  blob: Blob,
  more: Partial<Upload> = {},
): Upload & { sessions: string[] } {
  const sessions: string[] = [];
  return {
    path,
    name,
    blob,
    modified: 1_000,
    session: null,
    onSession: async (session) => void sessions.push(session),
    signal,
    sessions,
    ...more,
  };
}

async function two(drive = new FakeDrive()) {
  return { drive, ...(await pair(() => connect(drive))) };
}
const big = (letter: string) => new Blob([letter.repeat(FIVE_MB + 700_000)]);

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("Google Drive, through the sync engine", () => {
  it("carries files, names and deletes between two devices, in one marked folder", async () => {
    const { drive, mac, pc, both } = await two();
    await mac.store.save(REC, "Åse's take.m4a", text("one"));
    await mac.store.save(["Tools"], "Tool.html", text("<b>é</b>"));
    await both();
    expect(await onDisk(pc)).toEqual([
      "Recordings/Looper/Åse's take.m4a=one",
      "Tools/Tool.html=<b>é</b>",
    ]);
    await pc.store.rename(await find(pc, "Tool.html"), "Mine.html");
    await pc.store.move(await find(pc, "Åse's take.m4a"), ["Other"]);
    await both();
    expect(drive.tree()).toEqual([
      "Other/Åse's take.m4a=one",
      "Tools/Mine.html=<b>é</b>",
    ]);
    expect(await onDisk(mac)).toEqual(drive.tree());
    await mac.store.remove(await find(mac, "Mine.html"));
    await both();
    expect(await listed(pc)).toEqual(["Other/Åse's take.m4a"]);
    // In Drive's trash, not gone.
    expect([...drive.nodes.values()].some((n) => n.name === "Mine.html")).toBe(
      true,
    );
  });

  it("treats two folders of one name, made at once, as one", async () => {
    const drive = new FakeDrive();
    const a = connect(drive);
    const b = connect(drive);
    // Both look before either has made anything.
    await a.changes(null, signal);
    await b.changes(null, signal);
    const first = await a.reserve(signal);
    const second = await b.reserve(signal);
    await a.create(first, upload(REC, "A.m4a", text("a")));
    await b.create(second, upload(REC, "B.m4a", text("b")));
    const seen = await connect(drive).changes(null, signal);
    expect(
      seen.changes.map(
        (c) => c.type === "file" && [...c.file.path, c.file.name],
      ),
    ).toEqual([
      [...REC, "A.m4a"],
      [...REC, "B.m4a"],
    ]);
  });

  it("follows a folder renamed in Drive, though its files report nothing", async () => {
    const { drive, mac, both } = await two();
    await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    drive.change(drive.named("Looper").id, { name: "Loops" });
    await both();
    expect(await onDisk(mac)).toEqual(["Recordings/Loops/Take.m4a=one"]);
    // And our own folder may be called anything.
    drive.change(drive.named("Practice Lab").id, { name: "Music" });
    await mac.store.save(["Other"], "B.txt", text("b"));
    await both();
    expect(await listed(mac)).toEqual([
      "Other/B.txt",
      "Recordings/Loops/Take.m4a",
    ]);
    expect(drive.tree()).toHaveLength(2);
  });

  it("deletes here what went with a folder into Drive's trash, but never most of it", async () => {
    const { drive, mac, both } = await two();
    for (const name of ["A", "B", "C", "D"])
      await mac.store.save(["Other"], `${name}.txt`, text(name));
    await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    drive.change(drive.named("Looper").id, { trashed: true });
    await both();
    expect(await onDisk(mac)).toHaveLength(4);
    drive.change(drive.named("Practice Lab").id, { trashed: true });
    await both();
    expect(await onDisk(mac)).toHaveLength(4);
    expect(mac.engine.status.kept).toBe(4);
    // The next save goes in a new folder, not in the trash.
    await mac.store.save(["Other"], "New.txt", text("new"));
    await both();
    expect(drive.tree()).toEqual(["Other/New.txt=new"]);
  });

  it("keeps the copy here when a file is moved out of our folder, or deleted for good", async () => {
    const { drive, mac, both } = await two();
    await mac.store.save(["Other"], "A.txt", text("a"));
    await mac.store.save(["Other"], "B.txt", text("b"));
    await both();
    drive.change(drive.named("A.txt").id, { parent: "my-drive" });
    drive.deleteForGood(drive.named("B.txt").id);
    await both();
    expect(await onDisk(mac)).toHaveLength(2);
    expect(mac.engine.status.kept).toBe(2);
  });

  it("gets a new token when the old one runs out, and stops when there is none", async () => {
    const drive = new FakeDrive();
    const keys = tokens();
    const service = connect(drive, keys);
    await service.changes(null, signal);
    drive.tokens = new Set(["token-2"]);
    await service.reserve(signal);
    expect(keys.asked).toBe(2);
    drive.tokens.clear();
    await expect(service.reserve(signal)).rejects.toMatchObject({
      reason: "signed-out",
    });
  });

  it("doesn't take Drive's slow list for a delete", async () => {
    const { drive, mac, both } = await two();
    await both();
    drive.slowList = true;
    await mac.store.save(["Other"], "A.txt", text("a"));
    await mac.engine.sync();
    // Lists everything again.
    await mac.index.write({ cursor: null });
    await mac.engine.sync();
    expect(mac.engine.status).toMatchObject({ kept: 0, waiting: 0 });
  });
});

describe("the first list", () => {
  it("asks for folders and files at the same time", async () => {
    const drive = new FakeDrive();
    const a = connect(drive);
    await a.create("f1", upload(REC, "Take.m4a", text("take")));
    // Neither is answered before both have been asked.
    let both = () => {};
    const asked = new Promise<void>((resolve) => (both = resolve));
    let lists = 0;
    drive.meanwhile = (call) => {
      if (call !== "GET /drive/v3/files") return;
      if (++lists === 2) both();
      return asked;
    };
    const { changes } = await connect(drive).changes(null, signal);
    expect(changes).toMatchObject([
      { type: "file", file: { name: "Take.m4a", path: REC } },
    ]);
  });

  it("hears on the next page of a folder and a file made between the two", async () => {
    const drive = new FakeDrive();
    const a = connect(drive);
    await a.create("f1", upload(REC, "Take.m4a", text("take")));
    const b = connect(drive);
    let lists = 0;
    drive.meanwhile = async (call) => {
      if (call !== "GET /drive/v3/files" || ++lists !== 2) return;
      drive.meanwhile = null;
      await a.create("f2", upload(["New"], "Late.m4a", text("late")));
    };
    const first = await b.changes(null, signal);
    const next = await b.changes(first.cursor, signal);
    const files = [...first.changes, ...next.changes].flatMap((change) =>
      change.type === "file" ? [[...change.file.path, change.file.name]] : [],
    );
    expect(files).toContainEqual([...REC, "Take.m4a"]);
    expect(next.changes).toContainEqual(
      expect.objectContaining({
        type: "file",
        file: expect.objectContaining({ name: "Late.m4a", path: ["New"] }),
      }),
    );
  });
});

describe("one upload", () => {
  it.each([
    ["before it arrived", false],
    ["after it arrived", true],
  ])("makes one file when cut off %s and tried again", async (_, after) => {
    const drive = new FakeDrive();
    const service = connect(drive);
    const token = await service.reserve(signal);
    await service.changes(null, signal);
    drive.faults = [{ method: "POST", at: "uploadType=multipart", after }];
    const up = upload(REC, "Take.m4a", text("one"));
    await expect(service.create(token, up)).rejects.toMatchObject({
      reason: "offline",
    });
    expect(await service.create(token, up)).toMatchObject({
      existed: after,
      file: { id: token, path: REC, name: "Take.m4a", modified: 1_000 },
    });
    expect(drive.tree()).toEqual(["Recordings/Looper/Take.m4a=one"]);
  });

  it.each([
    ["small", text("one")],
    ["big", big("x")],
  ])(
    "of a %s file that can't be read doesn't count as no connection",
    async (_, blob) => {
      const drive = new FakeDrive();
      // As when the file is open in another program: the browser gives the same error as with no connection.
      const service = new GoogleDrive(tokens(), {
        fetch: (url, init) =>
          init?.body instanceof Blob
            ? Promise.reject(new TypeError("Failed to fetch"))
            : drive.fetch(url, init),
      });
      const token = await service.reserve(signal);
      const send = () => service.create(token, upload(["Other"], "A", blob));
      await expect(send()).rejects.toMatchObject({ reason: "offline" });
      blob.slice = () =>
        ({
          arrayBuffer: () => Promise.reject(new Error("NotReadableError")),
        }) as Blob;
      await expect(send()).rejects.toMatchObject({ reason: "failed" });
    },
  );

  it("of a big file carries on from where it stopped", async () => {
    const drive = new FakeDrive();
    const service = connect(drive);
    const token = await service.reserve(signal);
    const up = upload(["Other"], "Long.wav", big("x"));
    drive.faults = [{ method: "PUT", bytes: 3_000_000 }];
    await expect(service.create(token, up)).rejects.toBeInstanceOf(CloudError);
    expect(up.sessions).toHaveLength(1);
    const sent = vi.spyOn(drive, "fetch");
    const again = new GoogleDrive(tokens(), { fetch: sent });
    const { file } = await again.create(token, {
      ...up,
      session: up.sessions[0]!,
    });
    expect(file).toMatchObject({ size: up.blob.size, id: token });
    expect(file.hash).toBe(await service.hash(up.blob));
    // A song is compared with Drive's in pieces: reading it whole could close the page on a phone.
    const song = new Blob([up.blob]);
    song.arrayBuffer = () => Promise.reject(new Error("Read whole"));
    expect(await service.hash(song)).toBe(file.hash);
    const puts = sent.mock.calls.filter(([, init]) => init?.method === "PUT");
    expect((puts[1]![1]!.body as Blob).size).toBe(up.blob.size - 3_000_000);
  });

  it("says how far it is, also when it carries on from where it stopped", async () => {
    const drive = new FakeDrive();
    const heard: number[] = [];
    const service = new GoogleDrive(tokens(), {
      fetch: drive.fetch,
      // The browser says it is half way, then done.
      sender: (onProgress) => (url, init) => {
        onProgress(0.5);
        onProgress(1);
        return drive.fetch(url, init);
      },
    });
    const more = { onProgress: (bytes: number) => heard.push(bytes) };
    await service.create(
      await service.reserve(signal),
      upload(REC, "Take.m4a", text("four"), more),
    );
    expect(heard.splice(0)).toEqual([2, 4]);

    const token = await service.reserve(signal);
    const up = upload(["Other"], "Long.wav", big("x"), more);
    const { size } = up.blob;
    drive.faults = [{ method: "PUT", bytes: 3_000_000 }];
    // Cut off in the old way, and carried on in the new one.
    await expect(connect(drive).create(token, up)).rejects.toBeInstanceOf(
      CloudError,
    );
    expect(heard).toEqual([]);
    await service.create(token, { ...up, session: up.sessions[0]! });
    expect(heard).toEqual([3_000_000 + (size - 3_000_000) / 2, size]);
  });

  it("of a big file starts again when Google forgot it, and knows when it had finished", async () => {
    const drive = new FakeDrive();
    const service = connect(drive);
    const token = await service.reserve(signal);
    const up = upload(["Other"], "Long.wav", big("x"));
    drive.faults = [{ method: "PUT", bytes: 1_000 }];
    await expect(service.create(token, up)).rejects.toThrow();
    drive.expireUploads();
    drive.meanwhile = (call) => {
      if (call.startsWith("POST"))
        drive.faults = [{ method: "PUT", after: true }];
    };
    const second = { ...up, session: up.sessions[0]! };
    await expect(service.create(token, second)).rejects.toThrow();
    expect(up.sessions).toHaveLength(2);
    const third = { ...up, session: up.sessions[1]! };
    expect((await service.create(token, third)).file.id).toBe(token);
    expect(drive.tree()).toHaveLength(1);
  });

  it("makes its folder again when that was deleted meanwhile", async () => {
    const drive = new FakeDrive();
    const service = connect(drive);
    await service.create(
      await service.reserve(signal),
      upload(REC, "A.m4a", text("a")),
    );
    drive.deleteForGood(drive.named("Looper").id);
    const { file } = await service.create(
      await service.reserve(signal),
      upload(REC, "B.m4a", text("b")),
    );
    expect(file.path).toEqual(REC);
    drive.change(drive.named("Looper").id, { trashed: true });
    const next = await service.create(
      await service.reserve(signal),
      upload(REC, "C.m4a", text("c")),
    );
    expect(next.file.path).toEqual(REC);
    expect(drive.tree()).toContain("Recordings/Looper/C.m4a=c");
  });

  it("of new bytes is refused when the file changed or went", async () => {
    const drive = new FakeDrive();
    const service = connect(drive);
    const { file } = await service.create(
      await service.reserve(signal),
      upload(["Other"], "A.txt", text("a")),
    );
    drive.editThere(file.id, "theirs");
    const mine = upload(["Other"], "A.txt", text("mine"));
    const call = () => service.update(file.id, file.rev, mine);
    await expect(call()).rejects.toMatchObject({ reason: "changed" });
    await expect(
      service.trash(file.id, file.rev, signal),
    ).rejects.toMatchObject({ reason: "changed" });
    drive.change(file.id, { trashed: true });
    await expect(call()).rejects.toMatchObject({ reason: "missing" });
    expect(await service.created(file.id, signal)).toBeNull();
  });
});

describe("another device in the moment between looking and writing", () => {
  /** Runs once, right after the look (a GET of the file) has been answered. */
  const between = (drive: FakeDrive, work: () => void) => {
    let looked = false;
    drive.meanwhile = (call) => {
      if (call.startsWith("GET")) looked = true;
      else if (looked) {
        drive.meanwhile = null;
        work();
      }
    };
  };
  async function one() {
    const drive = new FakeDrive();
    const service = connect(drive);
    const { file } = await service.create(
      await service.reserve(signal),
      upload(["Other"], "A.txt", text("a")),
    );
    return { drive, service, file };
  }

  it.each([
    ["", undefined],
    [", though the answer got lost", { at: "/upload/", after: true }],
    [", though Drive fails just then", { at: "/revisions", status: 500 }],
  ])("loses neither edit%s", async (_, fault) => {
    const { drive, service, file } = await one();
    between(drive, () => drive.editThere(file.id, "theirs"));
    drive.faults = fault ? [fault] : [];
    const mine = upload(["Other"], "A.txt", text("mine"), { modified: 7_000 });
    await service.update(file.id, file.rev, mine).catch(() => {});
    await service.changes(null, signal);
    expect(drive.tree()).toEqual(["Other/A.txt=mine", "Other/A.txt=theirs"]);
  });

  it("lets an edit win over a delete, whichever came first", async () => {
    const { drive, service, file } = await one();
    between(drive, () => drive.editThere(file.id, "theirs"));
    await expect(
      service.trash(file.id, file.rev, signal),
    ).rejects.toMatchObject({ reason: "changed" });
    expect(drive.tree()).toEqual(["Other/A.txt=theirs"]);
    const now = (await service.created(file.id, signal))!;
    between(drive, () => drive.change(file.id, { trashed: true }));
    await service.update(
      file.id,
      now.rev,
      upload(["Other"], "A.txt", text("mine")),
    );
    expect(drive.tree()).toEqual(["Other/A.txt=mine"]);
  });
});

describe("Google's errors", () => {
  it.each([
    [403, "storageQuotaExceeded", "full"],
    [403, "userRateLimitExceeded", "busy"],
    [429, "rateLimitExceeded", "busy"],
    [503, "backendError", "busy"],
    [500, "backendError", "failed"],
    [403, "appNotAuthorizedToFile", "missing"],
    [403, "insufficientPermissions", "signed-out"],
    [404, "notFound", "missing"],
    [undefined, undefined, "offline"],
  ])("%s %s means %s", async (status, reason, means) => {
    const drive = new FakeDrive();
    drive.faults = [{ status, reason }];
    await expect(connect(drive).reserve(signal)).rejects.toMatchObject({
      reason: means,
    });
  });

  it("a place in the changes it doesn't know lists everything again", async () => {
    const service = connect(new FakeDrive());
    for (const cursor of [
      "from another version",
      JSON.stringify({ page: "nonsense", folders: {} }),
    ])
      await expect(service.changes(cursor, signal)).rejects.toMatchObject({
        reason: "reset",
      });
  });
});

describe("two devices doing anything on one Drive, with a bad connection", () => {
  // In the old way of sending files, and in the new one with its fallback.
  it.each(
    Array.from({ length: 80 }, (_, i) => [(i % 40) + 1, i >= 40] as const),
  )(
    "end the same with nothing lost (run %i, the new way: %s)",
    async (seed, newWay) => {
      const drive = new FakeDrive();
      const at = {
        create: { method: "POST", at: "uploadType=multipart" },
        relocate: { method: "PATCH", at: "com/drive/v3/files/" },
        update: { method: "PATCH", at: "/upload/" },
        read: { at: "alt=media" },
      };
      await randomRun(seed, {
        service: () =>
          new GoogleDrive(tokens(), {
            fetch: drive.fetch,
            ...(newWay ? { sender: () => drive.fetch } : {}),
          }),
        offline: (on) => (drive.offline = on),
        fault: (call, reason, after) =>
          (drive.faults = [
            {
              ...at[call],
              after,
              ...(reason === "offline" ? {} : { status: 500 }),
            },
          ]),
        calm: () => (drive.faults = []),
        tree: () => drive.tree(),
        textOf: async (hash) => {
          for (const node of drive.nodes.values())
            if ((await connect(drive).hash(new Blob([node.bytes]))) === hash)
              return new TextDecoder().decode(node.bytes);
          return "";
        },
      });
    },
  );
});

describe("the new way of sending a file", () => {
  /** A Mac whose new way fails with this fault every time, half sent; `ways` says which way each file's bytes went. */
  const failing = async (fault: DriveFault | null) => {
    const drive = new FakeDrive();
    const ways: string[] = [];
    const plain: typeof fetch = (url, init) => {
      if (init?.body instanceof Blob) ways.push("fetch");
      return drive.fetch(url, init);
    };
    const { mac } = await pair(
      () =>
        new GoogleDrive(tokens(), {
          fetch: plain,
          sender: (onProgress) => (url, init) => {
            ways.push("new");
            onProgress(0.5);
            if (fault) drive.faults = [{ ...fault }];
            return drive.fetch(url, init);
          },
        }),
    );
    return { drive, mac, ways };
  };
  const status = ({ engine }: { engine: { status: SyncStatus } }) => ({
    state: engine.status.state,
    waiting: engine.status.waiting,
    uploading: engine.status.uploading,
  });
  const done = { state: "idle", waiting: 0, uploading: null };

  it.each([
    ["Google refuses a small file", text("one"), { status: 400 }],
    ["Google has a fault with a small file", text("one"), { status: 500 }],
    ["a small file's answer is lost", text("one"), { after: true }],
    ["a small file never gets there", text("one"), {}],
    ["Google refuses a big file", big("x"), { status: 400 }],
    ["a big file stops part of the way", big("x"), { bytes: 3_000_000 }],
    ["a big file's answer is lost", big("x"), { after: true }],
  ] as [string, Blob, DriveFault][])(
    "falls back to the old way when %s, and makes one file",
    async (_, blob, fault) => {
      const { drive, mac, ways } = await failing(fault);
      await mac.local.save(["Other"], "One.bin", blob);
      await mac.engine.sync();
      expect(status(mac)).toEqual(done);
      const tree = drive.tree();
      expect(tree).toHaveLength(1);
      // Compared as a yes or no: a big file would fill the screen.
      expect(tree[0] === `Other/One.bin=${await blob.text()}`).toBe(true);
      expect(ways[0]).toBe("new");

      // And the old way is used for the next file at once; changed again, a file is still one.
      ways.length = 0;
      await mac.local.save(["Other"], "Two.bin", text("two"));
      await mac.engine.sync();
      expect(ways).toEqual(["fetch"]);
      expect(drive.tree()).toHaveLength(2);
    },
  );

  it("falls back for new bytes of a file that is there", async () => {
    const drive = new FakeDrive();
    const service = new GoogleDrive(tokens(), {
      fetch: drive.fetch,
      sender: () => (url, init) => {
        drive.faults = [{ bytes: 3_000_000 }];
        return drive.fetch(url, init);
      },
    });
    const token = await service.reserve(signal);
    const { file } = await connect(drive).create(
      token,
      upload(["Other"], "Long.wav", big("x")),
    );
    const next = await service.update(
      file.id,
      file.rev,
      upload(["Other"], "Long.wav", big("y")),
    );
    expect(next.rev).not.toBe(file.rev);
    expect(next.hash).toBe(await service.hash(big("y")));
    expect(drive.tree()).toHaveLength(1);
  });

  it("isn't given up when it was only the connection, and the interrupted file ends up there once", async () => {
    const { drive, mac, ways } = await failing(null);
    drive.meanwhile = (call) => {
      if (call.startsWith("PUT")) drive.offline = true;
    };
    await mac.local.save(["Other"], "Long.wav", big("x"));
    await mac.engine.sync();
    expect(status(mac)).toEqual({
      state: "offline",
      waiting: 1,
      uploading: null,
    });
    expect(drive.tree()).toEqual([]);
    drive.meanwhile = null;
    drive.offline = false;
    ways.length = 0;
    await mac.engine.sync();
    expect(status(mac)).toEqual(done);
    expect(ways).toEqual(["new"]);
    expect(drive.tree()).toHaveLength(1);
  });

  it("is up to date only once Google has said yes, though every byte has left", async () => {
    const drive = new FakeDrive();
    let answer = () => {};
    const asked = new Promise<void>((resolve) => (answer = resolve));
    let sent = () => {};
    const left = new Promise<void>((resolve) => (sent = resolve));
    const { mac } = await pair(
      () =>
        new GoogleDrive(tokens(), {
          fetch: drive.fetch,
          sender: (onProgress) => async (url, init) => {
            onProgress(1);
            sent();
            await asked;
            return drive.fetch(url, init);
          },
        }),
    );
    await mac.local.save(["Other"], "One.txt", text("one"));
    const round = mac.engine.sync();
    await left;
    expect(status(mac)).toMatchObject({
      state: "syncing",
      uploading: { percent: 99, allPercent: 99 },
    });
    expect((await mac.index.all()).map(({ cloud }) => cloud)).toEqual([null]);
    answer();
    await round;
    expect(status(mac)).toEqual(done);
    expect((await mac.index.all())[0]!.cloud).toMatchObject({ size: 3 });
  });
});
