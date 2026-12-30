import { describe, expect, it } from "vitest";
import { DirectoryStore } from "./directory-store";
import { FakeDirectory } from "./fake-directory";
import { NameError } from "../store";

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
