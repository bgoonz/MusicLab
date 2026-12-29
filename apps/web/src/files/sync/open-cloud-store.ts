import { featureNow } from "../../app/features";
import type { DirectoryStore } from "../directory-store";
import { CloudStore } from "./cloud-store";
import { SyncEngine } from "./sync-engine";
import { folderOwner } from "./folder-owner";
import { hasWebLocks, webLocks } from "./sync-locks";
import type { CloudService } from "./cloud-service";
import { DeviceIndex } from "./sync-index";

/**
 * The one way the app gets a syncing My files. Null while the `filesSync` flag is off (always, in the phone
 * apps) or where the browser has no Web Locks, and My files then stays the store it is given.
 *
 * Step 1 of docs/plans/my-files-sync.md: nothing calls this yet, since there is no real service to pass.
 * Step 2 calls it from location.ts, asks before `engine.begin()`, and starts the rounds.
 */
export function openCloudStore(
  local: DirectoryStore,
  service: CloudService,
  who: { connection: string; device: string },
): CloudStore | null {
  if (!featureNow("filesSync") || !hasWebLocks()) return null;
  const index = new DeviceIndex(who.connection);
  const engine = new SyncEngine({
    local,
    service,
    index,
    owner: folderOwner(local.root),
    locks: webLocks,
    ...who,
  });
  return new CloudStore(local, index, engine);
}
