import { useEffect, useState, useSyncExternalStore } from "react";
import { onAnnouncement } from "./announce";
import { filesState, subscribeFiles, type FilesState } from "./location";
import { byNewest, type FileEntry, type FileStore } from "./store";

/** Where My files is on this device (location.ts), kept current. */
export function useFilesState(): FilesState {
  return useSyncExternalStore(subscribeFiles, filesState, filesState);
}

/**
 * Every file in a store, newest first, read again after a save, after `refresh()`, and when the page
 * comes back into view (the musician may have changed the folder in Finder or the Files app meanwhile).
 */
export function useAllFiles(store: FileStore | null) {
  const [files, setFiles] = useState<FileEntry[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!store) return;
    let live = true;
    store.all().then(
      (all) => {
        if (!live) return;
        setFiles([...all].sort(byNewest));
        setError(null);
      },
      (problem: unknown) => {
        if (live) setError(problem);
      },
    );
    return () => {
      live = false;
    };
  }, [store, version]);

  useEffect(() => {
    const again = () => setVersion((v) => v + 1);
    const offSaved = onAnnouncement((note) => {
      if (note.type === "saved") again();
    });
    const onShow = () => {
      if (document.visibilityState === "visible") again();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      offSaved();
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);

  return { files, error, refresh: () => setVersion((v) => v + 1) };
}
