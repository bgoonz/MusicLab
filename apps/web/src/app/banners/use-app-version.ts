import { useEffect, useState } from "react";
import { IS_NATIVE } from "../../platform";
import type { AppInfo } from "../../native/app-info";

/**
 * The installed app's version and build (App.getInfo, native/app-info.ts, shared with the version check),
 * or null: always on the website, and in the app until it has answered or when it can't say. The website's
 * build replaces native/app-info.ts with an empty module (vite.config.ts).
 */
export function useAppVersion(): AppInfo | null {
  const [info, setInfo] = useState<AppInfo | null>(null);
  useEffect(() => {
    if (!IS_NATIVE) return;
    let live = true;
    void import("../../native/app-info")
      .then(({ appInfo }) => appInfo())
      .then((found) => {
        if (live) setInfo(found);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return info;
}
