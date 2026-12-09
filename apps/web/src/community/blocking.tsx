import { useCallback, useMemo, type ReactNode } from "react";
import { useUserSettings } from "../app/settings";
import { useConfirm } from "../app/ConfirmDialog";
import { FORMER_OWNER_ID } from "../services/community";

/**
 * Blocking people in the Community (App Review 1.2 and 4.7.1: "the ability to block abusive users").
 * A blocked person's tools, posts, ratings, reviews and comments are hidden from whoever blocked them:
 * on this device for a guest, in the account when signed in (the blockedPeople setting). Nothing changes
 * for anyone else, and the blocked person isn't told. Unblock under Settings → Community.
 */
export function useBlocking() {
  const { settings, update } = useUserSettings();
  const list = settings.blockedPeople;
  const ids = useMemo(() => new Set(list.map((p) => p.uid)), [list]);
  const isBlocked = useCallback(
    (uid: string | undefined | null) => Boolean(uid && ids.has(uid)),
    [ids],
  );
  const block = useCallback(
    (uid: string, name: string) => {
      if (!uid || uid === FORMER_OWNER_ID || ids.has(uid)) return;
      update({
        blockedPeople: [...list, { uid, name: name.slice(0, 80) }].slice(-500),
      });
    },
    [ids, list, update],
  );
  const unblock = useCallback(
    (uid: string) =>
      update({ blockedPeople: list.filter((p) => p.uid !== uid) }),
    [list, update],
  );
  return { list, isBlocked, block, unblock };
}

/** Whether a person can be blocked: someone else, and still a member (not a "Former member"). */
export const canBlock = (uid: string | undefined, me: string) =>
  Boolean(uid) && uid !== me && uid !== FORMER_OWNER_ID;

/** Asks "Block Alex?" first, then blocks. Render `dialog`; call `askToBlock` from a button. */
export function useBlockPerson(): {
  dialog: ReactNode;
  askToBlock: (uid: string, name: string) => Promise<boolean>;
} {
  const { block } = useBlocking();
  const { confirm, dialog } = useConfirm();
  const askToBlock = useCallback(
    async (uid: string, name: string) => {
      const who = name.trim() || "this person";
      const ok = await confirm({
        title: `Block ${who}?`,
        body: (
          <p>
            You won't see their tools, posts, ratings, reviews or comments in
            the Community. They aren't told. You can unblock them in Settings.
          </p>
        ),
        action: "Block",
      });
      if (ok) block(uid, who);
      return ok;
    },
    [block, confirm],
  );
  return { dialog, askToBlock };
}
