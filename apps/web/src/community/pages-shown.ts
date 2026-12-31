/**
 * How many pages of cards "Show more" has opened, kept with this visit in the browser's history, so Back from
 * a tool shows as many again. A new search or filter replaces that entry (the router), which starts it at one.
 */
const FIELD = "communityPages";

export function pagesShown(): number {
  const state = window.history.state as Record<string, unknown> | null;
  const kept = state?.[FIELD];
  return typeof kept === "number" && kept > 1 ? kept : 1;
}

export function keepPagesShown(pages: number) {
  window.history.replaceState(
    { ...(window.history.state as object | null), [FIELD]: pages },
    "",
  );
}
