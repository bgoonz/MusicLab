/**
 * Which built-in templates admins have hidden or deleted on the live site, with no deploy
 * (docs/code-architecture/07-data-model.md, "Template catalog status"). Shared by the app, the Worker
 * (the AI builder's template list) and the build (sitemap), so all three read it the same way.
 *
 * Stored in Firestore at templateCatalog/status: { hidden: string[], deleted: string[], updatedAt }.
 * Anyone can read it; only admins can write it (firestore.rules).
 *
 * - hidden: left out of every list, search and suggestion for everyone but admins (who see it marked
 *   Hidden); its own pages still open for anyone with the link, marked noindex.
 * - deleted: left out everywhere, admins included (except the admin panel's list, where it can be
 *   restored); its own pages send visitors to /templates.
 * Either way the HTML file stays: routines, saved copies and links that use it keep working. Removing a
 * file for good is still a code change (REMOVED_TEMPLATES in apps/web/src/library/templates/templates.ts).
 *
 * A third state is in the code, not the document: UNLISTED_TEMPLATES below ("unlisted").
 */

/**
 * Tools taken off the templates list for everyone, admins too (Bryan, 19 December 2026): out of lists,
 * search, suggestions, the planner and the sitemap. Their pages, routines, saved copies and links keep
 * working (marked noindex), and the AI builder still reads them as examples, since everything they use stays
 * in the SDK for tools people make. A copy of each as it left the list is in docs/archive/retired-templates.
 */
export const UNLISTED_TEMPLATES: ReadonlySet<string> = new Set([
  "chord-change-minute", // Chord-Change Minute
  "gap-click-ramp", // Timing Trainer
  "keyboard-shapes", // Keyboard Shapes
  "practice-randomizer", // Random Chord Progression and Rhythm
  "sing-back", // Sing-Back Intervals and Melodies
  "staff-writer", // Staff Writer
  "video-loop-practice", // Loop a Passage: its looping is in the YouTube library
]);

export const TEMPLATE_STATUS_COLLECTION = "templateCatalog";
export const TEMPLATE_STATUS_DOC = "status";
/** At most this many files in each list (firestore.rules checks the same). */
export const TEMPLATE_STATUS_LIMIT = 200;

export interface TemplateStatus {
  hidden: string[];
  deleted: string[];
}

/** What an admin can set a template to. */
export type StoredTemplateState = "listed" | "hidden" | "deleted";
export type TemplateState = StoredTemplateState | "unlisted";

export const EMPTY_TEMPLATE_STATUS: TemplateStatus = {
  hidden: [],
  deleted: [],
};

const FILE = /^[a-z0-9][a-z0-9-]{0,79}$/;

const fileList = (value: unknown): string[] =>
  Array.isArray(value)
    ? [
        ...new Set(
          value.filter(
            (v): v is string => typeof v === "string" && FILE.test(v),
          ),
        ),
      ].slice(0, TEMPLATE_STATUS_LIMIT)
    : [];

/** The status from the stored document's data (anything unexpected reads as nothing hidden). */
export function parseTemplateStatus(data: unknown): TemplateStatus {
  if (!data || typeof data !== "object") return EMPTY_TEMPLATE_STATUS;
  const record = data as Record<string, unknown>;
  const deleted = fileList(record.deleted);
  // A deleted file is only deleted, never both.
  const hidden = fileList(record.hidden).filter(
    (file) => !deleted.includes(file),
  );
  return { hidden, deleted };
}

/** The status from a Firestore REST answer (GET .../documents/templateCatalog/status). */
export function parseTemplateStatusRest(json: unknown): TemplateStatus {
  const fields = (
    json as {
      fields?: Record<
        string,
        { arrayValue?: { values?: { stringValue?: unknown }[] } }
      >;
    } | null
  )?.fields;
  if (!fields) return EMPTY_TEMPLATE_STATUS;
  const strings = (name: string) =>
    (fields[name]?.arrayValue?.values ?? []).map((v) => v?.stringValue);
  return parseTemplateStatus({
    hidden: strings("hidden"),
    deleted: strings("deleted"),
  });
}

export function templateState(
  status: TemplateStatus,
  file: string,
): TemplateState {
  if (status.deleted.includes(file)) return "deleted";
  if (status.hidden.includes(file)) return "hidden";
  return UNLISTED_TEMPLATES.has(file) ? "unlisted" : "listed";
}

/** The status with one template moved to `state` (listed restores it). */
export function withTemplateState(
  status: TemplateStatus,
  file: string,
  state: StoredTemplateState,
): TemplateStatus {
  const hidden = status.hidden.filter((f) => f !== file);
  const deleted = status.deleted.filter((f) => f !== file);
  if (state === "hidden") hidden.push(file);
  if (state === "deleted") deleted.push(file);
  return { hidden: hidden.sort(), deleted: deleted.sort() };
}

/**
 * Whether a template shows in lists, search and suggestions: admins see hidden ones (marked), nobody
 * sees deleted or unlisted ones.
 */
export const templateListed = (
  status: TemplateStatus,
  file: string,
  isAdmin = false,
): boolean => {
  const state = templateState(status, file);
  return (
    state === "listed" ||
    (state === "hidden" && isAdmin && !UNLISTED_TEMPLATES.has(file))
  );
};

/** Whether the AI builder may read a template as an example: all but those an admin hid or deleted. */
export const templateIsExample = (
  status: TemplateStatus,
  file: string,
): boolean => {
  const state = templateState(status, file);
  return state === "listed" || state === "unlisted";
};

/** The REST address of the status document (public read, so no key is needed). */
export const templateStatusUrl = (projectId: string) =>
  `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${TEMPLATE_STATUS_COLLECTION}/${TEMPLATE_STATUS_DOC}`;

/**
 * Reads the status over Firestore's REST API. A missing document means nothing is hidden; a failure
 * (offline, timeout) answers null so the caller can keep what it had.
 */
export async function fetchTemplateStatus(
  projectId: string,
  send: typeof fetch = fetch,
  timeoutMs = 4_000,
): Promise<TemplateStatus | null> {
  if (!projectId) return null;
  try {
    const answer = await send(templateStatusUrl(projectId), {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (answer.status === 404) return EMPTY_TEMPLATE_STATUS;
    if (!answer.ok) return null;
    return parseTemplateStatusRest(await answer.json());
  } catch {
    return null;
  }
}
