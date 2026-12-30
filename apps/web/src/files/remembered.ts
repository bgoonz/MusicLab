import type { UserSettings } from "@practice-lab/protocol";
import type { FilesState, FolderName } from "./location";

/**
 * What the account remembers of the website's My files folder (UserSettings.filesFolder).
 *
 * The folder itself (a FileSystemDirectoryHandle) lives only in the browser that picked it, in IndexedDB:
 * no browser lets a page store it on a server or carry it to another browser, and clearing browsing data
 * deletes it. So the account keeps the folder's name, the folder it is in, the sort order and when it was
 * picked, and My files uses them to offer the same folder again in one press.
 */
export type RememberedFolder = NonNullable<UserSettings["filesFolder"]>;

/**
 * The change to save to the account for this state, or null when there is nothing new: a picked folder
 * the account doesn't know yet (picked now, or before this was remembered).
 */
export function folderToRemember(
  state: FilesState,
  remembered: RememberedFolder | null,
  now = Date.now(),
): Pick<UserSettings, "filesFolder"> | null {
  if (state.status !== "ready") return null;
  const { name, parent } = state.folder;
  if (remembered && remembered.name === name && remembered.parent === parent)
    return null;
  return {
    filesFolder: {
      name,
      parent,
      sort: remembered?.sort ?? "newest",
      chosenAt: now,
    },
  };
}

/** "Documents › Practice Lab", or just the folder's name. */
export const folderText = ({ name, parent }: FolderName) =>
  parent ? `${parent} › ${name}` : name;

/** The folder to offer again: one the account had, on a browser that has none, with Google Drive or without. */
export function folderToOffer(
  state: FilesState,
  remembered: RememberedFolder | null,
): RememberedFolder | null {
  return (state.status === "none" || state.status === "cloud") &&
    remembered?.name
    ? remembered
    : null;
}

/** The folder to pick in the picker for it: the one it is in ("Documents"), as Practice Lab makes its folder there. */
export function folderToPick(remembered: RememberedFolder): string {
  return remembered.parent || remembered.name;
}
