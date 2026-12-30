import type { Connect } from "../storage/location";
import type { FileEntry } from "../store";

/**
 * What a save tells the musician (SavedToast.tsx): where the file went, that a folder couldn't take it, or,
 * once, that a folder or Google Drive can keep downloads organized. Kept apart from the stores so `services/files/download.ts`
 * and the toast share it without loading either.
 */
export type Announcement =
  | { type: "saved"; file: FileEntry; backing: "app" | "folder"; label: string }
  | { type: "failed"; name: string; reason: string }
  | { type: "tip"; name: string }
  /** Just signed in with Google: Google Drive can be connected in one press. */
  | { type: "drive"; connect: Connect; notNow: () => void }
  /** Downloaded, by someone who can connect a cloud and never has: the file goes along when they do. */
  | {
      type: "offer";
      name: string;
      /** What can be connected. Each opens in a tab of its own, so the tool stays as it is. */
      places: readonly Connect[];
      notNow: () => void;
      /** It went from the screen, however. */
      closed: () => void;
    }
  /** Signed out, and files stay in this browser: they may be the last copies, so removing them is only offered. */
  | {
      type: "left";
      title: string;
      detail: string;
      /** How many went. */
      remove: () => Promise<number>;
      /** Calls `close` once somebody signs in. Returns how to stop listening. */
      untilSignedIn: (close: () => void) => () => void;
    };

const listeners = new Set<(announcement: Announcement) => void>();

export function announce(announcement: Announcement) {
  for (const listener of listeners) listener(announcement);
}

export function onAnnouncement(
  listener: (announcement: Announcement) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The address of My files open at a folder, with one file picked out. */
export function filesHref(path: readonly string[] = [], file?: string): string {
  const query = new URLSearchParams();
  if (path.length) query.set("in", path.join("/"));
  if (file) query.set("file", file);
  const text = query.toString();
  return text ? `/files?${text}` : "/files";
}
