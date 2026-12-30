import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { useServices } from "../app/services";
import { afterStartup } from "../services/after-startup";
import { CONNECT_PATH } from "./drive-return";
import { wantsDrive } from "./flags";
import type { DriveFiles } from "./sync/drive-files";

/**
 * Keeps My files' Google Drive or Dropbox (sync/drive-files.ts) in step with who is signed in. Its code loads for a
 * signed-in account, or while this browser may still hold files of one; never in the Android app. Draws nothing.
 */
export function FilesSync() {
  const { auth, user } = useServices();
  const [files, setFiles] = useState<DriveFiles | null>(null);
  const { pathname } = useLocation();
  const wanted = wantsDrive({
    guest: user.isGuest,
    connecting: pathname === CONNECT_PATH,
  });
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    let stop = () => {};
    const cancel = afterStartup(() => {
      void import("./sync/drive-files")
        .then(({ driveFiles }) => {
          if (!live) return;
          stop = driveFiles.watch();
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
  /** Said once a page: signing out starts the page again, or says it itself (account-cache.ts). */
  const said = useRef(false);
  const uid = user.isGuest ? null : user.id;
  useEffect(() => {
    if (uid === null && auth.isReady()) guest.current = true;
    // The code may only start loading now: that they have just signed in is still true once it is here.
    if (!files) return;
    const fresh = guest.current && uid !== null;
    if (fresh) guest.current = false;
    let live = true;
    void auth.ready.then(() => {
      if (!live) return;
      const account = uid ? { id: uid, idToken: () => auth.idToken() } : null;
      files
        .follow(account, fresh)
        .then(() => {
          if (!said.current) files.sayWhatStayed();
          said.current = true;
        })
        .catch(() => {});
    });
    return () => {
      live = false;
    };
  }, [files, auth, uid]);
  return null;
}
