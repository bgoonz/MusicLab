import {
  ModelIdSchema,
  ToolFileError,
  parseToolFile,
  serializeToolFile,
  type Excerpt,
  type GenerateRequest,
  type GenerateUsage,
  type Tool,
} from "@practice-lab/protocol";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useAi } from "../app/ai";
import { useServices } from "../app/services";
import { useTheme } from "../app/theme";
import type { LessonLink } from "../lessons/LessonPage";
import { downloadTool } from "../library/files";
import type { LessonRecord } from "../services/lessons";
import { TEMPLATES, type Template } from "../library/templates";
import type { SandboxEvent, SandboxStatus } from "../sandbox/controller";
import { ToolFrame } from "../sandbox/ToolFrame";
import { ExcerptPicker } from "../excerpts/ExcerptPicker";
import { asNewTool, type ToolRecord, type ToolVersionRecord, type VersionKind } from "../services/tools";
import { PermissionBadges } from "../tool/PermissionBadges";
import { AiBar, type GenerationState } from "./AiBar";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/classes";
import styles from "./WorkshopPage.module.css";

const c = classes(styles);

const CODE_KEY = "practice-lab:workshop-code";

/** Automatic repair attempts after a generated tool fails on load. */
const MAX_REPAIRS = 2;
/** How long a freshly generated tool is watched for errors before it counts as working. */
const CHECK_MS = 2_000;

interface LogEntry {
  id: number;
  level: "log" | "info" | "warn" | "error" | "debug" | "host";
  text: string;
}

interface VersionItem {
  id: string;
  number: number;
  label: string;
  tool: Tool;
}

type Subject =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "new" }
  | { kind: "template"; template: Template; tool: Tool }
  | { kind: "saved"; record: ToolRecord };

let nextLogId = 0;
const toItem = (version: ToolVersionRecord): VersionItem => ({ id: version.id, number: version.number, label: version.label, tool: version.tool });

/**
 * Build and change tools: AI prompt, live sandbox, tool file editor and console. Works on a new
 * tool (/new), one of yours (/t/:id/edit) or a template (/templates/:file/edit). Every result is
 * saved as a version; changing a template saves your own copy.
 */
