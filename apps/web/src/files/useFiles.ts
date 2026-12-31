import { useEffect, useState, useSyncExternalStore } from "react";
import { onAnnouncement } from "./saving/announce";
import { filesState, subscribeFiles, type FilesState } from "./storage/location";
import { byNewest, type FileEntry, type FileStore } from "./store";

/** Where My files is on this device (location.ts), kept current. */
export function useFilesState(): FilesState {
  return useSyncExternalStore(subscribeFiles, filesState, filesState);
}

/** `active`, but for at most `ms`: what waits for the network must end, whatever happens to it. */
export function useAtMost(active: boolean, ms: number): boolean {
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setOver(true), ms);
    return () => {
      window.clearTimeout(timer);
      setOver(false);
    };
  }, [active, ms]);
  return active && !over;
}

/**
 * Every file in a store, newest first, read again after a save, after `refresh()`, and when the page
 * comes back into view (the musician may have changed the folder in Finder or the Files app meanwhile).
 * `null` until this store has been read: another folder's files are never shown as this one's.
 */
export function useAllFiles(store: FileStore | null) {
  const [read, setRead] = useState<{
    store: FileStore;
    files: FileEntry[] | null;
    error: unknown;
    /** The cloud's list hadn't arrived yet when these were read. */
    waiting: boolean;
  } | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!store) return;
    let live = true;
    // Asked before the files are, so that an empty My files is never taken for the last word too early.
    const waiting = store.waiting ?? false;
    store.all().then(
      (all) => {
        if (!live) return;
        setRead({
          store,
          files: [...all].sort(byNewest),
          error: null,
          waiting,
        });
      },
      (problem: unknown) => {
        if (!live) return;
        setRead((was) => ({
          store,
          files: was?.store === store ? was.files : null,
          error: problem,
          waiting,
        }));
      },
    );
    return () => {
      live = false;
    };
  }, [store, version]);

  useEffect(() => store?.onChange?.(() => setVersion((v) => v + 1)), [store]);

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

  const current = read?.store === store ? read : null;
  return {
    files: current?.files ?? null,
    error: current?.error ?? null,
    waiting: current?.waiting ?? false,
    refresh: () => setVersion((v) => v + 1),
  };
}
