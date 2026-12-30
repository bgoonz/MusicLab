import { useEffect, useState, useSyncExternalStore } from "react";
import { IS_NATIVE } from "../platform";
import { canPickFolder, cloudFlag, subscribeCloudFlag } from "./flags";

/**
 * Whether My files can work here, for its entries (the sidebar, Library's row, Settings' row): the website in
 * a browser that can keep a folder (Chrome and Edge) or where Google Drive is connected or offered, or an app build with FileLibraryPlugin. Elsewhere
 * (Safari, Firefox, an app build without the plugin) there is no entry: saves stay
 * downloads or the share sheet, as before. In the app the answer comes a moment later, so the website's
 * bundle never loads @capacitor/core.
 */
export function useMyFilesHere(native = IS_NATIVE): boolean {
  const [here, setHere] = useState(() => !native && canPickFolder(false));
  const cloud = useSyncExternalStore(subscribeCloudFlag, cloudFlag, () => null);
  useEffect(() => {
    if (!native) return;
    let live = true;
    void import("./storage/native-store")
      .then(({ hasFileLibrary }) => {
        if (live) setHere(hasFileLibrary());
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [native]);
  return here || (!native && cloud !== null);
}
