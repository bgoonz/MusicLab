import {
  createOpenRouterModel,
  generateTool,
  listModels as listModelsDirect,
  type GenerateResult,
  type GeneratorSources,
} from "@practice-lab/generator";
import type { GenerateEvent, GenerateRequest, ModelInfo, ServerStatus } from "@practice-lab/protocol";
import reference from "../../../../packages/sdk/REFERENCE.md?raw";
import conventions from "../../../../templates/README.md?raw";
import { TEMPLATES } from "../playground/templates";

/**
 * Generates tools either in the browser with the user's own OpenRouter key (the key goes only to
 * openrouter.ai) or through the app's server with the deployment's key. The app only sees this
 * interface; a hosted backend (e.g. a Cloud Function) is another implementation.
 */
export interface ToolGenerator {
  readonly kind: "browser" | "server";
  generate(request: GenerateRequest, onEvent: (event: GenerateEvent) => void, signal: AbortSignal): Promise<GenerateResult>;
}

const sources: GeneratorSources = {
  reference,
  conventions,
  templates: TEMPLATES.map((t) => ({ file: `${t.file}.html`, source: t.source })),
};

export function browserGenerator(apiKey: string): ToolGenerator {
  const chat = createOpenRouterModel({ apiKey, referer: window.location.origin });
  return {
    kind: "browser",
    generate: (request, onEvent, signal) => generateTool(request, { chat, sources, onEvent, signal }),
  };
}

export function serverGenerator(): ToolGenerator {
  return {
    kind: "server",
    async generate(request, onEvent, signal) {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
        signal,
      });
      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `The server couldn't generate (${response.status}).`);
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        buffer += value ?? "";
        const lines = buffer.split("\n");
        buffer = done ? "" : lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as GenerateEvent;
          if (event.type === "tool") return { tool: event.tool, summary: event.summary, usage: event.usage };
          if (event.type === "error") throw new Error(event.message);
          onEvent(event);
        }
        if (done) throw new Error("The server ended the response without a tool.");
      }
    },
  };
}

/** The server's status, or null when no API server is running. */
export async function fetchServerStatus(): Promise<ServerStatus | null> {
  try {
    const response = await fetch("/api/status");
    return response.ok ? ((await response.json()) as ServerStatus) : null;
  } catch {
    return null;
  }
}

/** Models for the picker: through the server when it's up, otherwise straight from OpenRouter. */
export async function fetchModels(): Promise<ModelInfo[]> {
  try {
    const response = await fetch("/api/models");
    if (response.ok) return (await response.json()) as ModelInfo[];
  } catch {
    // fall through
  }
  return listModelsDirect();
}
