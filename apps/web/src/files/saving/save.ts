import { announce } from "./announce";
import { placeFile, type SaveHint } from "../layout";
import { storeForSave } from "../storage/location";
import type { FileEntry } from "../store";

/**
 * A save into My files (docs/plans/product/my-files.md), for `services/files/download.ts`: the file goes in its folder
 * (layout.ts) and the toast says where. Null when My files can't take it here (no folder picked, the
 * browser can't, an older app build), and the caller saves it the old way.
 */
export async function saveToMyFiles(
  name: string,
  blob: Blob,
  hint: SaveHint | undefined,
  native: boolean,
  /** One of several saved together: only the last of them says where they went. */
  quiet = false,
): Promise<FileEntry | null> {
  const store = await storeForSave(native);
  if (!store) return null;
  const { folder, name: placed } = placeFile(name, blob.type, hint);
  const file = await store.save(folder, placed, blob);
  if (!quiet)
    announce({
      type: "saved",
      file,
      backing: store.backing,
      label: store.label,
    });
  return file;
}
