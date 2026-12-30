import { featureKnown, useFeature } from "../app/features";
import { IS_NATIVE } from "../platform";
import { currentPlatform } from "../sandbox/offline-sandbox";

/**
 * Whether My files may ask the Worker about syncing. On the website that is the `filesSync` flag; null while the
 * flags haven't come. The iPhone app has no flags, so its build always asks, and the Worker's CLOUD_SYNC and
 * CLOUD_SYNC_DROPBOX decide: without "ios" in them, My files in the app stays as it was. Android waits for a
 * sign-in of its own (docs/plans/my-files-sync.md, step 3b).
 */
const inApp = () => IS_NATIVE && currentPlatform() === "ios";

export function syncKnown(): boolean | null {
  return inApp() || featureKnown("filesSync");
}

export function useSyncOn(): boolean {
  const flag = useFeature("filesSync");
  return inApp() || flag;
}

/** Uploads from this size say to keep the app open: iOS stops a page soon after the app is left. */
export const KEEP_OPEN_BYTES = 50 * 1024 * 1024;
