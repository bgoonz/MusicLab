import { expect, it } from "vitest";
import { destinations } from "./FileList";
import { foldersIn } from "./MyFilesPage";
import type { FileEntry } from "./store";

const file = (folder: string, name: string): FileEntry => ({
  kind: "file",
  name,
  path: [folder],
  size: 1,
  modified: 1,
});

it("shows one folder whose name has its accent written in two ways once", () => {
  const files = [
    file("Étude".normalize("NFC"), "a.mid"),
    file("Étude".normalize("NFD"), "b.mid"),
  ];
  expect(foldersIn(files, [])).toMatchObject([{ count: 2 }]);
  // Made on a Mac, empty here so far.
  expect(foldersIn(files, [], ["Étude".normalize("NFD")])).toHaveLength(1);
  const own = destinations(files, []).filter(([name]) =>
    name!.normalize("NFC").startsWith("É"),
  );
  expect(own).toHaveLength(1);
});
