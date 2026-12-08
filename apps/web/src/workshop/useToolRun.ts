import type { Tool } from "@practice-lab/protocol";
import { useCallback, useRef, useState } from "react";
import type { SandboxEvent, SandboxStatus } from "../sandbox/controller";

/** How long a watched run is given to show errors before it counts as working. */
const CHECK_MS = 2_000;

export interface LogEntry {
  id: number;
  level: "log" | "info" | "warn" | "error" | "debug" | "host";
  text: string;
}

let nextLogId = 0;

const isErrorLine = (level: LogEntry["level"], text: string) =>
  level === "error" ||
  (level === "warn" && text.startsWith("Blocked by the sandbox"));

/**
 * The tool running in the workshop's sandbox: what runs, whether it's running, its console, and the
 * errors it reported. `watch` checks a run once it has had a moment to start (see generation's
 * automatic fixes).
 */
export function useToolRun() {
  const [tool, setTool] = useState<Tool | null>(null);
  const [running, setRunning] = useState(true);
  const [runKey, setRunKey] = useState(0);
  const [status, setStatus] = useState<SandboxStatus>("booting");
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const runKeyRef = useRef(0);
  const runErrors = useRef<string[]>([]);
  const watcher = useRef<{
    runKey: number;
    onSettled: (errors: string[]) => void;
  } | null>(null);

  /** Run a tool from the start, with a fresh console. Stops watching any earlier run. */
  const start = useCallback((next: Tool) => {
    setTool(next);
    setLogs([]);
    setStatus("booting");
    setRunning(true);
    runErrors.current = [];
    watcher.current = null;
    runKeyRef.current += 1;
    setRunKey(runKeyRef.current);
  }, []);

  /** No tool at all (a new, empty workshop). */
  const clear = useCallback(() => setTool(null), []);

  /** Call `onSettled` once with the current run's errors (if any) after it has run for a moment. */
  const watch = useCallback((onSettled: (errors: string[]) => void) => {
    watcher.current = { runKey: runKeyRef.current, onSettled };
  }, []);

  const settle = useCallback(() => {
    const pending = watcher.current;
    if (!pending || pending.runKey !== runKeyRef.current) return;
    watcher.current = null;
    const errors = [...new Set(runErrors.current)];
    if (errors.length > 0) pending.onSettled(errors);
  }, []);

  const addLog = useCallback((level: LogEntry["level"], text: string) => {
    setLogs((current) => [
      ...current.slice(-299),
      { id: ++nextLogId, level, text },
    ]);
  }, []);

  const onEvent = useCallback(
    (event: SandboxEvent) => {
      switch (event.kind) {
        case "status":
          setStatus(event.status);
          if (event.reason) addLog("host", event.reason);
          if (
            event.status === "running" &&
            watcher.current?.runKey === runKeyRef.current
          ) {
            window.setTimeout(settle, CHECK_MS);
          }
          if (event.status === "unresponsive" || event.status === "navigated") {
            runErrors.current.push(
              event.reason ?? `The tool was stopped (${event.status}).`,
            );
            settle();
          }
          break;
        case "console":
          addLog(event.level, event.message);
          if (isErrorLine(event.level, event.message))
            runErrors.current.push(event.message);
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
    },
    [addLog, settle],
  );

  return {
    tool,
    running,
    runKey,
    /** What the status badge shows. */
    statusLabel: running ? status : "stopped",
    logs,
    /** Console lines that count as the tool's errors. */
    errorLines: logs.filter((line) => isErrorLine(line.level, line.text)),
    start,
    stop: useCallback(() => setRunning(false), []),
    clear,
    clearLogs: useCallback(() => setLogs([]), []),
    watch,
    onEvent,
  };
}
