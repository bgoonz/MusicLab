import { ToolFileError, parseToolFile, type Theme, type Tool } from "@practice-lab/protocol";
import { useCallback, useMemo, useState } from "react";
import type { SandboxEvent, SandboxStatus } from "../sandbox/controller";
import { ToolFrame } from "../sandbox/ToolFrame";
import { LocalProgressRepository } from "../services/progress";
import { DEFAULT_TEMPLATE, TEMPLATES, groupByCategory, type Template } from "./templates";

const GROUPS = groupByCategory(TEMPLATES);

interface LogEntry {
  id: number;
  level: "log" | "info" | "warn" | "error" | "debug" | "host";
  text: string;
}

const progress = new LocalProgressRepository();
let logId = 0;

function initialTheme(): Theme {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Developer playground for the sandbox and SDK: run examples or paste a tool file. */
export function Playground() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [selected, setSelected] = useState<Template>(DEFAULT_TEMPLATE);
  const [source, setSource] = useState(DEFAULT_TEMPLATE.source);
  const [tool, setTool] = useState<Tool | null>(DEFAULT_TEMPLATE.tool);
  const [parseError, setParseError] = useState("");
  const [running, setRunning] = useState(true);
  const [runKey, setRunKey] = useState(0);
  const [status, setStatus] = useState<SandboxStatus>("booting");
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const addLog = useCallback((level: LogEntry["level"], text: string) => {
    setLogs((current) => [...current.slice(-299), { id: ++logId, level, text }]);
  }, []);

  const onEvent = useCallback((event: SandboxEvent) => {
    switch (event.kind) {
      case "status":
        setStatus(event.status);
        if (event.reason) addLog("host", event.reason);
        break;
      case "console":
        addLog(event.level, event.message);
        break;
      case "error":
        addLog("error", `${event.source === "promise" ? "" : "Error: "}${event.message}${event.line ? ` (line ${event.line})` : ""}`);
        break;
      case "host":
        addLog("host", event.message);
        break;
    }
  }, [addLog]);

  function run(text = source) {
    try {
      const parsed = parseToolFile(text);
      setParseError("");
      setTool(parsed);
      setLogs([]);
      setStatus("booting");
      setRunning(true);
      setRunKey((key) => key + 1);
    } catch (error) {
      setParseError(error instanceof ToolFileError ? error.message : String(error));
    }
  }

  function choose(template: Template) {
    setSelected(template);
    setSource(template.source);
    run(template.source);
  }

  const statusLabel = useMemo(() => (running ? status : "stopped"), [running, status]);

  return (
    <div className="playground" data-theme={theme}>
      <header className="pg-header">
        <div className="pg-brand">
          <span className="pg-mark">♪</span>
          <span>Practice Lab</span>
          <span className="pg-tag">sandbox playground</span>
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
          <div className="pg-toolbar">
            <div>
              <h1>{tool?.manifest.title ?? "No tool"}</h1>
              <p>{tool?.manifest.description}</p>
            </div>
            <div className="pg-actions">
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
                <button type="button" onClick={() => setLogs([])}>Clear</button>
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
    </div>
  );
}
