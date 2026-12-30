import { IDBFactory } from "fake-indexeddb";
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CloudError, type Upload } from "./cloud-service";
import { FakeDrive } from "./fake-drive";
import { GoogleDrive, type AccessTokens } from "./google-drive";
import {
  REC,
  find,
  listed,
  onDisk,
  pair,
  randomRun,
  text,
} from "./sync-harness";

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
    await expect(service.create(token, up)).rejects.toBeInstanceOf(CloudError);
    expect(heard.splice(0)).toEqual([size / 2, size]);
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
  it.each(Array.from({ length: 40 }, (_, seed) => [seed + 1] as const))(
    "end the same with nothing lost (run %i)",
    async (seed) => {
      const drive = new FakeDrive();
      const at = {
        create: { method: "POST", at: "uploadType=multipart" },
        relocate: { method: "PATCH", at: "com/drive/v3/files/" },
        update: { method: "PATCH", at: "/upload/" },
        read: { at: "alt=media" },
      };
      await randomRun(seed, {
        service: () => connect(drive),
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
