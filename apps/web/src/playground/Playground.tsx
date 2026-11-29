import { DEFAULT_MODEL } from "@practice-lab/generator";
import {
  EFFORTS,
  ModelIdSchema,
  ToolFileError,
  parseToolFile,
  serializeToolFile,
  type Effort,
  type GenerateRequest,
  type ModelInfo,
  type ServerStatus,
  type Theme,
  type Tool,
} from "@practice-lab/protocol";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SandboxEvent, SandboxStatus } from "../sandbox/controller";
import { ToolFrame } from "../sandbox/ToolFrame";
import { browserGenerator, fetchModels, fetchServerStatus, serverGenerator } from "../services/generation";
import { LocalProgressRepository } from "../services/progress";
import { BrowserSecretStore } from "../services/secrets";
import { AiBar, type GenerationState, type KeySource } from "./AiBar";
import { KeySettings } from "./KeySettings";
import { DEFAULT_TEMPLATE, TEMPLATES, groupByCategory, type Template } from "./templates";

const GROUPS = groupByCategory(TEMPLATES);
const progress = new LocalProgressRepository();
const secrets = new BrowserSecretStore();
const KEY_NAME = "openrouter";
const SETTINGS = "practice-lab:ai-settings";
/** Automatic repair attempts after a generated tool fails on load. */
const MAX_REPAIRS = 2;
/** How long a freshly generated tool is watched for errors before it counts as working. */
const CHECK_MS = 2_000;

interface LogEntry {
  id: number;
  level: "log" | "info" | "warn" | "error" | "debug" | "host";
  text: string;
}

interface Version {
  id: number;
  tool: Tool;
  label: string;
}

let nextId = 0;

function initialTheme(): Theme {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function savedSettings(): { model?: string; effort?: Effort } {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS) ?? "{}") as { model?: string; effort?: Effort };
  } catch {
    return {};
  }
}

