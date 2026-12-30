import type { Tool } from "@practice-lab/protocol";
import { useEffect, useState } from "react";
import { pageRead } from "../../app/load-state";
import { loadTemplate, loadedTemplate } from "./templates";

/**
 * A template's whole tool for a page that runs it: `tool` is undefined while its HTML loads and null
 * when there's no such template. A download that fails is `error` (with `retry`), never "no such
 * template" (pass 3, E-3). Right away when it was preloaded (main.tsx preloads the landing page's template).
 */
export function useTemplateLoad(file: string | null): {
  tool: Tool | null | undefined;
  error: unknown;
  retry: () => void;
} {
  const [tool, setTool] = useState<Tool | null | undefined>(() =>
    file ? loadedTemplate(file) : null,
  );
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setError(null);
    if (!file) return setTool(null);
    const ready = loadedTemplate(file);
    setTool(ready);
    if (ready !== undefined) return;
    let live = true;
    pageRead(() => loadTemplate(file)).then(
      (next) => {
        if (live) setTool(next);
      },
      (e: unknown) => {
        if (live) setError(e ?? new Error("No answer"));
      },
    );
    return () => {
      live = false;
    };
  }, [file, attempt]);
  return { tool, error, retry: () => setAttempt((n) => n + 1) };
}

/** The tool alone, for a page where a failed download simply leaves it out (About's demo). */
export function useTemplateTool(file: string | null): Tool | null | undefined {
  return useTemplateLoad(file).tool;
}
