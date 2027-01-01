import type { SettingValues } from "@practice-lab/protocol";
import { templatePath } from "../../library/practice-pages/practice-routes";
import { peekProgress, type ProgressRepository } from "./progress";
import { sentOrQueued } from "../firestore/queued-write";
import type { EditableRecords, OwnedRecord } from "../records";

/**
 * Named setups (docs/features/tools/setups.md, plan professional-tool.md 3.1): a named copy of one tool's
 * saved settings and state ("Étude 3 · 7/8 at 100"), listed on the Library and opened with one press.
 *
 * A setup keeps what the tool saved with lab.save under its own key, `setup:<id>`, so practising in one
 * setup never changes another, nor the tool opened by itself. Private: the record lives with the person
 * (users/{uid}/setups, or this device for a guest); nothing about a setup goes into a link. Recordings,
 * files and lab.memory stay where the tool keeps them (on this device); a setup copies none of them.
 */
export type SetupTool =
  | { kind: "template"; file: string }
  | { kind: "saved"; id: string };

export interface SetupRecord extends OwnedRecord {
  /** `setup-` and 32 hex digits. */
  id: string;
  name: string;
  tool: SetupTool;
  /** The tool's name when it was saved, for the Library's row. */
  toolTitle: string;
  /**
   * Settings a shared link had opened the tool with when the setup was saved. The tool starts from
   * them until it first saves in the setup, which writes them into the setup's own state; then null.
   */
  settings: SettingValues | null;
  createdAt: number;
}

export type SetupRepository = EditableRecords<SetupRecord>;

/** The address parameter that opens a setup: `?setup=<id>`. */
export const SETUP_PARAM = "setup";
export const SETUP_NAME_MAX = 80;
const TITLE_MAX = 120;
const ID = /^setup-[0-9a-f]{32}$/;

export function isSetupId(id: string): boolean {
  return ID.test(id);
}

/** Where a setup's state is saved (progress key, and the owner of its recordings). */
export function setupKey(id: string): string {
  return `setup:${id}`;
}

/** The tool's own page: a template's practice page where it has one, else /templates/:file; yours at /t/:id. */
export function setupToolPath(tool: SetupTool): string {
  return tool.kind === "template"
    ? templatePath(tool.file)
    : `/t/${encodeURIComponent(tool.id)}`;
}

/** The page a setup opens on. */
export function setupPath(setup: Pick<SetupRecord, "id" | "tool">): string {
  return `${setupToolPath(setup.tool)}?${SETUP_PARAM}=${encodeURIComponent(setup.id)}`;
}

/** Whether a setup belongs to the tool on this page. */
export function setupFits(setup: SetupRecord, tool: SetupTool): boolean {
  return setup.tool.kind === "template"
    ? tool.kind === "template" && tool.file === setup.tool.file
    : tool.kind === "saved" && tool.id === setup.tool.id;
}

/** A name with spaces tidied, at most SETUP_NAME_MAX characters; "" when nothing is left. */
export function cleanSetupName(name: string): string {
  return name.replace(/\s+/g, " ").trim().slice(0, SETUP_NAME_MAX).trim();
}

/** "Metronome 1", "Metronome 2"…: the first number no setup of this tool has. */
export function nextSetupName(
  toolTitle: string,
  existing: readonly Pick<SetupRecord, "name">[],
): string {
  const taken = new Set(existing.map((s) => s.name));
  const base =
    cleanSetupName(toolTitle).slice(0, SETUP_NAME_MAX - 4) || "Setup";
  for (let n = 1; ; n++) {
    const name = `${base} ${n}`;
    if (!taken.has(name)) return name;
  }
}

export function newSetupId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `setup-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** Newest first. */
export function bySetupNewest(a: SetupRecord, b: SetupRecord): number {
  return b.createdAt - a.createdAt;
}

/**
 * Save what the tool has saved now (under `fromKey`: the tool's own key, or the setup open on the page) as
 * a new setup. The state is written first, so a setup is never listed without it.
 */
export async function createSetup(
  stores: { setups: SetupRepository; progress: ProgressRepository },
  input: {
    name: string;
    tool: SetupTool;
    toolTitle: string;
    fromKey: string;
    settings: SettingValues | null;
  },
): Promise<SetupRecord> {
  const id = newSetupId();
  const state = await peekProgress(stores.progress, input.fromKey);
  if (state !== null) await stores.progress.save(setupKey(id), state);
  const now = Date.now();
  const setup: SetupRecord = {
    id,
    ownerId: "",
    updatedAt: now,
    createdAt: now,
    name: cleanSetupName(input.name) || "Setup",
    tool: input.tool,
    toolTitle: input.toolTitle.slice(0, TITLE_MAX),
    settings: input.settings,
  };
  // Offline the account's copy waits on this device; the page goes on.
  const saved = stores.setups.save(setup);
  return (await sentOrQueued(saved)) ? saved : setup;
}

/**
 * Remove a setup and its state. Returns what `restoreSetup` needs to bring it back (the Undo message).
 */
export async function removeSetup(
  stores: { setups: SetupRepository; progress: ProgressRepository },
  setup: SetupRecord,
): Promise<{ setup: SetupRecord; state: unknown }> {
  const state = await stores.progress.load(setupKey(setup.id));
  await sentOrQueued(stores.setups.remove(setup.id));
  await stores.progress.clear(setupKey(setup.id));
  return { setup, state };
}

export async function restoreSetup(
  stores: { setups: SetupRepository; progress: ProgressRepository },
  removed: { setup: SetupRecord; state: unknown },
): Promise<void> {
  if (removed.state !== null)
    await stores.progress.save(setupKey(removed.setup.id), removed.state);
  await sentOrQueued(stores.setups.save(removed.setup));
}

/**
 * The progress store a setup's tool saves through: the same store, but the first save in a setup that
 * still carries a link's settings clears them, so from then on the tool starts from its own saved state.
 */
export function setupProgress(
  progress: ProgressRepository,
  setup: SetupRecord,
  setups: SetupRepository,
): ProgressRepository {
  if (setup.settings === null) return progress;
  const key = setupKey(setup.id);
  let pending = true;
  return {
    load: (toolId, options) => progress.load(toolId, options),
    clear: (toolId) => progress.clear(toolId),
    list: (options) => progress.list(options),
    clearAll: () => progress.clearAll(),
    async save(toolId, data) {
      await progress.save(toolId, data);
      if (pending && toolId === key) {
        pending = false;
        // Not waited for: offline the account answers only once connected, and the tool's next save would wait too.
        void setups.patch(setup.id, { settings: null }).catch(() => {});
      }
    },
  };
}
