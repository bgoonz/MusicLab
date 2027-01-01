import type { ModelInfo } from "@practice-lab/protocol";
import { msg } from "../../i18n";
import { MODEL_GUIDE } from "./model-guide";

/** " · $in/$out" per million tokens; nothing when a price is missing or negative (OpenRouter's router models report -1). */
export const priceLabel = (m: ModelInfo | undefined) =>
  m &&
  m.inputPrice !== null &&
  m.outputPrice !== null &&
  m.inputPrice >= 0 &&
  m.outputPrice >= 0
    ? ` · $${m.inputPrice}/$${m.outputPrice}`
    : "";
/** "Anthropic: Claude Opus 5.5" → "Claude Opus 5.5" (the group already says who makes it). */
const shortName = (m: ModelInfo) => m.name.replace(/^[^:]+:\s*/, "");
/** OpenRouter's maker name ("Anthropic" from "Anthropic: …"), else the id's prefix. */
const maker = (m: ModelInfo) =>
  m.name.includes(":")
    ? m.name.split(":")[0]!.trim()
    : m.id.split("/")[0]!.replace(/^~/, "");

/**
 * What a model picker lists: the guide's recommended models first, then every other model OpenRouter
 * offers, grouped by maker. Batch variants are left out (they answer hours later, so they're no use
 * for building a tool).
 */
export function modelChoices(models: ModelInfo[]) {
  const byId = new Map(models.map((m) => [m.id, m]));
  const recommended = MODEL_GUIDE.map((g) => ({
    id: g.id,
    label: `${g.name} — ${g.tag}${priceLabel(byId.get(g.id))}`,
  }));
  const guided = new Set(MODEL_GUIDE.map((g) => g.id));
  const groups = new Map<string, { id: string; label: string }[]>();
  for (const m of models) {
    if (guided.has(m.id) || m.id.endsWith(":batch")) continue;
    const group = maker(m);
    groups.set(group, [
      ...(groups.get(group) ?? []),
      { id: m.id, label: `${shortName(m)}${priceLabel(m)}` },
    ]);
  }
  const others = [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([group, options]) => ({
      group,
      options: options.sort((a, b) => a.label.localeCompare(b.label)),
    }));
  return {
    recommended,
    others,
    total:
      recommended.length + others.reduce((sum, g) => sum + g.options.length, 0),
  };
}

/** The Auto choice's label in model pickers. */
export const AUTO_LABEL = msg("Auto: picks a model for each request");
