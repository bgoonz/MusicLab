import { describe, expect, it } from "vitest";
import { parseUserSettings } from "@practice-lab/protocol";
import type { FileStore } from "../store";
import { folderToOffer, folderToPick, folderToRemember } from "./remembered";

const store = {} as FileStore;
const ready = {
  status: "ready" as const,
  store,
  folder: { name: "Practice Lab", parent: "Documents" },
};
const kept = {
  name: "Practice Lab",
  parent: "Documents",
  sort: "name" as const,
  chosenAt: 5,
};

describe("the account's memory of the My files folder", () => {
  it("saves a newly picked folder, keeping the sort order", () => {
    expect(folderToRemember(ready, null, 9)).toEqual({
      filesFolder: { ...kept, sort: "newest", chosenAt: 9 },
    });
    expect(
      folderToRemember(
        { ...ready, folder: { name: "Practice Lab", parent: "Music" } },
        kept,
        9,
      ),
    ).toEqual({ filesFolder: { ...kept, parent: "Music", chosenAt: 9 } });
  });

  it("writes nothing when the account already has it, or nothing is picked", () => {
    expect(folderToRemember(ready, kept)).toBeNull();
    expect(folderToRemember({ status: "none" }, null)).toBeNull();
    expect(
      folderToRemember({ status: "locked", folder: ready.folder }, null),
    ).toBeNull();
  });

  it("offers the account's folder again only on a browser that has none", () => {
    expect(folderToOffer({ status: "none" }, kept)).toBe(kept);
    expect(folderToOffer({ status: "none" }, null)).toBeNull();
    // Google Drive may be connected meanwhile, or have been.
    expect(folderToOffer({ status: "cloud", store }, kept)).toBe(kept);
    expect(folderToOffer(ready, kept)).toBeNull();
    expect(
      folderToOffer({ status: "unavailable", why: "browser" }, kept),
    ).toBeNull();
  });

  it("points the picker at the folder Practice Lab made its folder in", () => {
    expect(folderToPick(kept)).toBe("Documents");
    expect(folderToPick({ ...kept, parent: "" })).toBe("Practice Lab");
  });

  it("reads old and damaged settings as nothing remembered", () => {
    expect(parseUserSettings({}).filesFolder).toBeNull();
    expect(parseUserSettings({ filesFolder: "x" }).filesFolder).toBeNull();
    expect(
      parseUserSettings({ filesFolder: { name: "A", sort: "odd" } })
        .filesFolder,
    ).toEqual({ name: "A", parent: "", sort: "newest", chosenAt: 0 });
  });
});
