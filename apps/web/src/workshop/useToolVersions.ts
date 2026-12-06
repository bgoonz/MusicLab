import type { GenerateUsage, Tool } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useServices } from "../app/services";
import { TEMPLATES, currentTemplate, loadTemplate, type Template } from "../library/templates";
import { asNewTool, type ToolRecord, type ToolVersionRecord, type VersionKind } from "../services/tools";

export interface VersionItem {
  id: string;
  number: number;
  label: string;
  tool: Tool;
}

/** What the workshop is working on. */
export type Subject =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "new" }
  | { kind: "template"; template: Template; tool: Tool }
  | { kind: "saved"; record: ToolRecord };

const toItem = (version: ToolVersionRecord): VersionItem => ({ id: version.id, number: version.number, label: version.label, tool: version.tool });

/**
 * The tool the route points at (/new, /t/:id/edit or /templates/:file/edit) and its versions.
 * `show` is called with the version to display (null for a new, empty tool); it must be stable.
 * Saving a version keeps the page on the tool it belongs to, navigating if it's a new one.
 */
export function useToolVersions({ id, file, show }: { id?: string; file?: string; show: (tool: Tool | null) => void }) {
  const { tools } = useServices();
  const navigate = useNavigate();
  const [subject, setSubject] = useState<Subject>({ kind: "loading" });
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [versionRecords, setVersionRecords] = useState<ToolVersionRecord[]>([]);
  const [versionId, setVersionId] = useState<string | null>(null);

  const subjectRef = useRef<Subject>(subject);
  subjectRef.current = subject;
  /** Set when we navigate to a tool we just saved, so the route change doesn't reload it. */
  const selfNavigated = useRef<string | null>(null);

  useEffect(() => {
    if (id && selfNavigated.current === id) {
      selfNavigated.current = null;
      return;
    }
    let live = true;
    void (async () => {
      if (file) {
        const template = TEMPLATES.find((t) => t.file === currentTemplate(file));
        const tool = template?.tool ? await loadTemplate(file).catch(() => null) : null;
        if (!live) return;
        if (!template || !tool) {
          setVersionRecords([]);
          return setSubject({ kind: "missing" });
        }
        setSubject({ kind: "template", template, tool });
        setVersions([{ id: "template", number: 0, label: "Template", tool }]);
        setVersionRecords([]);
        setVersionId("template");
        show(tool);
        return;
      }
      if (id) {
        const [record, list] = await Promise.all([tools.get(id), tools.versions(id)]);
        if (!live) return;
        if (!record || list.length === 0) {
          setVersionRecords([]);
          return setSubject({ kind: "missing" });
        }
        setSubject({ kind: "saved", record });
        setVersions(list.map(toItem));
        setVersionRecords(list);
        setVersionId(record.currentVersionId);
        show((list.find((v) => v.id === record.currentVersionId) ?? list.at(-1)!).tool);
        return;
      }
      setSubject({ kind: "new" });
      setVersions([]);
      setVersionRecords([]);
      setVersionId(null);
      show(null);
    })();
    return () => { live = false; };
  }, [id, file, tools, show]);

  /** Save a version of the tool; returns the tool as saved. */
  async function save(next: Tool, label: string, kind: VersionKind, extra: { usage?: GenerateUsage; basedOn?: string } = {}) {
    const { record, version } = await tools.addVersion({ tool: next, label, kind, ...extra });
    const current = subjectRef.current;
    const sameTool = current.kind === "saved" && current.record.id === record.id;
    setSubject({ kind: "saved", record });
    setVersionId(version.id);
    if (sameTool) {
      setVersions((list) => [...list, toItem(version)]);
      setVersionRecords((list) => [...list, version]);
    } else {
      const saved = await tools.versions(record.id);
      setVersions(saved.map(toItem));
      setVersionRecords(saved);
      selfNavigated.current = record.id;
      navigate(`/t/${record.id}/edit`, { replace: current.kind === "new" });
    }
    return version.tool;
  }

  /** Save a tool file edited by hand: a new version of this tool, or your own copy of anything else. */
  async function saveEdited(parsed: Tool) {
    const current = subjectRef.current;
    if (current.kind === "saved" && parsed.manifest.id === current.record.id) return save(parsed, "Edited by hand", "edited");
    // A template edited by hand, or a new tool: save it as your own.
    const isTemplateId = TEMPLATES.some((t) => t.tool?.manifest.id === parsed.manifest.id);
    const own = isTemplateId ? asNewTool(parsed) : parsed;
    return save(own, current.kind === "template" ? "Copied and edited by hand" : "Written by hand", "edited", { basedOn: isTemplateId ? parsed.manifest.id : undefined });
  }

  /** Show an earlier (or later) version, and make it the tool's current one. */
  async function choose(versionIdToShow: string) {
    const current = subjectRef.current;
    const version = versions.find((v) => v.id === versionIdToShow);
    if (!version) return;
    setVersionId(version.id);
    if (current.kind === "saved") setSubject({ kind: "saved", record: await tools.setCurrent(current.record.id, version.id) });
    show(version.tool);
  }

  /** The tool to change: yours as it is, or a fresh copy of a template. */
  function editable(tool: Tool | null): { base: Tool; basedOn?: string } | null {
    if (!tool) return null;
    if (subjectRef.current.kind === "saved") return { base: tool };
    return { base: asNewTool(tool), basedOn: tool.manifest.id };
  }

  const version = versionRecords.find((item) => item.id === versionId) ?? null;
  return { subject, versions, versionId, version, save, saveEdited, choose, editable };
}
