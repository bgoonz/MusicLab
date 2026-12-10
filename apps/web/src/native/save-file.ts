/**
 * Saving a file in the iOS app: the share sheet (apps/mobile/ios/App/App/SaveFilePlugin.swift), where the
 * musician picks Save to Files, AirDrop or another app. A `blob:` download link does nothing in the app's
 * web view, so services/download.ts sends files here in the app's build. Where the plugin is missing
 * (Android for now) it falls back to the link.
 */
import { registerPlugin } from "@capacitor/core";

interface SaveFilePlugin {
  share(options: {
    name: string;
    data: string;
  }): Promise<{ completed: boolean; activityType: string }>;
}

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
 * when they closed the sheet. `fallback` runs when the plugin isn't in this app (it rejects with
 * UNIMPLEMENTED).
 */
export async function shareFile(
  name: string,
  blob: Blob,
  fallback: () => void,
  plugin: SaveFilePlugin = SaveFile,
): Promise<boolean> {
  try {
    const result = await plugin.share({
      name,
      data: await blobToBase64(blob),
    });
    return result.completed;
  } catch (error) {
    if ((error as { code?: string } | null)?.code === "UNIMPLEMENTED") {
      fallback();
      return false;
    }
    throw error;
  }
}
