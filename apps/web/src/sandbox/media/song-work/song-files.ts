import { EXPORT_TYPES, STEMS, STEM_PARTS } from "@practice-lab/protocol";
import { savesToMyFiles } from "../../../files/flags";
import type { SaveHint } from "../../../files/layout";
import { saveToMyFiles } from "../../../files/saving/save";
import { zipBlobs } from "../../../library/export/zip";
import { IS_NATIVE } from "../../../platform";
import { cutName } from "../../../services/files/cut-name";
import { downloadBlob, downloadCopy } from "../../../services/files/download";
import {
  hasFineStems,
  loadStems,
  separationOf,
  stemFile,
  type StemSet,
} from "../stems/stems";
import type { Work } from "./song-work";

/**
 * What a finished song is saved as: each part it was separated into, as Stems saves them, and the full score as
 * MusicXML, which Score Player and every notation program open.
 */
export interface SongFile {
  name: string;
  blob: Blob;
  hint: SaveHint;
}

const SUB = "Song Studio";

/** The song's name without its ending, safe as a file's name. */
export const songTitle = (name: string) =>
  cutName(
    name
      .replace(/\.[a-z0-9]{2,5}$/i, "")
      .replace(/[\u0000-\u001f<>:"/\\|?*]+/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
    80,
  ) || "Song";

export async function songFiles(
  song: { name: string; score: string | null },
  parts: StemSet | null,
): Promise<SongFile[]> {
  const files: SongFile[] = [];
  // Guitar, piano and the rest are "other" in pieces: never both.
  const names = !parts
    ? []
    : hasFineStems(parts)
      ? STEM_PARTS.filter((part) => part !== "other")
      : STEMS;
  for (const part of names)
    files.push({
      ...(await stemFile(song.name, part, parts![part]!)),
      hint: { folder: "recordings", sub: SUB },
    });
  // Last: the note after a save says where this one went.
  if (song.score)
    files.push({
      name: `${songTitle(song.name)}.musicxml`,
      blob: new Blob([song.score], { type: EXPORT_TYPES.musicxml.mime }),
      hint: { folder: "sheet-music", sub: SUB },
    });
  return files;
}

/** Whether one press puts them in My files, wherever it keeps them; if not, they are downloaded. */
export const toMyFiles = () => IS_NATIVE || savesToMyFiles();

/** Saves a finished song. What My files can't take is downloaded instead, several files as one zip. */
export async function saveSong({ kept }: Work): Promise<void> {
  const parts = kept.separated
    ? ((await separationOf(kept.key)?.catch(() => null)) ??
      (await loadStems(kept.key)))
    : null;
  let left = await songFiles(kept, parts);
  if (toMyFiles()) {
    const refused: SongFile[] = [];
    for (const [i, file] of left.entries()) {
      const last = i === left.length - 1;
      const saved = await saveToMyFiles(
        file.name,
        file.blob,
        file.hint,
        IS_NATIVE,
        !last,
      ).catch(() => null);
      if (!saved) refused.push(file);
    }
    if (!refused.length) return;
    left = refused;
  }
  const one =
    left.length === 1
      ? left[0]!
      : {
          name: `${songTitle(kept.name)}.zip`,
          blob: await zipBlobs(
            left.map(({ name, blob }) => ({ path: name, blob })),
          ),
          hint: { folder: "recordings", sub: SUB } as const,
        };
  // On the website never back into the folder that just refused it.
  if (toMyFiles() && !IS_NATIVE) downloadCopy(one.name, one.blob);
  else downloadBlob(one.name, one.blob, { hint: one.hint });
}
