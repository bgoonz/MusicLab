import { t, tn } from "../../i18n";
import type { AccountCacheSteps } from "../../services/account/account-cache";
import { mayHoldDriveFiles } from "../flags";
import type { DriveFiles } from "../sync/drive-files";

/**
 * What signing out and deleting an account do with My files' copy in this browser (sync/drive-files.ts). Where
 * Google Drive was never on, nothing at all: its code isn't even loaded (account-files.test.ts holds this
 * against what the site did before).
 */
type Load = () => Promise<
  Pick<
    DriveFiles,
    "send" | "follow" | "forget" | "unsent" | "endKey" | "sayWhatStayed"
  >
>;

const loadDrive: Load = () =>
  import("../sync/drive-files").then((module) => module.driveFiles);

/** Signing out doesn't wait longer than this for code that doesn't come. */
export const LOAD_LIMIT_MS = 5_000;

async function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("My files' sync code didn't load")),
          LOAD_LIMIT_MS,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function accountFiles(
  load: Load = loadDrive,
): NonNullable<AccountCacheSteps["files"]> {
  return {
    send: async () => {
      if (mayHoldDriveFiles()) await (await inTime(load())).send();
    },
    leave: async (deleted) => {
      if (!mayHoldDriveFiles()) return;
      const files = await inTime(load());
      await (deleted ? files.forget(deleted) : files.follow(null));
    },
    say: async () => {
      if (mayHoldDriveFiles()) (await inTime(load())).sayWhatStayed();
    },
  };
}

/**
 * Why the account can't be deleted yet, in words: music that is nowhere else must not go with it by surprise.
 * Null when nothing stands in the way.
 */
export async function whyNotDelete(
  load: Load = loadDrive,
): Promise<{ message: string; openFiles: boolean } | null> {
  if (!mayHoldDriveFiles()) return null;
  let unsent: number;
  try {
    unsent = await (await inTime(load())).unsent();
  } catch {
    return {
      message: t(
        "Your account wasn't deleted: we couldn't check for files that are only in this browser. Reload the page and try again.",
      ),
      openFiles: false,
    };
  }
  if (!unsent) return null;
  return {
    message: tn(
      unsent,
      "{count} file is only in this browser, not in your cloud storage. Download or delete it in My files first, then delete your account.",
      "{count} files are only in this browser, not in your cloud storage. Download or delete them in My files first, then delete your account.",
    ),
    openFiles: true,
  };
}

/**
 * A step of deleting the account: the key to its Google Drive goes first, and when that fails the account stays, so
 * that it can be tried again. `on`: Drive can be connected now, maybe on another device, so this browser may not
 * know. Otherwise the Worker still drops a key it holds, in the background, with the refund.
 */
export async function endDriveKey(
  on: boolean,
  load: Load = loadDrive,
): Promise<void> {
  if (!on && !mayHoldDriveFiles()) return;
  await (await inTime(load())).endKey();
}
