/**
 * Saving a file in the iOS app: the share sheet (apps/mobile/ios/App/App/SaveFilePlugin.swift), where the
 * musician picks Save to Files, AirDrop or another app. A `blob:` download link does nothing in the app's
 * web view, so services/download.ts sends files here in the app's build. Where the plugin is missing
 * (Android for now) it falls back to the link.
 */
import { registerPlugin } from "@capacitor/core";

interface SaveFilePlugin {
  /** Starts a file sent in pieces: one `append` per piece, then `finish` opens the share sheet. */
  begin(options: { name: string }): Promise<{ id: string }>;
  append(options: { id: string; data: string }): Promise<void>;
  finish(options: { id: string }): Promise<SheetResult>;
  /** Deletes a file whose pieces stopped coming. */
  cancel(options: { id: string }): Promise<void>;
}

interface SheetResult {
  completed: boolean;
  activityType: string;
}

/**
 * Bytes per piece: each is one message over the bridge, base64 (a third bigger), so no message holds a
 * whole long take (M-6 of professionalization pass 3). SaveFilePlugin.swift takes up to 8 MB a piece.
 */
export const CHUNK_BYTES = 2 * 1024 * 1024;
/** The biggest file the app saves (SaveFilePlugin.swift's maxBytes): a long video take. */
export const MAX_BYTES = 512 * 1024 * 1024;

const SaveFile = registerPlugin<SaveFilePlugin>("SaveFile");

/** The blob's bytes in base64, without the `data:…;base64,` prefix. */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(reader.error ?? new Error("The file couldn't be read."));
    reader.onload = () => {
      const url = String(reader.result ?? "");
      resolve(url.slice(url.indexOf(",") + 1));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Opens the share sheet for `blob` under `name`. Resolves true when the musician saved or sent it, false
 * when they closed the sheet. The bytes go in pieces of CHUNK_BYTES. `fallback` runs when the plugin isn't
 * in this app (it rejects with UNIMPLEMENTED). A file over MAX_BYTES, or one the phone couldn't write,
 * rejects with a message to show (services/download.ts shows it).
 */
export async function shareFile(
  name: string,
  blob: Blob,
  fallback: () => void,
  plugin: SaveFilePlugin = SaveFile,
): Promise<boolean> {
  if (blob.size > MAX_BYTES)
    throw Object.assign(
      new Error("That file is too big to save from the app (over 512 MB)."),
      { code: "save/too-big" },
    );
  let id: string;
  try {
    ({ id } = await plugin.begin({ name }));
  } catch (error) {
    if ((error as { code?: string } | null)?.code === "UNIMPLEMENTED") {
      fallback();
      return false;
    }
    throw error;
  }
  try {
    for (let at = 0; at < blob.size; at += CHUNK_BYTES)
      await plugin.append({
        id,
        data: await blobToBase64(blob.slice(at, at + CHUNK_BYTES)),
      });
  } catch (error) {
    void plugin.cancel({ id }).catch(() => {});
    throw error;
  }
  const result = await plugin.finish({ id });
  return result.completed;
}
