import {
  createOpenRouterModel,
  digestLesson,
  generateTool,
  planPractice,
  summarizeTemplates,
  type GeneratorSources,
} from "@practice-lab/generator";
import reference from "../../../../../../packages/sdk/REFERENCE.md?raw";
import conventions from "../../../../../../templates/README.md?raw";
import { loadTemplateSources } from "../../../library/templates/templates";
import {
  currentTemplateStatus,
  templateIsExample,
} from "../../../library/templates/template-status";
import { loadAgain } from "../../../sandbox/tool-view/starting/load-again";
import type { ToolGenerator } from "./generation";

/**
 * Generation in the browser with the person's own OpenRouter key (the key goes only to openrouter.ai).
 * Its own chunk: the SDK reference and the templates' HTML are only needed for these requests.
 */
// One-tool versions of curated examples that a merge made longer (GeneratorSources.examples).
const exampleFiles = import.meta.glob<string>(
  "../../../../../../packages/generator/examples/*.html",
  { query: "?raw", import: "default", eager: true },
);

// Once; a download that failed is tried again with the next request.
const loadSources = loadAgain(async (): Promise<GeneratorSources> => {
  const templates = await loadTemplateSources();
  return {
    reference,
    conventions,
    templates: templates.map((t) => ({
      file: `${t.file}.html`,
      source: t.source,
    })),
    examples: Object.entries(exampleFiles).map(([path, source]) => ({
      file: path.replace(/^.*\//, ""),
      source,
    })),
  };
});

export async function createBrowserGenerator(
  apiKey: string,
): Promise<ToolGenerator> {
  const all = await loadSources();
  // Templates an admin hid or deleted aren't examples or suggestions for the AI (the Worker does the same).
  const status = currentTemplateStatus();
  const loaded: GeneratorSources = {
    ...all,
    templates: all.templates.filter(({ file }) =>
      templateIsExample(status, file.replace(/\.html$/, "")),
    ),
  };
  const templateSummaries = summarizeTemplates(loaded.templates);
  const chat = createOpenRouterModel({
    apiKey,
    referer: window.location.origin,
  });
  return {
    kind: "browser",
    generate: (request, onEvent, signal, options) =>
      generateTool(request, {
        chat,
        sources: loaded,
        onEvent,
        signal,
        thinking: options?.thinking === true,
      }),
    digestLesson: (request, onEvent, signal) =>
      digestLesson(request, {
        chat,
        templates: templateSummaries,
        onEvent,
        signal,
      }),
    plan: (request, onEvent, signal) =>
      planPractice(request, { chat, onEvent, signal }),
  };
}
