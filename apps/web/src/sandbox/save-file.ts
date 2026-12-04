import { EXPORT_TYPES, formatFileSize, type ExportFile } from "@practice-lab/protocol";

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

/**
 * After the musician cancels, the tool can't ask again for this long, so it can't nag in a loop. Each
 * Cancel in a row doubles the wait, up to EXPORT_MAX_COOLDOWN_MS; a Save resets it.
 */
export const EXPORT_COOLDOWN_MS = 2_000;
export const EXPORT_MAX_COOLDOWN_MS = 60_000;

/**
 * Ask, then download only on Save. One question at a time is the controller's job; this adds the
 * pause after Cancel. `alive` says whether the tool that asked is still open when the answer comes.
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
  return async (file: ExportFile): Promise<boolean> => {
    const wait = Math.min(EXPORT_MAX_COOLDOWN_MS, EXPORT_COOLDOWN_MS * 2 ** Math.max(0, declines - 1));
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

/**
 * Download a file from the app's own page (the sandbox can't). The link's URL is kept for a while
 * before it's released: Safari starts the download after the click returns.
 */
export function downloadFile(file: ExportFile, doc: Document = document, release: (url: string) => void = (url) => window.setTimeout(() => URL.revokeObjectURL(url), 60_000)) {
  // A copy, so the Blob owns plain memory (the bytes may be a view on a larger buffer).
  downloadBlob(file.name, new Blob([file.bytes.slice()], { type: file.mime }), doc, release);
}

/** Download a Blob the app holds (a take) under a name the app chose. */
export function downloadBlob(name: string, blob: Blob, doc: Document = document, release: (url: string) => void = (url) => window.setTimeout(() => URL.revokeObjectURL(url), 60_000)) {
  const url = URL.createObjectURL(blob);
  const link = doc.createElement("a");
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  link.style.display = "none";
  doc.body.appendChild(link);
  link.click();
  link.remove();
  release(url);
}
