import type { ServiceId } from "../cloud-name";
import type { FileStore } from "../store";
import { syncKnown } from "../sync-on";
import { CloudStore } from "./cloud-store";
import { SyncEngine, type Network } from "./sync-engine";
import type { FolderOwner } from "./folder-owner";
import { hasWebLocks, webLocks } from "./sync-locks";
import type { CloudService } from "./cloud-service";
import { DeviceIndex } from "./sync-index";

/**
 * The one way the app gets a syncing My files. Null while syncing is off (../sync-on.ts) or where the browser has no Web Locks, and My files then stays the store it is given.
 *
 * Called by drive-files.ts, which asks before `engine.begin()` where that is needed, and starts the rounds. Each
 * place has records of its own, so a tab with the picked folder and one with the browser's own never disagree.
 */
export function openCloudStore(
  local: FileStore,
  cloud: CloudService,
  who: {
    connection: string;
    device: string;
    place: "folder" | "browser";
    owner: FolderOwner;
    service: ServiceId;
    network?: Network;
  },
): CloudStore | null {
  if (syncKnown() === false || !hasWebLocks()) return null;
  const index = new DeviceIndex(`${who.connection}:${who.place}`);
  const engine = new SyncEngine({
    local,
    service: cloud,
    index,
    owner: who.owner,
    locks: webLocks,
    connection: who.connection,
    device: who.device,
    network: who.network,
  });
  return new CloudStore(local, index, engine, who.service);
}