/** Developer playground: run templates, edit tool files, and build or change tools with AI. */
export function Playground() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [selected, setSelected] = useState<Template | null>(DEFAULT_TEMPLATE);
  const [source, setSource] = useState(DEFAULT_TEMPLATE.source);
  const [tool, setTool] = useState<Tool | null>(DEFAULT_TEMPLATE.tool);
  const [parseError, setParseError] = useState("");
  const [running, setRunning] = useState(true);
  const [runKey, setRunKey] = useState(0);
  const [status, setStatus] = useState<SandboxStatus>("booting");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [versions, setVersions] = useState<Version[]>(() =>
    DEFAULT_TEMPLATE.tool ? [{ id: ++nextId, tool: DEFAULT_TEMPLATE.tool, label: "Template" }] : []);
  const [versionId, setVersionId] = useState<number | null>(versions[0]?.id ?? null);

  // AI settings and state
  const [model, setModel] = useState(() => savedSettings().model ?? DEFAULT_MODEL);
  const [effort, setEffort] = useState<Effort>(() => savedSettings().effort ?? "high");
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [server, setServer] = useState<ServerStatus | null>(null);
  const [keyOpen, setKeyOpen] = useState(false);
  const [gen, setGen] = useState<GenerationState>({ busy: false });

  const runKeyRef = useRef(0);
  const runErrors = useRef<string[]>([]);
  const check = useRef<{ runKey: number; attempt: number; prompt?: string; tool: Tool } | null>(null);
  const abort = useRef<AbortController | null>(null);

  const keySource: KeySource = apiKey ? "browser" : server?.configured ? "server" : "none";

  useEffect(() => {
    void secrets.get(KEY_NAME).then(setApiKey);
    void fetchServerStatus().then((status) => {
      setServer(status);
      if (status && !savedSettings().model) setModel(status.defaultModel);
      if (status && !savedSettings().effort) setEffort(status.defaultEffort);
    });
    fetchModels().then(setModels).catch(() => setModels([]));
  }, []);

  useEffect(() => {
    localStorage.setItem(SETTINGS, JSON.stringify({ model, effort }));
  }, [model, effort]);

  const addLog = useCallback((level: LogEntry["level"], text: string) => {
    setLogs((current) => [...current.slice(-299), { id: ++nextId, level, text }]);
  }, []);

  // ---------- running tools ----------

  function startRun(next: Tool) {
    setParseError("");
    setTool(next);
    setLogs([]);
    setStatus("booting");
    setRunning(true);
    runErrors.current = [];
    runKeyRef.current += 1;
    setRunKey(runKeyRef.current);
  }

  function pushVersion(next: Tool, label: string, reset = false) {
    const version = { id: ++nextId, tool: next, label };
    setVersions((current) => (reset ? [version] : [...current, version]));
    setVersionId(version.id);
  }

  function run(text = source) {
    try {
      const parsed = parseToolFile(text);
      const current = versions.find((v) => v.id === versionId);
      if (!current || serializeToolFile(current.tool) !== serializeToolFile(parsed)) pushVersion(parsed, "Edited by hand", !current);
      check.current = null;
      startRun(parsed);
    } catch (error) {
      setParseError(error instanceof ToolFileError ? error.message : String(error));
    }
  }

  function choose(template: Template) {
    setSelected(template);
    setSource(template.source);
    check.current = null;
    if (!template.tool) return run(template.source);
    pushVersion(template.tool, "Template", true);
    startRun(template.tool);
  }

  function chooseVersion(id: number) {
    const version = versions.find((v) => v.id === id);
    if (!version) return;
    setVersionId(id);
    setSource(serializeToolFile(version.tool));
    check.current = null;
    startRun(version.tool);
  }

  // ---------- generation ----------

  async function generate(request: GenerateRequest, label: string, attempt: number) {
    const generator = apiKey ? browserGenerator(apiKey) : server?.configured ? serverGenerator() : null;
    if (!generator) {
      setKeyOpen(true);
      return;
    }
    if (!ModelIdSchema.safeParse(model).success) {
      setGen({ busy: false, error: `"${model}" isn't a valid OpenRouter model id (like anthropic/claude-opus-5.5).` });
      return;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setGen({ busy: true, message: "Starting…" });
    try {
      const result = await generator.generate({ ...request, model, effort }, (event) => {
        if (event.type === "status") setGen((s) => ({ ...s, message: event.message }));
        if (event.type === "progress") setGen((s) => ({ ...s, chars: event.chars }));
      }, controller.signal);
      setGen({ busy: false, summary: result.summary || "Your tool is ready.", usage: result.usage });
      setSelected(null);
      setSource(serializeToolFile(result.tool));
      pushVersion(result.tool, label, request.mode === "create");
      startRun(result.tool);
      check.current = { runKey: runKeyRef.current, attempt, prompt: "prompt" in request ? request.prompt : undefined, tool: result.tool };
    } catch (error) {
      setGen({ busy: false, error: controller.signal.aborted ? "Cancelled." : (error as Error).message });
    } finally {
      if (abort.current === controller) abort.current = null;
    }
  }

  function repair(base: Tool, errors: string[], prompt: string | undefined, attempt: number) {
    void generate({ mode: "repair", base, errors: errors.slice(0, 20), prompt }, attempt > 1 ? `Automatic fix ${attempt}` : "Fixed errors", attempt);
  }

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
    repair(pending.tool, errors, pending.prompt, pending.attempt + 1);
  };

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
  const errorCount = logs.filter((l) => l.level === "error" || (l.level === "warn" && l.text.startsWith("Blocked by the sandbox"))).length;

  return (
    <div className="playground" data-theme={theme}>
      <header className="pg-header">
        <div className="pg-brand">
          <span className="pg-mark">♪</span>
          <span>Practice Lab</span>
          <span className="pg-tag">playground</span>
        </div>
        <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
          {theme === "dark" ? "Light" : "Dark"} theme
        </button>
      </header>

      <div className="pg-layout">
        <nav className="pg-sidebar" aria-label="Templates">
          {GROUPS.map((group) => (
            <div className="pg-group" key={group.category}>
              <h2>{group.category}</h2>
              {group.templates.map((template) => (
                <button
                  key={template.file}
                  type="button"
                  className={template === selected ? "pg-example active" : "pg-example"}
                  onClick={() => choose(template)}
                >
                  {template.tool?.manifest.title ?? template.file}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <main className="pg-main">
          <AiBar
            hasTool={tool !== null}
            state={gen}
            model={model}
            effort={effort}
            models={models}
            keySource={keySource}
            onModelChange={setModel}
            onEffortChange={(value) => EFFORTS.includes(value) && setEffort(value)}
            onOpenKey={() => setKeyOpen(true)}
            onCreate={(prompt, lesson) => void generate({ mode: "create", prompt, lesson: lesson.trim() || undefined }, `Built: ${prompt}`, 0)}
            onRefine={(prompt) => tool && void generate({ mode: "refine", prompt, base: tool }, `Changed: ${prompt}`, 0)}
            onCancel={() => abort.current?.abort()}
          />

          <div className="pg-toolbar">
            <div>
              <h1>{tool?.manifest.title ?? "No tool"}</h1>
              <p>{tool?.manifest.description}</p>
            </div>
            <div className="pg-actions">
              {versions.length > 1 && (
                <select aria-label="Version" data-testid="versions" value={versionId ?? ""} onChange={(event) => chooseVersion(Number(event.target.value))}>
                  {versions.map((v, i) => (
                    <option key={v.id} value={v.id}>{`v${i + 1} · ${v.label.length > 40 ? `${v.label.slice(0, 40)}…` : v.label}`}</option>
                  ))}
                </select>
              )}
              <span className={`pg-status ${statusLabel}`} data-testid="status">{statusLabel}</span>
              <button type="button" onClick={() => run()}>Restart</button>
              <button type="button" onClick={() => setRunning(false)} disabled={!running}>Stop</button>
            </div>
          </div>

          <div className="pg-stage">
            {tool && running ? (
              <ToolFrame key={runKey} tool={tool} theme={theme} progress={progress} onEvent={onEvent} />
            ) : (
              <div className="pg-stopped">
                <p>{tool ? "Tool stopped." : "Fix the tool file to run it."}</p>
                {tool && <button type="button" className="primary" onClick={() => run()}>Run</button>}
              </div>
            )}
          </div>

          <div className="pg-panels">
            <section className="pg-panel">
              <div className="pg-panel-head">
                <h2>Tool file</h2>
                <button type="button" className="primary" data-testid="run" onClick={() => run()}>Run</button>
              </div>
              <textarea
                data-testid="source"
                spellCheck={false}
                value={source}
                onChange={(event) => setSource(event.target.value)}
                onKeyDown={(event) => {
                  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") run();
                }}
              />
              {parseError && <p className="pg-error" role="alert">{parseError}</p>}
            </section>
            <section className="pg-panel">
              <div className="pg-panel-head">
                <h2>Console</h2>
                <div className="row">
                  {errorCount > 0 && tool && keySource !== "none" && (
                    <button
                      type="button"
                      data-testid="fix-with-ai"
                      disabled={gen.busy}
                      onClick={() => repair(tool, logs.filter((l) => l.level === "error" || l.level === "warn").map((l) => l.text), undefined, 1)}
                    >
                      Fix with AI
                    </button>
                  )}
                  <button type="button" onClick={() => setLogs([])}>Clear</button>
                </div>
              </div>
              <ol className="pg-console" data-testid="console">
                {logs.length === 0 && <li className="empty">No output yet.</li>}
                {logs.map((entry) => (
                  <li key={entry.id} className={entry.level}>{entry.text}</li>
                ))}
              </ol>
            </section>
          </div>
        </main>
      </div>

      {keyOpen && (
        <KeySettings
          savedKey={apiKey}
          server={server}
          onClose={() => setKeyOpen(false)}
          onSave={async (key) => {
            await secrets.set(KEY_NAME, key);
            setApiKey(key);
          }}
          onRemove={async () => {
            await secrets.remove(KEY_NAME);
            setApiKey(null);
          }}
        />
      )}
    </div>
  );
}
