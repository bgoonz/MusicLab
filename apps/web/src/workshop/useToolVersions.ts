import type { GenerateUsage, MadeWith, Tool } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useServices } from "../app/services";
import { pageRead } from "../app/load-state";
import { msg, t } from "../i18n";
import { templateVersionOf } from "../library/templates/template-update";
import {
  TEMPLATES,
  currentTemplate,
  loadTemplate,
  type Template,
} from "../library/templates/templates";
import {
  asNewTool,
  reviewBase,
  type ToolRecord,
  type ToolRepository,
  type ToolVersionRecord,
  type VersionKind,
} from "../services/tools/tools";
import { onToolCollected } from "./build/tool-collected";

export interface VersionItem {
  id: string;
  number: number;
  label: string;
  tool: Tool;
}

/** What the workshop is working on. */
export type Subject =
  | { kind: "loading" }
  /** The read failed (offline, storage): say why and offer Retry, never "not found" (pass 3, B1). */
  | { kind: "failed"; error: unknown }
  | { kind: "missing" }
  | { kind: "new" }
  | { kind: "template"; template: Template; tool: Tool }
  | { kind: "saved"; record: ToolRecord };

const toItem = (version: ToolVersionRecord): VersionItem => ({
  id: version.id,
  number: version.number,
  label: version.label,
  tool: version.tool,
});

const CHANGED_ELSEWHERE = msg(
  "This tool was changed in another tab or on another device. The newest version is here now: try it, then choose again.",
);

/** Whether the editor holds typed code that isn't run or saved yet. An emptied editor holds none. */
export const hasTypedCode = (source: string, cleanSource: string) =>
  source !== cleanSource && source.trim() !== "";

/**
 * The version something being saved waits beside for Keep or Undo, or undefined when it replaces the one
 * shown outright. `waiting`: what an AI change already under review would replace.
 */
export function versionToReview(saving: {
  shown: Pick<ToolVersionRecord, "id" | "createdAt"> | null;
  waiting: Pick<ToolVersionRecord, "id"> | null;
  review?: boolean;
  /** When an AI result was asked for. */
  startedAt?: number;
}): string | undefined {
  const { shown, waiting, review, startedAt } = saving;
  // Edited since the AI was asked: its result was made from an older version, so Undo keeps the edit.
  if (shown && startedAt !== undefined && shown.createdAt > startedAt)
    return shown.id;
  return waiting?.id ?? (review && shown ? shown.id : undefined);
}

/** Save a version of a tool that isn't on the page, with the same choice between Keep and Undo. */
export async function saveApart(
  tools: ToolRepository,
  tool: Tool,
  made: Omit<Parameters<ToolRepository["addVersion"]>[0], "tool">,
  review?: boolean,
  startedAt?: number,
): Promise<Tool> {
  const stored = await tools.get(tool.manifest.id);
  const versions = stored ? await tools.versions(stored.id) : [];
  const shown = versions.find((v) => v.id === stored?.currentVersionId) ?? null;
  const waiting = reviewBase(versions, shown);
  const replaces = versionToReview({ shown, waiting, review, startedAt });
  const basedOnVersion = stored ? undefined : templateVersionOf(made.basedOn);
  const { record, version } = await tools.addVersion({
    tool,
    ...made,
    ...(basedOnVersion !== undefined ? { basedOnVersion } : {}),
    ...(replaces ? { replaces } : {}),
  });
  if (stored && !replaces)
    await tools.keepOnly(
      record.id,
      version.id,
      versions.map((v) => v.id),
    );
  return version.tool;
}

/**
 * The tool the route points at (/new, /t/:id/edit or /templates/:file/edit) and its versions.
 * `show` is called with the version to display (null for a new, empty tool); it must be stable. Undo, and reading
 * the same tool again (someone signed in), call `showResult`, which leaves what is typed in the editor alone.
 * Saving a version keeps the page on the tool it belongs to, navigating if it's a new one.
 *
 * A tool keeps one version. An AI change to it (`review`) is saved beside the version it would
 * replace until the musician picks Keep (the earlier one goes) or Undo (the change goes); further
 * fixes and edits made meanwhile join that change. Anything else saved replaces the version outright.
 * Another tab or device can save the same tool meanwhile, so what is stored is read again before each of
 * these: a version this page hasn't shown is never replaced or deleted, it waits for the same choice.
 */
