import { readFileSync } from "node:fs";
import { RECOMMENDED_MODELS } from "@practice-lab/generator";
import { describe, expect, it } from "vitest";
import type { ModelInfo } from "@practice-lab/protocol";
import { modelChoices, priceLabel } from "./model-choices";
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

describe("priceLabel", () => {
  it("shows the price per million tokens", () => {
    expect(priceLabel(model("a/b", "A: B", 4, 20))).toBe(" · $4/$20");
    expect(priceLabel(model("a/b", "A: B", 0, 0))).toBe(" · $0/$0");
  });

  it("shows nothing for a missing or negative price (router models report -1000000)", () => {
    expect(priceLabel(undefined)).toBe("");
    expect(priceLabel(model("a/b", "A: B", null, null))).toBe("");
    expect(priceLabel(model("a/b", "A: B", -1_000_000, -1_000_000))).toBe("");
    expect(priceLabel(model("a/b", "A: B", 1, -1))).toBe("");
  });

  it("never leaks a negative price into a model menu", () => {
    const { others } = modelChoices([
      model("openrouter/auto", "Auto Router", -1_000_000, -1_000_000),
      model("cohere/command", "Cohere: Command"),
    ]);
    const labels = others.flatMap((group) => group.options.map((o) => o.label));
    expect(labels).toContain("Auto Router");
    expect(labels.join("\n")).not.toContain("$-");
  });
});

describe("the recommended models", () => {
  it("are the ones credits may run and the picker shows first", () => {
    const toml = readFileSync(
      new URL("../../../../worker/wrangler.toml", import.meta.url),
      "utf8",
    );
    const paid = toml.match(/^PAID_MODELS = "([^"]+)"/m)![1]!.split(",");
    const guide = MODEL_GUIDE.map((entry) => entry.id).sort();
    expect([...paid].sort()).toEqual(guide);
    expect([...RECOMMENDED_MODELS].sort()).toEqual(guide);
  });
});
