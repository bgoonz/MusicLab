import { expect, it } from "vitest";
import { FakeLibrary } from "./fake-library";
import { NativeStore } from "./native-store";
import { FileChangedError } from "../store";

it("keeps a file the Files app wrote to since it was listed", async () => {
  const library = new FakeLibrary();
  const store = new NativeStore(library, (url) => url);
  library.files.push({
    path: ["Tools"],
    name: "A.html",
    data: btoa("first"),
    modified: 1_000,
  });
  const listed = (await store.all())[0]!;
  library.files[0]!.data = btoa("edited since");
  library.files[0]!.modified += 1;
  await expect(store.remove(listed)).rejects.toBeInstanceOf(FileChangedError);
  expect(library.files).toHaveLength(1);
  await store.remove((await store.all())[0]!);
  expect(library.files).toEqual([]);
  // Deleting what's already gone is fine.
  await store.remove(listed);
});
