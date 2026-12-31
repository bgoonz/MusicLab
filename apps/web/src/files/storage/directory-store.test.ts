import { describe, expect, it } from "vitest";
import { DirectoryStore } from "./directory-store";
import { FakeDirectory, type FakeFile } from "./fake-directory";
import { FileChangedError, NameError } from "../store";

const text = (value: string) => new Blob([value], { type: "text/plain" });

describe.each([
  ["with the handle's own move", true],
  ["copying where the browser has no move", false],
])("My files in a folder on disk (%s)", (_label, withMove) => {
  const setUp = () => {
    const root = new FakeDirectory("Practice Lab", withMove);
    return { root, store: new DirectoryStore(root) };
  };

  it("saves into folders it makes, and never overwrites a file", async () => {
    const { root, store } = setUp();
    const first = await store.save(
      ["Recordings", "Looper"],
      "Take.m4a",
      text("one"),
    );
    const second = await store.save(
      ["Recordings", "Looper"],
      "take.m4a",
      text("two"),
    );
    expect(first).toMatchObject({
      name: "Take.m4a",
      path: ["Recordings", "Looper"],
      size: 3,
    });
    expect(second.name).toBe("take (2).m4a");
    expect(root.tree()).toEqual([
      "Recordings/Looper/Take.m4a",
      "Recordings/Looper/take (2).m4a",
    ]);
    expect(await (await store.read(first)).text()).toBe("one");
  });

  it("makes an empty folder, and making it again is fine", async () => {
    const { store } = setUp();
    await store.makeFolder(["Gigs", "Spring"]);
    await store.makeFolder(["Gigs", "Spring"]);
    expect(
      (await store.list([])).map((entry) => `${entry.kind}:${entry.name}`),
    ).toEqual(["folder:Gigs"]);
    expect(await store.all()).toEqual([]);
    await expect(store.makeFolder(["Gigs", ".."])).rejects.toThrow(NameError);
  });

  it("two saves at once of the same name both keep their file", async () => {
    const { root, store } = setUp();
    await Promise.all([
      store.save(["Tools"], "Tool.html", text("a")),
      store.save(["Tools"], "Tool.html", text("b")),
    ]);
    expect(root.tree()).toEqual(["Tools/Tool (2).html", "Tools/Tool.html"]);
  });

  it("lists a folder, and every file at any depth", async () => {
    const { store } = setUp();
    await store.save(["Recordings", "Looper"], "Take.m4a", text("1"));
    await store.save(["Backups"], "practice-lab.json", text("{}"));
    const top = await store.list([]);
    expect(top.map((entry) => `${entry.kind}:${entry.name}`).sort()).toEqual([
      "folder:Backups",
      "folder:Recordings",
    ]);
    expect(
      (await store.all())
        .map((file) => [...file.path, file.name].join("/"))
        .sort(),
    ).toEqual(["Backups/practice-lab.json", "Recordings/Looper/Take.m4a"]);
    expect(await store.list(["Nowhere"])).toEqual([]);
  });

  it("hides the disk's own files", async () => {
    const { root, store } = setUp();
    await root.getFileHandle(".DS_Store", { create: true });
    await root.getFileHandle("Take.m4a.crswap", { create: true });
    expect(await store.all()).toEqual([]);
  });

  it("renames, keeping names unique, and changes only the case when asked", async () => {
    const { root, store } = setUp();
    const take = await store.save(["Recordings"], "Take.m4a", text("1"));
    await store.save(["Recordings"], "Best.m4a", text("2"));
    const clash = await store.rename(take, "Best.m4a");
    expect(clash.name).toBe("Best (2).m4a");
    const cased = await store.rename(clash, "best (2).m4a");
    expect(cased.name).toBe("best (2).m4a");
    expect(root.tree()).toEqual([
      "Recordings/Best.m4a",
      "Recordings/best (2).m4a",
    ]);
    expect(await (await store.read(cased)).text()).toBe("1");
  });

  it("keeps a folder with somebody's hidden files when its last visible file goes", async () => {
    const { root, store } = setUp();
    const score = await store.save(["Sheet music", "Bach"], "A.xml", text("1"));
    const bach = await (
      await root.getDirectoryHandle("Sheet music")
    ).getDirectoryHandle("Bach");
    await bach.getFileHandle(".backup", { create: true });
    await store.remove(score);
    expect(root.tree()).toEqual(["Sheet music/Bach/.backup"]);
    // What the Finder leaves goes with the folder.
    const other = await store.save(
      ["Sheet music", "Satie"],
      "B.xml",
      text("2"),
    );
    const satie = await (
      await root.getDirectoryHandle("Sheet music")
    ).getDirectoryHandle("Satie");
    await satie.getFileHandle(".DS_Store", { create: true });
    await store.remove(other);
    expect(root.tree()).toEqual(["Sheet music/Bach/.backup"]);
  });

  it("never overwrites a file whose accents are written the other way", async () => {
    const { root, store } = setUp();
    // As a Mac program writes it: e and an accent.
    const theirs = "Cafe\u0301.gp5";
    const gigs = await root.getDirectoryHandle("Gigs", { create: true });
    const file = await gigs.getFileHandle(theirs, { create: true });
    const writable = await file.createWritable();
    await writable.write(text("the first"));
    await writable.close();
    const saved = await store.save(["Gigs"], "Caf\u00e9.gp5", text("second"));
    expect(saved.name).toBe("Caf\u00e9 (2).gp5");
    const other = await store.save(["Other"], "Caf\u00e9.gp5", text("third"));
    const moved = await store.move(other, ["Gigs"]);
    expect(moved.name).toBe("Caf\u00e9 (3).gp5");
    const own = (await store.all()).find((entry) => entry.name === theirs)!;
    // Typed again the other way: the same file, still there.
    const again = await store.rename(own, "Caf\u00e9.gp5");
    expect(await (await store.read(again)).text()).toBe("the first");
    expect((await store.all()).map((entry) => entry.name)).toHaveLength(3);
    // Its own folder, written the other way.
    const cafe = await store.save(["Caf\u00e9"], "Set.txt", text("x"));
    expect(await store.move(cafe, ["Cafe\u0301"])).toBe(cafe);
  });

  it("lists the rest when a file goes while it lists, and fails when the folder does", async () => {
    const { root, store } = setUp();
    await store.save(["Tools"], "A.html", text("a"));
    await store.save(["Tools"], "B.html", text("b"));
    const tools = root.entries.get("Tools") as FakeDirectory;
    const gone = Object.assign(new Error("Missing"), { name: "NotFoundError" });
    const a = tools.entries.get("A.html") as FakeFile;
    a.getFile = () => Promise.reject(gone);
    expect((await store.all()).map((entry) => entry.name)).toEqual(["B.html"]);
    // The disk was unplugged halfway: an error, not a folder with fewer files.
    a.getFile = () => {
      root.values = () => {
        throw gone;
      };
      return Promise.reject(gone);
    };
    await expect(store.list(["Tools"])).rejects.toBe(gone);
    // Any other error is one.
    const refused = new Error("Not allowed");
    a.getFile = () => Promise.reject(refused);
    await expect(store.list(["Tools"])).rejects.toBe(refused);
  });

  it("a save that fails leaves no empty file, and deletes nobody else's", async () => {
    const { root, store } = setUp();
    await store.makeFolder(["Tools"]);
    const tools = root.entries.get("Tools") as FakeDirectory;
    const make = tools.getFileHandle.bind(tools);
    const full = new Error("The disk is full");
    let bytes = "";
    tools.getFileHandle = async (name, options) => {
      const file = (await make(name, options)) as FakeFile;
      file.bytes = text(bytes);
      file.createWritable = () => Promise.reject(full);
      return file;
    };
    await expect(store.save(["Tools"], "A.html", text("a"))).rejects.toBe(full);
    expect(root.tree()).toEqual(["Tools/"]);
    // Another program put a file there at that very moment.
    bytes = "theirs";
    await expect(store.save(["Tools"], "A.html", text("a"))).rejects.toBe(full);
    expect(root.tree()).toEqual(["Tools/A.html"]);
  });

  it("moves a file and tidies the tool folder it leaves empty", async () => {
    const { root, store } = setUp();
    const take = await store.save(
      ["Recordings", "Looper"],
      "Take.m4a",
      text("1"),
    );
    const moved = await store.move(take, ["Recordings", "Your audio"]);
    expect(moved.path).toEqual(["Recordings", "Your audio"]);
    expect(root.tree()).toEqual(["Recordings/Your audio/Take.m4a"]);
    // A move to where it already is changes nothing.
    expect(await store.move(moved, ["recordings", "your audio"])).toBe(moved);
  });

  it("deletes a file, keeping the top folders", async () => {
    const { root, store } = setUp();
    const take = await store.save(
      ["Recordings", "Looper"],
      "Take.m4a",
      text("1"),
    );
    await store.remove(take);
    expect(root.tree()).toEqual(["Recordings/"]);
    // Deleting what's already gone is fine.
    await store.remove(take);
  });

  it("keeps a file another app wrote to since it was listed", async () => {
    const { root, store } = setUp();
    const listed = await store.save(["Tools"], "A.html", text("first"));
    const dir = await root.getDirectoryHandle("Tools");
    const writable = await (await dir.getFileHandle("A.html")).createWritable();
    await writable.write(text("edited since"));
    await writable.close();
    await expect(store.remove(listed)).rejects.toBeInstanceOf(FileChangedError);
    const [now] = await store.all();
    expect(await (await store.read(now!)).text()).toBe("edited since");
    await store.remove(now!);
    expect(await store.all()).toEqual([]);
  });

  it("deletes and reads the file it was given, not one whose name differs by a space", async () => {
    const { root, store } = setUp();
    const mine = await store.save(["Recordings"], "Take.m4a", text("mine"));
    const dir = await root.getDirectoryHandle("Recordings");
    const other = await dir.getFileHandle(" Take.m4a", { create: true });
    const writable = await other.createWritable();
    await writable.write(text("other"));
    await writable.close();
    const spaced = { ...mine, name: " Take.m4a" };
    expect(await (await store.read(spaced)).text()).toBe("other");
    await store.remove(
      (await store.all()).find((file) => file.name === " Take.m4a")!,
    );
    expect((await store.all()).map((file) => file.name)).toEqual(["Take.m4a"]);
  });

  it("refuses a name that would leave My files", async () => {
    const { store } = setUp();
    await expect(store.save([".."], "x.txt", text("x"))).rejects.toBeInstanceOf(
      NameError,
    );
    await expect(
      store.save(["Tools"], "../x.txt", text("x")),
    ).rejects.toBeInstanceOf(NameError);
    const file = await store.save(["Tools"], "a.html", text("x"));
    await expect(store.rename(file, "a/b.html")).rejects.toBeInstanceOf(
      NameError,
    );
  });
});
