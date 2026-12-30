import {
  EXPORT_TYPES,
  formatFileSize,
  type ExportFile,
  type ExportType,
} from "@practice-lab/protocol";
import type { TopFolder } from "../files/layout";
import { downloadBlob } from "../services/files/download";

/**
 * lab.export on the app's side: the confirmation a musician sees before a tool's file is saved, and
 * the download itself. The controller has already checked the file (protocol/export.ts).
 */

/** What the save dialog says: the file's name in the title, and who is asking for what. */
export function exportPrompt(file: ExportFile, toolTitle: string) {
  return {
    title: `Save ${file.name}?`,
    body: `“${toolTitle}” wants to save a ${EXPORT_TYPES[file.type].label} (${formatFileSize(file.bytes.byteLength)}) to your device.`,
    action: "Save",
  };
}

/** The same question for one separated part of a song (lab.media.saveStem) from a tool the app didn't write. */
export function stemSavePrompt(name: string, bytes: number, toolTitle: string) {
  return {
    title: `Save ${name}?`,
    body: `“${toolTitle}” wants to save an audio file (${formatFileSize(bytes)}) to your device.`,
    action: "Save",
  };
}

/**
 * After the musician cancels, the tool can't ask again for this long, so it can't nag in a loop. Each
 * Cancel in a row doubles the wait, up to EXPORT_MAX_COOLDOWN_MS; a Save resets it.
 */
export const EXPORT_COOLDOWN_MS = 2_000;
export const EXPORT_MAX_COOLDOWN_MS = 60_000;

/**
 * Ask, then download only on Save. One question at a time is the controller's job; this adds the
 * pause after Cancel. `alive` says whether the tool that asked is still open when the answer comes.
 *
 * One press does it (rule 9 of docs/interaction-standard.md): `onePress` says the request came from the
 * musician's press in one of the app's own templates, whose Save button already said what it saves, so
 * the file is saved at once with no question. Any other tool (community, AI-built or edited, whose
 * press could have been on any button) still gets the app's own Save button: that is the one press.
 */
export function createExportGate(options: {
  confirm: (file: ExportFile) => Promise<boolean>;
  download: (file: ExportFile) => void;
  alive?: () => boolean;
  now?: () => number;
}) {
  const now = options.now ?? (() => performance.now());
  let cancelledAt = -Infinity;
  let declines = 0;
  return async (file: ExportFile, onePress = false): Promise<boolean> => {
    if (onePress) {
      if (options.alive && !options.alive()) return false;
      declines = 0;
      options.download(file);
      return true;
    }
    const wait = Math.min(
      EXPORT_MAX_COOLDOWN_MS,
      EXPORT_COOLDOWN_MS * 2 ** Math.max(0, declines - 1),
    );
    if (now() - cancelledAt < wait) return false;
    const ok = await options.confirm(file);
    if (options.alive && !options.alive()) return false;
    if (!ok) {
      cancelledAt = now();
      declines += 1;
      return false;
    }
    declines = 0;
    options.download(file);
    return true;
  };
}

/** The folder of My files each type a tool may save goes in, inside a folder named after the tool. */
const EXPORT_FOLDERS: Record<ExportType, TopFolder> = {
  midi: "sheet-music",
  musicxml: "sheet-music",
  abc: "sheet-music",
  svg: "sheet-music",
  png: "sheet-music",
  pdf: "sheet-music",
  csv: "notes",
  txt: "notes",
  wav: "recordings",
};

/**
 * Save a file from the app's own page (the sandbox can't): into My files' folder for its type, inside a
 * folder named after the tool, or the download it always was (services/files/download.ts).
 */
export function downloadFile(
  file: ExportFile,
  options: {
    tool?: string;
    doc?: Document;
    release?: (url: string) => void;
  } = {},
) {
  // A copy, so the Blob owns plain memory (the bytes may be a view on a larger buffer).
  downloadBlob(file.name, new Blob([file.bytes.slice()], { type: file.mime }), {
    hint: { folder: EXPORT_FOLDERS[file.type], sub: options.tool },
    ...(options.doc ? { doc: options.doc } : {}),
    ...(options.release ? { release: options.release } : {}),
  });
}
