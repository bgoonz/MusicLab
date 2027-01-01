// Work that `npm run land` put on main and that isn't live yet: `land-pending.json` in the shared folder
// (scripts/machine/shared-dir.mjs). land.mjs writes it just before it moves main, deploy.mjs takes each part off as it
// goes live, and the next landing deploys whatever is left. Without it, a landing that was interrupted after
// main moved, or whose deploy failed, looked finished to the next one ("nothing to land") with nothing live.
import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * @typedef {{ commit: string, parts: string[], what: string, notes: string[], row: boolean, before?: Pending }} Pending
 *   commit: the landing's commit; row: its rollback row is written; before: what was already waiting, which
 *   still counts if the landing stopped before main moved
 */

/** @param {string} shared */
const fileIn = (shared) => join(shared, "land-pending.json");

/**
 * What is on main and not live, or null.
 * @param {string} shared @param {(commit: string) => boolean} onMain whether main holds a commit
 * @returns {Pending | null}
 */
export function readPending(shared, onMain) {
  /** @type {Pending | null} */
  let pending = null;
  try {
    pending = JSON.parse(readFileSync(fileIn(shared), "utf8"));
  } catch {
    return null;
  }
  while (pending && !onMain(pending.commit)) pending = pending.before ?? null;
  if (pending) delete pending.before; // it's on main, and so is what was waiting before it
  return pending;
}

/** Null, or no parts left, removes the record. @param {string} shared @param {Pending | null} pending */
export function writePending(shared, pending) {
  const file = fileIn(shared);
  if (!pending?.parts.length) return rmSync(file, { force: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(pending) + "\n");
  renameSync(tmp, file);
}

/**
 * A part just went live from a commit: it waits no longer, if that commit holds the waiting work.
 * @param {string} shared @param {string} part @param {(commit: string) => boolean} deployed whether the commit
 *   that went live holds a commit
 */
export function partIsLive(shared, part, deployed) {
  const pending = readPending(shared, () => true);
  if (!pending || !deployed(pending.commit)) return;
  const parts = pending.parts.filter((p) => p !== part);
  writePending(shared, { ...pending, parts });
}
