import type { DirectoryStore } from "../directory-store";
import { driveHere } from "../flags";
import { CloudStore } from "./cloud-store";
import { SyncEngine } from "./sync-engine";
import { folderOwner } from "./folder-owner";
import { hasWebLocks, webLocks } from "./sync-locks";
import type { CloudService } from "./cloud-service";
import { DeviceIndex } from "./sync-index";

/**
 * The one way the app gets a syncing My files. Null in the phone apps (`driveHere`)
 * and where the browser has no Web Locks, and My files then stays the store it is given.
 *
 * Called by drive-files.ts, which asks before `engine.begin()` where that is needed, and starts the rounds. Each
 * place has records of its own, so a tab with the picked folder and one with the browser's own never disagree.
 */
export function openCloudStore(
  local: DirectoryStore,
  service: CloudService,
  who: { connection: string; device: string; place: "folder" | "browser" },
): CloudStore | null {
  if (!driveHere() || !hasWebLocks()) return null;
  const index = new DeviceIndex(`${who.connection}:${who.place}`);
  const engine = new SyncEngine({
    local,
    service,
    index,
    owner: folderOwner(local.root),
    locks: webLocks,
    connection: who.connection,
    device: who.device,
  });
  return new CloudStore(local, index, engine);
}
