import type { FileEntry, FileStore } from "../store";

/** A file in My files as a File the opener reads like one from the browser's chooser. */
export async function readEntry(
  store: FileStore,
  entry: FileEntry,
): Promise<File> {
  const blob = await store.read(entry);
  return new File([blob], entry.name, {
    type: blob.type,
    lastModified: entry.modified,
  });
}
