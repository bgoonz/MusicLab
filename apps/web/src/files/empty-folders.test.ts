import { expect, it } from "vitest";
import { DirectoryStore } from "./storage/directory-store";
import { FakeDirectory } from "./storage/fake-directory";
import { emptyFolders } from "./FileList";

it("finds the musician's own empty folders, for Move", async () => {
  const store = new DirectoryStore(new FakeDirectory("Practice Lab", true));
  await store.makeFolder(["Exam pieces"]);
  await store.makeFolder(["Gigs", "Lessons"]);
  await store.makeFolder(["Recordings"]);
  expect(
    (await emptyFolders(store)).map((path) => path.join("/")).sort(),
  ).toEqual(["Exam pieces", "Gigs", "Gigs/Lessons"]);
});
