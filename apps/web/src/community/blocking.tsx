import type { UserSettings } from "@practice-lab/protocol";
import { useCallback, useMemo, type ReactNode } from "react";
import { useServices } from "../app/services";
import { useUserSettings } from "../app/settings/settings";
import { showUndo } from "../app/interaction/undo-and-retry/undo";
import { FORMER_OWNER_ID } from "../services/community/community";
import { readInTime } from "../services/firestore/queued-write";
import { t } from "../i18n";

/** The list is written whole, so it is read again first; no longer than this, as a block has to work at once. */
const READ_MS = 2_000;
type BlockedPeople = UserSettings["blockedPeople"];

/**
 * Blocking people in the Community (App Review 1.2 and 4.7.1: "the ability to block abusive users").
 * A blocked person's tools, posts, ratings, reviews and comments are hidden from whoever blocked them:
 * on this device for a guest, in the account when signed in (the blockedPeople setting). Nothing changes
 * for anyone else, and the blocked person isn't told. Unblock under Settings → Community.
 */
export function useBlocking() {
  const { settings: repository } = useServices();
  const { settings, update } = useUserSettings();
  const list = settings.blockedPeople;
  const ids = useMemo(() => new Set(list.map((p) => p.uid)), [list]);
  const isBlocked = useCallback(
    (uid: string | undefined | null) => Boolean(uid && ids.has(uid)),
    [ids],
  );
  /**
   * Change the list as it is by now: settings are read once a page, so someone blocked in another tab or on another
   * device since is on the stored list only.
   */
  const change = useCallback(
    async (next: (list: BlockedPeople) => BlockedPeople) => {
      const stored = await readInTime(repository.load(), READ_MS).answer;
      update(({ blockedPeople }) => {
        const here = new Set(blockedPeople.map((p) => p.uid));
        const elsewhere = stored?.blockedPeople.filter((p) => !here.has(p.uid));
        return {
          blockedPeople: next([...(elsewhere ?? []), ...blockedPeople]),
        };
      });
    },
    [repository, update],
  );
  const block = useCallback(
    async (uid: string, name: string) => {
      if (!uid || uid === FORMER_OWNER_ID) return;
      await change((people) =>
        people.some((p) => p.uid === uid)
          ? people
          : [...people, { uid, name: name.slice(0, 80) }].slice(-500),
      );
    },
    [change],
  );
  const unblock = useCallback(
    (uid: string) => change((people) => people.filter((p) => p.uid !== uid)),
    [change],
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
      await block(uid, typed || "this person");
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
