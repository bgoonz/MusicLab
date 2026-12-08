import type { Tool } from "@practice-lab/protocol";
import { useEffect, useState } from "react";
import { loadTemplate, loadedTemplate } from "./templates";

/**
 * A template's whole tool for a page that runs it: undefined while its HTML loads, null when there's
 * no such template. Right away when it was preloaded (main.tsx preloads the landing page's template).
 */
export function useTemplateTool(file: string | null): Tool | null | undefined {
  const [tool, setTool] = useState<Tool | null | undefined>(() =>
    file ? loadedTemplate(file) : null,
  );
  useEffect(() => {
    if (!file) return setTool(null);
    const ready = loadedTemplate(file);
    setTool(ready);
    if (ready !== undefined) return;
    let live = true;
    loadTemplate(file).then(
      (next) => {
        if (live) setTool(next);
      },
      () => {
        if (live) setTool(null);
      },
    );
    return () => {
      live = false;
    };
  }, [file]);
  return tool;
}
