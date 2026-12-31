import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { useServices } from "../../app/services";
import { afterStartup } from "../../services/after-startup";
import { CONNECT_PATH } from "./drive-return";
import { wantsDrive } from "../flags";
import { JustSignedIn } from "./just-signed-in";
import type { DriveFiles } from "../sync/drive-files";

/**
 * Keeps My files' Google Drive or Dropbox (sync/drive-files.ts) in step with who is signed in. Its code loads for a
 * signed-in account, or while this browser may still hold files of one; never in the Android app. Draws nothing.
 */
export function FilesSync() {
  const { auth, user } = useServices();
  const [files, setFiles] = useState<DriveFiles | null>(null);
  /** Counts the tries to load the code. */
  const [tries, setTries] = useState(0);
  const { pathname } = useLocation();
  const wanted = wantsDrive({
    guest: user.isGuest,
    connecting: pathname === CONNECT_PATH,
  });
  // On My files the list is what they wait for; anywhere else it can wait until the page is done.
  const atOnce = pathname === "/files" || pathname === CONNECT_PATH;
  useEffect(() => {
    if (!wanted || files) return;
    let live = true;
    const again = () => setTries((n) => n + 1);
    const load = () =>
      void import("../sync/drive-files")
        .then(({ driveFiles }) => {
          if (live) setFiles(driveFiles);
        })
        .catch(async () => {
          if (!live) return;
          window.addEventListener("online", again);
          // My files says that it couldn't look, and asks again from there.
          const { setCloudFiles } = await import("../storage/location");
          if (live)
            setCloudFiles({
              connect: [],
              refused: false,
              unsure: again,
              sync: null,
              inBrowser: null,
              over: null,
              earlier: null,
            });
        })
        .catch(() => {});
    const cancel = atOnce ? load() : afterStartup(load);
    return () => {
      live = false;
      window.removeEventListener("online", again);
      cancel?.();
    };
  }, [wanted, atOnce, files, tries]);
  useEffect(() => (wanted ? files?.watch() : undefined), [wanted, files]);

  const [signIns] = useState(() => new JustSignedIn());
  /** Said once a page: signing out starts the page again, or says it itself (account-cache.ts). */
  const said = useRef(false);
  const uid = user.isGuest ? null : user.id;
  useEffect(() => {
    signIns.see(uid, auth.isReady());
    if (!files) return;
    const fresh = signIns.take(uid);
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
  }, [files, auth, uid, signIns]);
  return null;
}