export function useToolVersions({
  id,
  file,
  show,
  showResult,
}: {
  id?: string;
  file?: string;
  show: (tool: Tool | null) => void;
  showResult: (tool: Tool) => void;
}) {
  const { tools } = useServices();
  const navigate = useNavigate();
  const [subject, setSubject] = useState<Subject>({ kind: "loading" });
  // Bumped by Retry after a failed read.
  const [attempt, setAttempt] = useState(0);
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [versionRecords, setVersionRecords] = useState<ToolVersionRecord[]>([]);
  const [versionId, setVersionId] = useState<string | null>(null);

  const subjectRef = useRef<Subject>(subject);
  subjectRef.current = subject;
  /** Set when we navigate to a tool we just saved, so the route change doesn't reload it. */
  const selfNavigated = useRef<string | null>(null);
  /** What the editor was last filled for: signing in there reads it again, which mustn't empty the editor. */
  const filledFor = useRef<string | null>(null);
  /** False once the Workshop is left: a build finishing later is saved, but doesn't pull you back. */
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const page = file ? `template:${file}` : id ? `tool:${id}` : "new";
    if (id && selfNavigated.current === id) {
      selfNavigated.current = null;
      filledFor.current = page;
      return;
    }
    const again = filledFor.current === page;
    let live = true;
    if (attempt > 0) setSubject({ kind: "loading" });
    void (async () => {
      if (file) {
        const template = TEMPLATES.find(
          (t) => t.file === currentTemplate(file),
        );
        const tool = template?.tool
          ? await pageRead(() => loadTemplate(file))
          : null;
        if (!live) return;
        if (!template || !tool) {
          setVersionRecords([]);
          return setSubject({ kind: "missing" });
        }
        setSubject({ kind: "template", template, tool });
        setVersions([{ id: "template", number: 0, label: "Template", tool }]);
        setVersionRecords([]);
        setVersionId("template");
        filledFor.current = page;
        if (!again) show(tool);
        return;
      }
      if (id) {
        const [record, list] = await pageRead(() =>
          Promise.all([tools.get(id), tools.versions(id)]),
        );
        if (!live) return;
        if (!record || list.length === 0) {
          setVersionRecords([]);
          return setSubject({ kind: "missing" });
        }
        setSubject({ kind: "saved", record });
        setVersions(list.map(toItem));
        setVersionRecords(list);
        setVersionId(record.currentVersionId);
        filledFor.current = page;
        (again ? showResult : show)(
          (list.find((v) => v.id === record.currentVersionId) ?? list.at(-1)!)
            .tool,
        );
        return;
      }
      setSubject({ kind: "new" });
      setVersions([]);
      setVersionRecords([]);
      setVersionId(null);
      filledFor.current = page;
      if (!again) show(null);
    })().catch((error: unknown) => {
      if (live) setSubject({ kind: "failed", error });
    });
    return () => {
      live = false;
    };
  }, [id, file, tools, show, showResult, attempt]);

  const recordsRef = useRef<ToolVersionRecord[]>(versionRecords);
  recordsRef.current = versionRecords;
  const versionIdRef = useRef<string | null>(versionId);
  versionIdRef.current = versionId;

  // A build whose page was closed was saved to the tool open here (collect-builds.ts): show it.
  useEffect(
    () =>
      onToolCollected((toolId) => {
        const open = () => {
          const now = subjectRef.current;
          return now.kind === "saved" && now.record.id === toolId;
        };
        if (!open()) return;
        void Promise.all([tools.get(toolId), tools.versions(toolId)]).then(
          ([record, list]) => {
            const current = list.find((v) => v.id === record?.currentVersionId);
            if (!record || !current || !open()) return;
            showStored(record, list);
            showResult(current.tool);
          },
          // Not read: the notice still says the tool is ready, with its link.
          () => {},
        );
      }),
    [tools, showResult],
  );

  function showStored(record: ToolRecord, list: ToolVersionRecord[]) {
    setSubject({ kind: "saved", record });
    setVersionId(record.currentVersionId);
    setVersions(list.map(toItem));
    setVersionRecords(list);
  }

  /** The tool as it is stored now, or null when it isn't there any more. */
  async function readStored(toolId: string) {
    const [record, list] = await Promise.all([
      tools.get(toolId),
      tools.versions(toolId),
    ]);
    return record && { record, list };
  }

  /**
   * Make `chosen` the tool's version; the others this page has shown go, except `waitingBeside`. When the
   * tool was changed elsewhere since, nothing is deleted: the page shows it as it is now and says so.
   */
  async function choose(
    toolId: string,
    chosen: ToolVersionRecord,
    waitingBeside?: string,
  ) {
    const stored = await readStored(toolId);
    if (
      stored &&
      (stored.record.currentVersionId !== versionIdRef.current ||
        !stored.list.some((v) => v.id === chosen.id))
    ) {
      showStored(stored.record, stored.list);
      const now = stored.list.find(
        (v) => v.id === stored.record.currentVersionId,
      );
      if (now) showResult(now.tool);
      throw new Error(t(CHANGED_ELSEWHERE));
    }
    const replaced = recordsRef.current
      .map((v) => v.id)
      .filter((other) => other !== chosen.id && other !== waitingBeside);
    const kept = await tools.keepOnly(toolId, chosen.id, replaced);
    showStored(
      kept.record,
      (stored?.list ?? [kept.version]).filter((v) => !replaced.includes(v.id)),
    );
    return kept.version;
  }

  /** Save a version of the tool; returns the tool as saved. */
  async function save(
    next: Tool,
    label: string,
    kind: VersionKind,
    {
      review,
      startedAt,
      elsewhere,
      ...extra
    }: {
      usage?: GenerateUsage;
      madeWith?: MadeWith;
      basedOn?: string;
      review?: boolean;
      startedAt?: number;
      versionId?: string;
      /** It was asked for on another page: saved there, and this page stays on its own tool. */
      elsewhere?: boolean;
    } = {},
  ) {
    const current = subjectRef.current;
    const sameTool =
      current.kind === "saved" && current.record.id === next.manifest.id;
    if (elsewhere && !sameTool)
      return saveApart(
        tools,
        next,
        { label, kind, ...extra },
        review,
        startedAt,
      );
    const seen = sameTool ? recordsRef.current : [];
    const stored = sameTool ? await readStored(next.manifest.id) : null;
    const list = stored?.list ?? seen;
    // This very build was saved already, by another device: show the tool as it is there.
    if (stored && list.some((v) => v.id === extra.versionId)) {
      showStored(stored.record, list);
      const current = list.find((v) => v.id === stored.record.currentVersionId);
      if (current) return current.tool;
    }
    const now = stored?.record.currentVersionId ?? versionIdRef.current;
    const shown = sameTool ? (list.find((v) => v.id === now) ?? null) : null;
    // An AI change already waiting for Keep or Undo: anything saved now joins it.
    const waiting = reviewBase(list, shown);
    // Saved in another tab or on another device since this page read the tool: it waits beside that.
    const replaces =
      shown && !seen.some((v) => v.id === shown.id)
        ? shown.id
        : versionToReview({ shown, waiting, review, startedAt });
    // A new copy of a template remembers which version of it it was made from.
    const basedOnVersion = sameTool
      ? undefined
      : templateVersionOf(extra.basedOn);
    const { record, version } = await tools.addVersion({
      tool: next,
      label,
      kind,
      ...extra,
      ...(basedOnVersion !== undefined ? { basedOnVersion } : {}),
      ...(replaces ? { replaces } : {}),
    });
    setSubject({ kind: "saved", record });
    setVersionId(version.id);
    if (sameTool && replaces) {
      showStored(record, [...list, version]);
    } else if (sameTool) {
      // Nothing to choose between: this version replaces the one before.
      const kept = await tools.keepOnly(
        record.id,
        version.id,
        seen.map((v) => v.id),
      );
      showStored(kept.record, [kept.version]);
    } else {
      const saved = await tools.versions(record.id);
      setVersions(saved.map(toItem));
      setVersionRecords(saved);
      // Left the Workshop meanwhile (bug hunt Q): saved, and the build history says it finished.
      if (mounted.current) {
        selfNavigated.current = record.id;
        navigate(`/t/${record.id}/edit`, { replace: current.kind === "new" });
      }
    }
    return version.tool;
  }

  /** Save a tool file edited by hand: a new version of this tool, or your own copy of anything else. */
  async function saveEdited(parsed: Tool) {
    const current = subjectRef.current;
    if (current.kind === "saved" && parsed.manifest.id === current.record.id)
      return save(parsed, "Edited by hand", "edited");
    // A template edited by hand, or a new tool: save it as your own.
    const isTemplateId = TEMPLATES.some(
      (t) => t.tool?.manifest.id === parsed.manifest.id,
    );
    // A tool in Recently deleted stays there untouched, as when its file is imported: this is a new one.
    const deleted =
      !isTemplateId &&
      (await tools.get(parsed.manifest.id, { includeDeleted: true }))
        ?.deletedAt !== undefined;
    const own = isTemplateId || deleted ? asNewTool(parsed) : parsed;
    return save(
      own,
      current.kind === "template"
        ? "Copied and edited by hand"
        : "Written by hand",
      "edited",
      { basedOn: isTemplateId ? parsed.manifest.id : undefined },
    );
  }

  const version = versionRecords.find((item) => item.id === versionId) ?? null;
  /** The version an AI change waiting for Keep or Undo would replace. */
  const base =
    subject.kind === "saved" ? reviewBase(versionRecords, version) : null;

  /** Keep the change: it becomes the tool's only version. */
  async function keep() {
    const current = subjectRef.current;
    if (current.kind !== "saved" || !version) return;
    await choose(current.record.id, version);
  }

  /**
   * Undo the change: back to the version it would have replaced, which becomes the only one. When that one
   * is itself an AI change nobody has kept yet, it goes on waiting beside what it would replace.
   */
  async function undo() {
    const current = subjectRef.current;
    if (current.kind !== "saved" || !base) return;
    const back = await choose(current.record.id, base, base.replaces);
    showResult(back.tool);
  }

  /** The tool to change: yours as it is, or a fresh copy of a template. */
  function editable(
    tool: Tool | null,
  ): { base: Tool; basedOn?: string } | null {
    if (!tool) return null;
    if (subjectRef.current.kind === "saved") return { base: tool };
    return { base: asNewTool(tool), basedOn: tool.manifest.id };
  }

  return {
    subject,
    retry: () => setAttempt((n) => n + 1),
    versions,
    versionId,
    version,
    review: base && version ? { base, change: version } : null,
    save,
    saveEdited,
    keep,
    undo,
    editable,
  };
}
