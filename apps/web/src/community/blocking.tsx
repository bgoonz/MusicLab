import { useCallback, useMemo, type ReactNode } from "react";
import { useUserSettings } from "../app/settings/settings";
import { showUndo } from "../app/interaction/undo";
import { FORMER_OWNER_ID } from "../services/community/community";
import { t } from "../i18n";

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
      if (!uid || uid === FORMER_OWNER_ID) return;
      update(({ blockedPeople }) =>
        blockedPeople.some((p) => p.uid === uid)
          ? {}
          : {
              blockedPeople: [
                ...blockedPeople,
                { uid, name: name.slice(0, 80) },
              ].slice(-500),
            },
      );
    },
    [update],
  );
  const unblock = useCallback(
    (uid: string) =>
      update(({ blockedPeople }) => ({
        blockedPeople: blockedPeople.filter((p) => p.uid !== uid),
      })),
    [update],
  );
  return { list, isBlocked, block, unblock };
}

/** Whether a person can be blocked: someone else, and still a member (not a "Former member"). */
export const canBlock = (uid: string | undefined, me: string) =>
  Boolean(uid) && uid !== me && uid !== FORMER_OWNER_ID;

/**
 * Blocks at once and offers Undo (interaction rule 9: one press does it). `dialog` is kept for callers
 * that render it and is always empty now; call `askToBlock` from a button.
 */
export function useBlockPerson(): {
  dialog: ReactNode;
  askToBlock: (uid: string, name: string) => Promise<boolean>;
} {
  const { block, unblock } = useBlocking();
  const askToBlock = useCallback(
    async (uid: string, name: string) => {
      const typed = name.trim();
      block(uid, typed || "this person");
      showUndo({
        message: t(
          "Blocked {who}. You won't see their tools, posts, ratings, reviews or comments; they aren't told. Unblock them any time in Settings.",
          { who: typed || t("this person") },
        ),
        onUndo: () => unblock(uid),
      });
      return true;
    },
    [block, unblock],
  );
  return { dialog: null, askToBlock };
}
