import type { VersionKind } from "../../services/tools/tools";
import {
  CREDITS_SHORT_CODE,
  type RunStatus,
  type WaitingBuild,
} from "@practice-lab/protocol";
import type { GenerateResult } from "@practice-lab/generator";
import { t } from "../../i18n";
import { templateVersionOf } from "../../library/templates/template-update";
import {
  entryOfRun,
  heldRuns,
  holdRun,
  liveRuns,
  recordCollected,
  workshopOpen,
} from "../../services/ai/builds/build-history";
import { rememberBuildRun } from "../../services/tools/drawings";
import type { ToolGenerator } from "../../services/ai/builds/generation";
import {
  forgetRunningBuild,
  runningBuild,
  savePausedBuild,
} from "../../services/ai/builds/paused-build";
import {
  chargeNote,
  friendlyError,
  toolResult,
} from "../../services/ai/builds/run-recovery";
import {
  buildVersionId,
  reviewBase,
  type ToolRepository,
} from "../../services/tools/tools";
import { clearUnsavedRun, saveWithRetry } from "../../services/ai/builds/unsaved-build";
import { toolCollected } from "./tool-collected";
import { versionToReview } from "../useToolVersions";

/**
 * Builds that ended with their page closed (docs/plans/ai-and-money/builds-outlive-the-page.md): the app that opens
 * next, on any page and any of the person's devices, saves them here as the Workshop would have.
 *
 * Never saved twice: every device saves a build as the same version (buildVersionId), which is written
 * once, and the Worker stops offering a build once an app says it has it.
 */

type Tools = Pick<
  ToolRepository,
  "get" | "versions" | "addVersion" | "keepOnly" | "untilSaved"
>;
type Lookup = Pick<ToolGenerator, "waitingBuilds" | "runStatus" | "buildSeen">;

const VERSION_KIND: Record<WaitingBuild["mode"], VersionKind> = {
  create: "created",
  refine: "changed",
  repair: "repaired",
};

/** Save a finished build the way the Workshop does (useToolVersions), unless it was saved already. */
export async function saveWaitingBuild(
  tools: Tools,
  build: WaitingBuild,
  result: GenerateResult,
) {
  const id = result.tool.manifest.id;
  const versionId = buildVersionId(build.runId);
  const existing = await tools.get(id, { includeDeleted: true });
  // A build that makes a new tool finds it there only when it was saved before (and maybe changed since).
  if (existing && (build.mode === "create" || build.basedOn)) return existing;
  const versions = existing ? await tools.versions(id) : [];
  if (existing && versions.some((v) => v.id === versionId)) return existing;
  const shown =
    versions.find((v) => v.id === existing?.currentVersionId) ?? null;
  const replaces = versionToReview({
    shown,
    waiting: reviewBase(versions, shown),
    review: build.review,
    startedAt: build.startedAt,
  });
  const basedOnVersion = existing
    ? undefined
    : templateVersionOf(build.basedOn);
  const { record, version } = await tools.addVersion({
    versionId,
    tool: result.tool,
    label: build.label,
    kind: VERSION_KIND[build.mode],
    ...(result.usage ? { usage: result.usage } : {}),
    ...(build.madeWith ? { madeWith: build.madeWith } : {}),
    ...(build.basedOn ? { basedOn: build.basedOn } : {}),
    ...(basedOnVersion !== undefined ? { basedOnVersion } : {}),
    ...(replaces ? { replaces } : {}),
  });
  // Nothing to choose between: this version replaces the one before. (A deleted tool is left as it is.) If
  // that fails, the one before stays beside it, to keep or undo.
  if (!shown || replaces || record.deletedAt !== undefined) return record;
  return tools
    .keepOnly(
      id,
      version.id,
      versions.map((v) => v.id),
    )
    .then(
      (kept) => kept.record,
      () => record,
    );
}

const toldKey = (owner: string) => `practice-lab:told-builds:${owner}`;
/** Whether this device told the person about this run already; it is remembered as told from now on. */
function toldBefore(owner: string, runId: string): boolean {
  try {
    const told = JSON.parse(
      localStorage.getItem(toldKey(owner)) ?? "[]",
    ) as string[];
    if (told.includes(runId)) return true;
    localStorage.setItem(
      toldKey(owner),
      JSON.stringify([runId, ...told].slice(0, 20)),
    );
  } catch {
    // Storage blocked: told again next time.
  }
  return false;
}

