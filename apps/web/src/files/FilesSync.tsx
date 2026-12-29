import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { useFeature } from "../app/features";
import { useServices } from "../app/services";
import { afterStartup } from "../services/after-startup";
import { CONNECT_PATH } from "./drive-return";
import { cloudFlag } from "./flags";
import type { DriveFiles } from "./sync/drive-files";

/**
 * Keeps My files' Google Drive (sync/drive-files.ts) in step with who is signed in. Its code loads only while the
 * feature is on, or while this browser still holds files from when it was. Draws nothing.
 */
export function FilesSync() {
  const { auth, user } = useServices();
  const on = useFeature("filesSync");
  const [files, setFiles] = useState<DriveFiles | null>(null);
  const { pathname } = useLocation();
  const wanted = on || cloudFlag() !== null || pathname === CONNECT_PATH;
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    let stop = () => {};
    const cancel = afterStartup(() => {
      void import("./sync/drive-files")
        .then(({ driveFiles }) => {
          if (!live) return;
          stop = driveFiles.watch();
          driveFiles.sayWhatStayed();
          setFiles(driveFiles);
        })
        .catch(() => {});
    });
    return () => {
      live = false;
      cancel();
      stop();
    };
  }, [wanted]);

  /** A guest was here, on this page: the next account has just signed in. */
  const guest = useRef(false);
  const uid = user.isGuest ? null : user.id;
  useEffect(() => {
    const fresh = guest.current && uid !== null;
    if (auth.isReady()) guest.current = uid === null;
    if (!files) return;
    let live = true;
    void auth.ready.then(() => {
      if (!live) return;
      const account = uid ? { id: uid, idToken: () => auth.idToken() } : null;
      files.follow(account, fresh).catch(() => {});
    });
    return () => {
      live = false;
    };
  }, [files, auth, uid]);
  useEffect(() => {
    files?.recheck().catch(() => {});
  }, [files, on]);
  return null;
}
