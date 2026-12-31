import { acceptsFile } from "@practice-lab/protocol";
import { byNewest, type FileEntry } from "../store";

/**
 * The files in My files an opener can take, newest first: its `accept` (as an `<input type="file">`
 * says it) matched against each file's name, since a folder on disk keeps no media type. A file of any
 * other kind is never listed.
 */
export function eligibleFiles(
  files: readonly FileEntry[],
  accept: string,
): FileEntry[] {
  return files
    .filter((file) => acceptsFile(accept, { name: file.name }))
    .sort(byNewest);
}