/** What the person asked for, from the version's label ("Built: a drone"). */
const promptOf = (label: string) => label.replace(/^(Built|Changed): /, "");

/**
 * Save every build that waits, and say how each went. `running`: one is still going with no page of this
 * browser waiting for it, so look again soon. One that can't be read or saved now waits for the next look.
 */
export async function collectWaitingBuilds({
  owner,
  tools,
  lookup,
  stopped = () => false,
}: {
  owner: string;
  tools: Tools;
  lookup: Lookup;
  /** The person signed out or switched account meanwhile. */
  stopped?: () => boolean;
}): Promise<{ running: boolean }> {
  let running = false;
  for (const build of (await lookup.waitingBuilds?.()) ?? []) {
    if (stopped()) break;
    const { runId } = build;
    // A page of this browser is waiting for it, and saves it.
    if (liveRuns.has(runId) || (await heldRuns()).has(runId)) continue;
    // The Workshop collects what this device started itself (useGeneration), with its own bar.
    // It may be busy with another one: looked at again until it is collected there, or the Workshop closes.
    if (workshopOpen() && entryOfRun(owner, runId)?.status === "running") {
      running = true;
      continue;
    }
    if (build.status === "running") {
      running = true;
      continue;
    }
    const release = holdRun(runId);
    try {
      await collectOne(owner, tools, lookup, build);
    } catch (error) {
      console.error("a finished build wasn't saved; it still waits", error);
    } finally {
      release();
    }
  }
  return { running };
}

async function collectOne(
  owner: string,
  tools: Tools,
  lookup: Lookup,
  build: WaitingBuild,
) {
  const { runId } = build;
  const about = {
    runId,
    mode: build.mode,
    prompt: promptOf(build.label),
    startedAt: build.startedAt,
  };
  const known = entryOfRun(owner, runId);
  const status: RunStatus = await lookup.runStatus!(runId);
  if (status.status === "running" || status.status === "unknown") return;
  const result = toolResult(status.event);
  if (status.status === "done" && result) {
    const { id, title } = result.tool.manifest;
    const saved = status.saved
      ? null
      : // The Worker is told below that it may let go of it, so not before the account has it.
        await saveWithRetry(() =>
          saveWaitingBuild(tools.untilSaved?.() ?? tools, build, result),
        );
    await lookup.buildSeen!(runId);
    clearUnsavedRun(owner, runId);
    if (saved) {
      rememberBuildRun(id, runId);
      toolCollected(id);
    }
    recordCollected(
      owner,
      about,
      { status: "done", toolId: id, title },
      // Told already, or its tool was deleted while it was being changed.
      {
        quiet:
          !saved || saved.deletedAt !== undefined || known?.status === "done",
      },
    );
  } else if (status.code === CREDITS_SHORT_CODE) {
    // Only the device it was started on has the request, so only that one can carry on with it.
    const kept = runningBuild(owner, runId);
    if (kept) {
      const { resumeRunId, ...afresh } = kept;
      savePausedBuild(owner, {
        ...afresh,
        // With no draft to carry on from, it starts again.
        ...(resumeRunId && status.resumable !== false ? { resumeRunId } : {}),
        pausedAt: Date.now(),
      });
    }
    const quiet = known ? known.status !== "running" : toldBefore(owner, runId);
    recordCollected(
      owner,
      about,
      {
        status: "failed",
        error: kept
          ? (status.error ?? "")
          : t(
              "It ran short of credits. Add credits, then continue it on the device you started it on.",
            ),
        ...(kept ? { page: kept.path } : {}),
      },
      { quiet },
    );
    if (known) await lookup.buildSeen!(runId);
  } else {
    recordCollected(
      owner,
      about,
      {
        status: "failed",
        error:
          status.status === "done"
            ? t("Your build finished, but its result couldn't be read.")
            : `${friendlyError(status.error ?? "The request failed.")}${chargeNote(status)}`,
      },
      { quiet: known !== null && known.status !== "running" },
    );
    await lookup.buildSeen!(runId);
  }
  if (runningBuild(owner, runId)) forgetRunningBuild(owner);
}