export function WorkshopPage() {
  usePageMeta("Build a tool | Practice Lab", "Describe what you want to practice and AI builds a tool for it.", { index: false });
  const { id, file } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { tools, progress, lessons, analytics } = useServices();
  const ai = useAi();
  const { theme } = useTheme();

  const [subject, setSubject] = useState<Subject>({ kind: "loading" });
  const [versions, setVersions] = useState<VersionItem[]>([]);
  /** A passage of music for tools with "excerpt": true (see ExcerptPicker). */
  const [excerpt, setExcerpt] = useState<Excerpt | null>(null);
  const [versionId, setVersionId] = useState<string | null>(null);
  const [source, setSource] = useState("");
  const [tool, setTool] = useState<Tool | null>(null);
  const [parseError, setParseError] = useState("");
  const [running, setRunning] = useState(true);
  const [runKey, setRunKey] = useState(0);
  const [status, setStatus] = useState<SandboxStatus>("booting");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [gen, setGen] = useState<GenerationState>({ busy: false });
  // The code editor and console stay out of the way unless you open them; the choice is remembered.
  const [showCode, setShowCodeState] = useState(() => localStorage.getItem(CODE_KEY) === "open");
  const setShowCode = (open: boolean) => {
    localStorage.setItem(CODE_KEY, open ? "open" : "closed");
    setShowCodeState(open);
  };

  const subjectRef = useRef<Subject>(subject);
  subjectRef.current = subject;
  const runKeyRef = useRef(0);
  const runErrors = useRef<string[]>([]);
  const check = useRef<{ runKey: number; attempt: number; prompt?: string; tool: Tool } | null>(null);
  const abort = useRef<AbortController | null>(null);
  /** Set when we navigate to a tool we just saved, so the route change doesn't reload it. */
  const selfNavigated = useRef<string | null>(null);
  const handoff = location.state as { prompt?: string; lesson?: string; lessonLink?: LessonLink } | null;
  const pendingPrompt = useRef<string | null>(handoff?.prompt ?? null);
  const pendingLesson = useRef<string | null>(handoff?.lesson ?? null);
  /** Building for a lesson's plan item: the first tool built is linked to it. */
  const [lessonLink] = useState<LessonLink | null>(handoff?.lessonLink ?? null);
  const linkPending = useRef(lessonLink !== null);
  const keyAsked = useRef(false);
  /** Linking the built tool to its lesson failed: the tool to retry with, and why. */
  const [linkFailure, setLinkFailure] = useState<{ toolId: string; message: string } | null>(null);
  const [savedLessons, setSavedLessons] = useState<LessonRecord[]>([]);

  useEffect(() => {
    void lessons.list().then(setSavedLessons).catch(() => setSavedLessons([]));
  }, [lessons]);

  // ---------- running ----------

  const startRun = useCallback((next: Tool) => {
    setParseError("");
    setTool(next);
    setLogs([]);
    setStatus("booting");
    setRunning(true);
    runErrors.current = [];
    runKeyRef.current += 1;
    setRunKey(runKeyRef.current);
  }, []);

  const show = useCallback((next: Tool) => {
    setSource(serializeToolFile(next));
    check.current = null;
    startRun(next);
  }, [startRun]);

  // ---------- loading what the route points at ----------

  useEffect(() => {
    if (id && selfNavigated.current === id) {
      selfNavigated.current = null;
      return;
    }
    let live = true;
    void (async () => {
      if (file) {
        const template = TEMPLATES.find((t) => t.file === file);
        if (!template?.tool) return setSubject({ kind: "missing" });
        setSubject({ kind: "template", template, tool: template.tool });
        setVersions([{ id: "template", number: 0, label: "Template", tool: template.tool }]);
        setVersionId("template");
        show(template.tool);
        return;
      }
      if (id) {
        const [record, list] = await Promise.all([tools.get(id), tools.versions(id)]);
        if (!live) return;
        if (!record || list.length === 0) return setSubject({ kind: "missing" });
        setSubject({ kind: "saved", record });
        setVersions(list.map(toItem));
        setVersionId(record.currentVersionId);
        show((list.find((v) => v.id === record.currentVersionId) ?? list.at(-1)!).tool);
        return;
      }
      setSubject({ kind: "new" });
      setVersions([]);
      setVersionId(null);
      setTool(null);
      setSource("");
    })();
    return () => { live = false; };
  }, [id, file, tools, show]);

  // ---------- saving ----------

  /** Save a version and keep this page on the tool it belongs to (navigating if it's a new one). */
  async function save(next: Tool, label: string, kind: VersionKind, extra: { usage?: GenerateUsage; basedOn?: string } = {}) {
    const { record, version } = await tools.addVersion({ tool: next, label, kind, ...extra });
    const current = subjectRef.current;
    const sameTool = current.kind === "saved" && current.record.id === record.id;
    setSubject({ kind: "saved", record });
    setVersionId(version.id);
    if (sameTool) {
      setVersions((list) => [...list, toItem(version)]);
    } else {
      setVersions((await tools.versions(record.id)).map(toItem));
      selfNavigated.current = record.id;
      navigate(`/t/${record.id}/edit`, { replace: current.kind === "new" });
    }
    return version.tool;
  }

  /** The tool to change: yours as it is, or a fresh copy of a template. */
  function editableBase(): { base: Tool; basedOn?: string } | null {
    if (!tool) return null;
    const current = subjectRef.current;
    if (current.kind === "saved") return { base: tool };
    return { base: asNewTool(tool), basedOn: tool.manifest.id };
  }

  async function run(text = source) {
    let parsed: Tool;
    try {
      parsed = parseToolFile(text);
    } catch (error) {
      setParseError(error instanceof ToolFileError ? error.message : String(error));
      return;
    }
    check.current = null;
    const current = subjectRef.current;
    const unchanged = tool !== null && serializeToolFile(tool) === serializeToolFile(parsed);
    if (unchanged) return startRun(parsed);
    try {
      if (current.kind === "saved" && parsed.manifest.id === current.record.id) {
        startRun(await save(parsed, "Edited by hand", "edited"));
      } else {
        // A template edited by hand, or a new tool: save it as your own.
        const isTemplateId = TEMPLATES.some((t) => t.tool?.manifest.id === parsed.manifest.id);
        const own = isTemplateId ? asNewTool(parsed) : parsed;
        startRun(await save(own, current.kind === "template" ? "Copied and edited by hand" : "Written by hand", "edited", { basedOn: isTemplateId ? parsed.manifest.id : undefined }));
      }
    } catch (error) {
      setParseError((error as Error).message);
    }
  }

  async function chooseVersion(versionIdToShow: string) {
    const current = subjectRef.current;
    const version = versions.find((v) => v.id === versionIdToShow);
    if (!version) return;
    setVersionId(version.id);
    if (current.kind === "saved") setSubject({ kind: "saved", record: await tools.setCurrent(current.record.id, version.id) });
    show(version.tool);
  }

  // ---------- generation ----------

  async function generate(request: GenerateRequest, label: string, attempt: number, basedOn?: string) {
    const generator = ai.toolGenerator();
    if (!generator) {
      ai.openKeySettings();
      return;
    }
    if (!ModelIdSchema.safeParse(ai.model).success) {
      setGen({ busy: false, error: `"${ai.model}" isn't a valid OpenRouter model id (like anthropic/claude-opus-5.5).` });
      return;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setGen({ busy: true, message: "Starting…" });
    const started = performance.now();
    analytics.count("gen_started");
    try {
      const result = await generator.generate({ ...request, model: ai.model, effort: ai.effort, ...(ai.about ? { about: ai.about } : {}) }, (event) => {
        if (event.type === "status") setGen((s) => ({ ...s, message: event.message }));
        if (event.type === "progress") setGen((s) => ({ ...s, chars: event.chars }));
      }, controller.signal);
      analytics.count("gen_completed");
      analytics.count("gen_ms", performance.now() - started);
      if (result.usage?.cost) analytics.count("gen_cost_micro_usd", result.usage.cost * 1e6);
      const kind: VersionKind = request.mode === "create" ? "created" : request.mode === "repair" ? "repaired" : "changed";
      const saved = await save(result.tool, label, kind, { usage: result.usage, basedOn });
      const linked = request.mode === "create" && (await linkToLesson(saved.manifest.id));
      setGen({ busy: false, summary: `${result.summary || "Your tool is ready."}${linked ? " It's linked to your lesson plan." : ""}`, usage: result.usage });
      setSource(serializeToolFile(saved));
      startRun(saved);
      check.current = { runKey: runKeyRef.current, attempt, prompt: "prompt" in request ? request.prompt : undefined, tool: saved };
    } catch (error) {
      if (!controller.signal.aborted) analytics.count("gen_failed");
      setGen({ busy: false, error: controller.signal.aborted ? "Cancelled." : (error as Error).message });
    } finally {
      if (abort.current === controller) abort.current = null;
      if (generator.kind === "free") ai.refreshFree();
    }
  }

  /**
   * Point the lesson's plan item at the tool just built. Stays pending until it works; a failure is
   * shown in the lesson banner with a way to try again.
   */
  async function linkToLesson(toolId: string) {
    if (!lessonLink || !linkPending.current) return false;
    try {
      const lesson = await lessons.get(lessonLink.lessonId);
      if (!lesson || !lesson.plan.some((item) => item.id === lessonLink.itemId)) {
        linkPending.current = false; // the lesson or item is gone: nothing to link
        return false;
      }
      await lessons.save({ ...lesson, plan: lesson.plan.map((item) => (item.id === lessonLink.itemId ? { ...item, toolId } : item)) });
      linkPending.current = false;
      setLinkFailure(null);
      return true;
    } catch (error) {
      setLinkFailure({ toolId, message: (error as Error).message });
      return false;
    }
  }

  function repair(errors: string[], prompt: string | undefined, attempt: number, base?: Tool) {
    const editable = base ? { base } : editableBase();
    if (!editable) return;
    void generate({ mode: "repair", base: editable.base, errors: errors.slice(0, 20), prompt }, attempt > 1 ? `Automatic fix ${attempt}` : "Fixed errors", attempt, editable.basedOn);
  }

  // A prompt handed over from the library starts building as soon as the AI settings are known.
  useEffect(() => {
    const prompt = pendingPrompt.current;
    if (!prompt || !ai.ready || subject.kind !== "new") return;
    // No key yet: ask for one and keep the request (and its lesson) until a key is saved.
    if (ai.toolSource === "none") {
      if (!keyAsked.current) ai.openKeySettings();
      keyAsked.current = true;
      return;
    }
    pendingPrompt.current = null;
    const lesson = pendingLesson.current ?? undefined;
    navigate(".", { replace: true, state: null });
    void generate({ mode: "create", prompt, lesson }, `Built: ${prompt}`, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai.ready, ai.toolSource, subject.kind]);

  /** After a generated tool has run for a moment: done, or send its errors back for a fix. */
  const verifyRef = useRef<() => void>(() => {});
  verifyRef.current = () => {
    const pending = check.current;
    if (!pending || pending.runKey !== runKeyRef.current) return;
    check.current = null;
    const errors = [...new Set(runErrors.current)];
    if (errors.length === 0) return;
    if (pending.attempt >= MAX_REPAIRS) {
      setGen((s) => ({ ...s, error: `The tool still has errors after ${MAX_REPAIRS} automatic fixes. Use "Fix with AI" to try again, or change your request.` }));
      return;
    }
    setGen((s) => ({ ...s, summary: undefined }));
    repair(errors, pending.prompt, pending.attempt + 1, pending.tool);
  };

  const addLog = useCallback((level: LogEntry["level"], text: string) => {
    setLogs((current) => [...current.slice(-299), { id: ++nextLogId, level, text }]);
  }, []);

  const onEvent = useCallback((event: SandboxEvent) => {
    switch (event.kind) {
      case "status":
        setStatus(event.status);
        if (event.reason) addLog("host", event.reason);
        if (event.status === "running" && check.current?.runKey === runKeyRef.current) {
          window.setTimeout(() => verifyRef.current(), CHECK_MS);
        }
        if (event.status === "unresponsive" || event.status === "navigated") {
          runErrors.current.push(event.reason ?? `The tool was stopped (${event.status}).`);
          verifyRef.current();
        }
        break;
      case "console":
        addLog(event.level, event.message);
        if (event.level === "error" || (event.level === "warn" && event.message.startsWith("Blocked by the sandbox"))) runErrors.current.push(event.message);
        break;
      case "error": {
        const text = `${event.source === "promise" ? "" : "Error: "}${event.message}${event.line ? ` (line ${event.line})` : ""}`;
        addLog("error", text);
        runErrors.current.push(text);
        break;
      }
      case "host":
        addLog("host", event.message);
        break;
    }
  }, [addLog]);

  const statusLabel = useMemo(() => (running ? status : "stopped"), [running, status]);
  const errorLines = logs.filter((l) => l.level === "error" || (l.level === "warn" && l.text.startsWith("Blocked by the sandbox")));

  if (subject.kind === "loading") return <main className={c("page")} />;
  if (subject.kind === "missing") {
    return (
      <main className={c("page narrow")}>
        <h1>Tool not found</h1>
        <p className={c("muted")}>It may have been deleted. <Link to="/">Back to the library</Link>.</p>
      </main>
    );
  }

  return (
    <main className={c("page workshop")}>
      <AiBar
        initialPrompt={pendingPrompt.current ?? undefined}
        initialLesson={pendingLesson.current ?? undefined}
        savedLessons={savedLessons}
        hasTool={tool !== null}
        state={gen}
        model={ai.model}
        effort={ai.effort}
        models={ai.models}
        keySource={ai.toolSource}
        onModelChange={ai.setModel}
        onEffortChange={ai.setEffort}
        onOpenKey={ai.openKeySettings}
        onCreate={(prompt, lesson) => void generate({ mode: "create", prompt, lesson: lesson.trim() || undefined }, `Built: ${prompt}`, 0)}
        onRefine={(prompt) => {
          const editable = editableBase();
          if (editable) void generate({ mode: "refine", prompt, base: editable.base }, `Changed: ${prompt}`, 0, editable.basedOn);
        }}
        onCancel={() => abort.current?.abort()}
      />

      {lessonLink && (
        <p className={c("banner")} data-testid="lesson-banner">
          Building a tool for your lesson <strong>{lessonLink.lessonTitle}</strong>. <Link to={`/lessons/${lessonLink.lessonId}`}>Back to the lesson</Link>
        {linkFailure && (
            <>
              {" "}<span className={c("error")}>Couldn't link the tool to the lesson ({linkFailure.message}).</span>{" "}
              <button type="button" className={c("link")} data-testid="retry-link"
                onClick={() => void linkToLesson(linkFailure.toolId).then((ok) => ok && setGen((g) => ({ ...g, summary: "It's linked to your lesson plan." })))}>
                Try again
              </button>
            </>
          )}
        </p>
      )}

      {subject.kind === "template" && (
        <p className={c("banner")} data-testid="template-banner">
          This is the <strong>{subject.tool.manifest.title}</strong> template. Changes you make are saved as your own copy.
        </p>
      )}

      <div className={c("pg-toolbar")}>
        <div>
          <p className={c("crumbs")}>
            <Link to="/">Library</Link>
            {subject.kind === "saved" && <> / <Link to={`/t/${subject.record.id}`}>Open tool</Link></>}
          </p>
          <h1>{tool?.manifest.title ?? "New tool"}</h1>
          <p>{tool?.manifest.description} {tool && <PermissionBadges permissions={tool.manifest.permissions} />}</p>
        </div>
        <div className={c("pg-actions")}>
          {versions.length > 1 && (
            <select aria-label="Version" data-testid="versions" value={versionId ?? ""} onChange={(event) => void chooseVersion(event.target.value)}>
              {versions.map((v) => (
                <option key={v.id} value={v.id}>{`v${v.number} · ${v.label.length > 40 ? `${v.label.slice(0, 40)}…` : v.label}`}</option>
              ))}
            </select>
          )}
          {tool && <span className={c(`pg-status ${statusLabel}`)} data-testid="status">{statusLabel}</span>}
          {tool && <button type="button" onClick={() => startRun(tool)}>Restart</button>}
          {tool && <button type="button" onClick={() => setRunning(false)} disabled={!running}>Stop</button>}
          {tool && <button type="button" onClick={() => downloadTool(tool)}>Export</button>}
          <button type="button" data-testid="show-code" aria-expanded={showCode} onClick={() => setShowCode(!showCode)}>
            {showCode ? "Hide code" : "Show code"}
          </button>
        </div>
      </div>

      {!showCode && errorLines.length > 0 && tool && (
        <div className={c("pg-error-bar")} role="alert">
          <span>{errorLines.length === 1 ? "The tool reported an error" : `The tool reported ${errorLines.length} errors`}: {errorLines.at(-1)!.text}</span>
          <div className={c("row")}>
            {ai.toolSource !== "none" && (
              <button type="button" data-testid="fix-with-ai" disabled={gen.busy} onClick={() => repair(errorLines.map((l) => l.text), undefined, 1)}>Fix with AI</button>
            )}
            <button type="button" onClick={() => setShowCode(true)}>Show console</button>
          </div>
        </div>
      )}

      {tool?.manifest.excerpt && <ExcerptPicker toolKey={`workshop:${tool.manifest.id}`} onChange={setExcerpt} />}
      <div className={c(`pg-stage${showCode ? "" : " tall"}`)}>
        {tool && running ? (
          <ToolFrame key={runKey} tool={tool} theme={theme} progress={progress} onEvent={onEvent} excerpt={tool.manifest.excerpt ? excerpt : null} />
        ) : (
          <div className={c("pg-stopped")}>
            {tool ? (
              <>
                <p>Tool stopped.</p>
                <button type="button" className={c("primary")} onClick={() => startRun(tool)}>Run</button>
              </>
            ) : (
              <p className={c("muted")}>
                Describe a tool above to build it, <Link to="/">start from a template</Link>, or{" "}
                <button type="button" className={c("link")} onClick={() => setShowCode(true)}>paste a tool file</button>.
              </p>
            )}
          </div>
        )}
      </div>

      {showCode && <div className={c("pg-panels")}>
        <section className={c("pg-panel")}>
          <div className={c("pg-panel-head")}>
            <h2>Tool file</h2>
            <button type="button" className={c("primary")} data-testid="run" onClick={() => void run()}>Run</button>
          </div>
          <textarea
            data-testid="source"
            spellCheck={false}
            value={source}
            placeholder="Paste or write a tool file here and press Run."
            onChange={(event) => setSource(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") void run();
            }}
          />
          {parseError && <p className={c("pg-error")} role="alert">{parseError}</p>}
        </section>
        <section className={c("pg-panel")}>
          <div className={c("pg-panel-head")}>
            <h2>Console</h2>
            <div className={c("row")}>
              {errorLines.length > 0 && tool && ai.toolSource !== "none" && (
                <button type="button" data-testid="fix-with-ai" disabled={gen.busy} onClick={() => repair(errorLines.map((l) => l.text), undefined, 1)}>
                  Fix with AI
                </button>
              )}
              <button type="button" onClick={() => setLogs([])}>Clear</button>
            </div>
          </div>
          <ol className={c("pg-console")} data-testid="console">
            {logs.length === 0 && <li className={c("empty")}>No output yet.</li>}
            {logs.map((entry) => (
              <li key={entry.id} className={c(entry.level)}>{entry.text}</li>
            ))}
          </ol>
        </section>
      </div>}
    </main>
  );
}
