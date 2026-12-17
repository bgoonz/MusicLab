import type { ModelInfo } from "@practice-lab/protocol";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ModelPicker, type PickerAccess } from "./ModelPicker";
import { MODEL_GUIDE } from "./model-guide";

const models: ModelInfo[] = [
  {
    id: "anthropic/claude-opus-5.5",
    name: "Anthropic: Claude Opus 5.5",
    inputPrice: 4,
    outputPrice: 20,
    contextLength: null,
    recommended: true,
  },
  {
    id: "mistralai/mistral-large-4-0",
    name: "Mistral: Mistral Large 4",
    inputPrice: 1,
    outputPrice: 2,
    contextLength: null,
    recommended: false,
  },
  {
    id: "openrouter/router-x",
    name: "OpenRouter: Router X",
    inputPrice: -1000000,
    outputPrice: -1000000,
    contextLength: null,
    recommended: false,
  },
];

const html = (access: PickerAccess, value = "auto") =>
  renderToStaticMarkup(
    createElement(ModelPicker, {
      models,
      value,
      onChange: () => {},
      label: "Model",
      testId: "m",
      access,
      defaultOpen: true,
    }),
  );

describe("ModelPicker views", () => {
  it("free builds: Auto and the short list, no prices, no search, no full list", () => {
    const out = html("free");
    expect(out).toContain("Auto: picks a model for each request");
    for (const g of MODEL_GUIDE) expect(out).toContain(g.name);
    expect(out).not.toContain("$");
    expect(out).not.toContain("Mistral Large 4");
    expect(out).not.toContain('type="search"');
    expect(out).not.toContain("Show all models");
  });

  it("credits: the short list with no prices, and the full list only behind 'Show all models'", () => {
    const out = html("credits");
    expect(out).toContain("Show all models");
    expect(out).not.toContain("$");
    expect(out).not.toContain('type="search"');
    expect(out).not.toContain("Mistral Large 4");
  });

  it("own key: the full list with a search box and prices, none of OpenRouter's negative ones", () => {
    const out = html("key");
    expect(out).toContain('type="search"');
    expect(out).toContain("Mistral Large 4");
    expect(out).toContain("$4/$20");
    expect(out).not.toContain("-1000000");
    expect(out).not.toContain("Show all models");
  });

  it("shows the current choice", () => {
    expect(html("free", "anthropic/claude-opus-5.5")).toContain(
      "Claude Opus 5.5",
    );
  });
});
