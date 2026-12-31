import { t } from "../../i18n";
import type { Tool } from "@practice-lab/protocol";
import {
  peekProgress,
  type ProgressRepository,
} from "../../services/tools/progress";
import {
  asNewTool,
  type ToolRecord,
  type ToolRepository,
} from "../../services/tools/tools";
import { TEMPLATES, type Template } from "./templates";

/**
 * Saved copies of a template that the template has moved past. A copy records the template's
 * manifest `version` when it was made (`ToolRecord.basedOnVersion`); when the template's version is
 * higher, the tool page offers "Update to the latest version". Template authors bump `version` when
 * a change is worth offering to people's copies (templates/README.md).
 */

/**
 * Whether a copy made from template version `copied` is behind `latest`. Copies saved before
 * 9 December 2026 don't say which version they came from (`undefined`): they count as behind when the
 * template has ever been improved (version above 1), so the offer shows once, and dismissing or
 * updating settles it. A template still at version 1 hasn't changed, so it offers nothing.
 */
export function isBehind(copied: number | undefined, latest: number): boolean {
  if (!Number.isFinite(latest)) return false;
  if (copied === undefined || !Number.isFinite(copied)) return latest > 1;
  return latest > copied;
}

/** The template a saved tool was copied from, by manifest id; undefined for anything else. */
export function templateById(
  id: string | undefined,
  templates: readonly Template[] = TEMPLATES,
): Template | undefined {
  if (!id) return undefined;
  return templates.find((t) => t.tool?.manifest.id === id);
}

/** The version to record on a new copy of `basedOn`: the template's version, or undefined when it isn't a template. */
export const templateVersionOf = (
  basedOn: string | undefined,
  templates: readonly Template[] = TEMPLATES,
) => templateById(basedOn, templates)?.tool?.manifest.version;

export interface UpdateOffer {
  /** The template's file name, for loadTemplate(). */
  file: string;
  title: string;
  /** The template's version now. */
  latest: number;
}

/** What to offer for this saved tool: the newer template, or null. */
export function updateOffer(
  record: Pick<ToolRecord, "basedOn" | "basedOnVersion">,
  templates: readonly Template[] = TEMPLATES,
): UpdateOffer | null {
  const template = templateById(record.basedOn, templates);
  const manifest = template?.tool?.manifest;
  if (!template || !manifest) return null;
  if (!isBehind(record.basedOnVersion, manifest.version)) return null;
  return {
    file: template.file,
    title: manifest.title,
    latest: manifest.version,
  };
}

const DISMISSED = "practice-lab:template-update-dismissed";

/** The template version a copy's offer was dismissed at, by tool id. */
function readDismissed(): Record<string, number> {
  try {
    const raw = localStorage.getItem(DISMISSED);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, number>)
      : {};
  } catch {
    return {};
  }
}

/** Whether "Not now" was pressed for this copy at this template version (a newer version asks again). */
export const isDismissed = (toolId: string, latest: number) =>
  readDismissed()[toolId] === latest;

export function dismiss(toolId: string, latest: number) {
  try {
    localStorage.setItem(
      DISMISSED,
      JSON.stringify({ ...readDismissed(), [toolId]: latest }),
    );
  } catch {
    // Storage blocked: the bar just comes back next visit.
  }
}

/**
 * Update a saved copy to the latest template. The copy keeps its id, title, and therefore its
 * settings and saved progress (both are filed under the tool id). With `keepOld`, the copy as it is
 * now is first saved as a separate tool ("… (old copy)") with its settings copied over, so nothing
 * of the musician's is lost. Returns the updated record and the old copy, if one was made. `made` holds that
 * copy between tries: pressed again after a failure, the update goes on with it instead of making another.
 */
export async function updateToLatest(
  record: ToolRecord,
  current: Tool,
  template: Tool,
  {
    tools,
    progress,
    keepOld,
    made = {},
  }: {
    tools: ToolRepository;
    progress: ProgressRepository;
    keepOld: boolean;
    made?: { oldCopy?: ToolRecord };
  },
): Promise<{ record: ToolRecord; tool: Tool; oldCopy: ToolRecord | null }> {
  // Another tab or device can have saved a newer version than the page read: that is the one to keep.
  const versions = await tools.versions(record.id);
  if (keepOld && !made.oldCopy) {
    const latest = (await tools.current(record.id))?.tool ?? current;
    const title = t("{title} (old copy)", { title: record.title }).slice(0, 80);
    const copy = asNewTool(
      { ...latest, manifest: { ...latest.manifest, title } },
      title,
    );
    made.oldCopy = (
      await tools.addVersion({
        tool: copy,
        label: t("Kept before updating to the latest {title}", {
          title: template.manifest.title,
        }),
        kind: "copied",
        basedOn: record.basedOn,
        ...(record.basedOnVersion !== undefined
          ? { basedOnVersion: record.basedOnVersion }
          : {}),
        ...(record.fromCommunity ? { fromCommunity: true as const } : {}),
      })
    ).record;
  }
  const oldCopy = made.oldCopy ?? null;
  if (keepOld && oldCopy) {
    // The old copy keeps the settings it ran with.
    const saved = await peekProgress(progress, record.id);
    if (saved !== null) await progress.save(oldCopy.id, saved);
    // Its offer was answered by this update: don't ask again on the old copy at this version.
    dismiss(oldCopy.id, template.manifest.version);
  }
  const next: Tool = {
    ...template,
    manifest: { ...template.manifest, id: record.id, title: record.title },
  };
  const { record: updated, version } = await tools.addVersion({
    tool: next,
    label: t("Updated to the latest {title}", {
      title: template.manifest.title,
    }),
    kind: "copied",
    basedOnVersion: template.manifest.version,
  });
  // Without an old copy, a version the page never showed stays beside the update.
  const replaced = versions.filter(
    (v) => oldCopy || v.number <= record.versionCount,
  );
  const kept = await tools.keepOnly(
    updated.id,
    version.id,
    replaced.map((v) => v.id),
  );
  return { record: kept.record, tool: kept.version.tool, oldCopy };
}
