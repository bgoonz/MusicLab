import { isPublishedToolAvailable } from "../../../../templates/feature-flags";
import type { CommunityRepository } from "../services/community/community";

/**
 * Which of a person's tools are in the Community, read once for a whole list of cards (S-9 of
 * professionalization pass 3): Your tools used to read one Community entry per card. One query by
 * owner answers them all; the answer is kept for a short while and dropped when a card publishes or
 * changes its picture. It carries each entry's drawing, so a published tool shows one picture everywhere.
 */

/** How long one answer serves the cards that mount after it (a page, the next page). */
export const PUBLISHED_IDS_FOR_MS = 30_000;

interface Held {
  at: number;
  ids: Promise<Map<string, string | undefined>>;
}

const held = new WeakMap<CommunityRepository, Map<string, Held>>();

/** The ids of the entries `uid` published, each with its drawing, shared by every card asking within PUBLISHED_IDS_FOR_MS. */
export function publishedIds(
  community: CommunityRepository,
  uid: string,
  now = Date.now(),
): Promise<Map<string, string | undefined>> {
  let byOwner = held.get(community);
  if (!byOwner) held.set(community, (byOwner = new Map()));
  const kept = byOwner.get(uid);
  if (kept && now - kept.at < PUBLISHED_IDS_FOR_MS) return kept.ids;
  const ids = community.listBy(uid).then(
    (entries) =>
      new Map(
        entries
          // As community.get: an entry held back by a feature flag reads as not there.
          .filter((entry) => isPublishedToolAvailable(entry.id))
          .map((entry) => [entry.id, entry.drawing]),
      ),
  );
  const entry = { at: now, ids };
  byOwner.set(uid, entry);
  // A failed read isn't kept: the next card asks again.
  ids.catch(() => {
    if (byOwner.get(uid) === entry) byOwner.delete(uid);
  });
  return ids;
}

/** Forget the answer for `uid` (after publishing, unpublishing or a new picture). */
export function forgetPublishedIds(
  community: CommunityRepository,
  uid: string,
) {
  held.get(community)?.delete(uid);
}
