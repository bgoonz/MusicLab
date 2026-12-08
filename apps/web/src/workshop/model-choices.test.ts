import { describe, expect, it } from "vitest";
import type { ModelInfo } from "@practice-lab/protocol";
import { modelChoices } from "./ModelGuide";
import { MODEL_GUIDE } from "./model-guide";

const model = (
  id: string,
  name: string,
  inputPrice: number | null = 1,
  outputPrice: number | null = 2,
): ModelInfo => ({
  id,
  name,
  inputPrice,
  outputPrice,
  contextLength: null,
  recommended: false,
});

describe("modelChoices", () => {
  const models = [
    model("anthropic/claude-opus-5.5", "Anthropic: Claude Opus 5.5", 4, 20),
    model(
      "anthropic/claude-opus-5.5:batch",
      "Anthropic: Claude Opus 5.5 (batch)",
      2,
      10,
    ),
    model("mistralai/mistral-large-4-0", "Mistral: Mistral Large 4"),
    model("amazon/nova-x", "Amazon: Nova X"),
    model("cohere/command", "Cohere: Command"),
  ];

  it("lists every recommended model first, with live prices where OpenRouter has them", () => {
    const { recommended } = modelChoices(models);
    expect(recommended.map((o) => o.id)).toEqual(MODEL_GUIDE.map((g) => g.id));
    expect(recommended[0]!.label).toBe(
      "Claude Opus 5.5 — Best quality · $4/$20",
    );
  });

  it("lists every other model by maker, without batch variants", () => {
    const { others, total } = modelChoices(models);
    expect(others.map((g) => g.group)).toEqual(["Amazon", "Cohere", "Mistral"]);
    expect(others.find((g) => g.group === "Mistral")!.options).toEqual([
      { id: "mistralai/mistral-large-4-0", label: "Mistral Large 4 · $1/$2" },
    ]);
    expect(
      others.flatMap((g) => g.options).some((o) => o.id.endsWith(":batch")),
    ).toBe(false);
    expect(total).toBe(MODEL_GUIDE.length + 3);
  });
});
