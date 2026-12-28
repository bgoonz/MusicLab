// Planning and guard code for the prompt benchmark (scripts/benchmark.ts --suite prompt): arm sizes,
// the projected call matrix, a worst-case cost ceiling, offline selection coverage and a chat wrapper
// that stops before a call could break the approved cap. Pure functions apart from capChat; no network.
import {
  buildMessages,
  buildSystemPrompt,
  examplesFor,
  isPromptVariant,
  leanSelection,
  promptVersion,
  RETIRED_EXAMPLES,
  selectionCoverage,
  templateCapabilities,
  type ChatModel,
  type GeneratorSources,
  type PromptVariant,
  type PromptVersion,
  type SelectionCoverage,
} from "@practice-lab/generator";
import { parseToolFile, type GenerateRequest } from "@practice-lab/protocol";
import type { BenchFixture } from "./bench-fixtures";

/** US dollars per million tokens. */
export interface Rates {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
  /**
   * Dearer rates for long prompts (Haiku 5.5 on OpenRouter: from 100,000 prompt tokens). The tier is
   * chosen by a call's whole prompt, so a large cached prefix puts every call in it.
   */
  tiers?: { minPromptTokens: number; rates: Omit<Rates, "tiers"> }[];
}

/** The rates a call with this many prompt tokens pays: the highest tier it reaches. */
export function ratesFor(rates: Rates, promptTokens: number): Rates {
  const tier = [...(rates.tiers ?? [])]
    .sort((a, b) => b.minPromptTokens - a.minPromptTokens)
    .find((t) => promptTokens >= t.minPromptTokens);
  return tier ? tier.rates : rates;
}

/**
 * Claude Opus 5.5's published standard rates, as Investigation 07 used them. A routed OpenRouter
 * endpoint can differ: the runner reads the model's live prices from OpenRouter before a paid run.
 */
export const OPUS_55_RATES: Rates = {
  input: 4,
  output: 20,
  cacheRead: 0.2,
  cacheWrite5m: 5,
  cacheWrite1h: 8,
};

export interface ModelPrice {
  model: string;
  contextLength: number;
  rates: Rates;
  /** "openrouter" when read from OpenRouter's model list just now; "table" for the copy below. */
  source: "openrouter" | "table";
  checkedAt: string;
}

/**
 * OpenRouter's prices and context lengths, as read from its model list on 10 December 2026. Only a
 * fallback for --dry without a network: a paid run reads the live list (readModelPrice).
 */
export const KNOWN_PRICES: Record<
  string,
  Omit<ModelPrice, "model" | "source">
> = {
  "anthropic/claude-opus-5.5": {
    contextLength: 1_000_000,
    checkedAt: "2026-12-10",
    rates: OPUS_55_RATES,
  },
  "anthropic/claude-sonnet-5.5": {
    contextLength: 1_000_000,
    checkedAt: "2026-12-10",
    rates: {
      input: 2,
      output: 10,
      cacheRead: 0.1,
      cacheWrite5m: 2.5,
      cacheWrite1h: 4,
    },
  },
  // The 5.6 models cost what the 5.5 ones do (read 28 December 2026).
  "anthropic/claude-opus-5.6": {
    contextLength: 1_000_000,
    checkedAt: "2026-12-28",
    rates: OPUS_55_RATES,
  },
  "anthropic/claude-sonnet-5.6": {
    contextLength: 1_000_000,
    checkedAt: "2026-12-28",
    rates: {
      input: 2,
      output: 10,
      cacheRead: 0.1,
      cacheWrite5m: 2.5,
      cacheWrite1h: 4,
    },
  },
  "anthropic/claude-haiku-5.5": {
    contextLength: 1_000_000,
    checkedAt: "2026-12-10",
    rates: {
      input: 0.1,
      output: 0.5,
      cacheRead: 0.01,
      cacheWrite5m: 0.125,
      cacheWrite1h: 0.2,
      tiers: [
        {
          minPromptTokens: 100_000,
          rates: {
            input: 0.5,
            output: 2.5,
            cacheRead: 0.05,
            cacheWrite5m: 0.625,
            cacheWrite1h: 1,
          },
        },
      ],
    },
  },
};

interface OpenRouterPricing {
  prompt?: string;
  completion?: string;
  input_cache_read?: string;
  input_cache_write?: string;
  input_cache_write_1h?: string;
  overrides?: (Omit<OpenRouterPricing, "overrides"> & {
    min_prompt_tokens?: number;
  })[];
}

/** OpenRouter's model list entry → prices per million tokens. Throws if a needed price is missing. */
export function priceFromOpenRouter(
  entry: { id: string; context_length?: number; pricing?: OpenRouterPricing },
  checkedAt = new Date().toISOString(),
): ModelPrice {
  const perM = (value: string | undefined, name: string) => {
    const n = Number(value);
    if (value === undefined || !Number.isFinite(n) || n < 0)
      throw new Error(`OpenRouter lists no ${name} price for ${entry.id}.`);
    return Math.round(n * 1e6 * 1e6) / 1e6;
  };
  const rates = (
    p: Omit<OpenRouterPricing, "overrides">,
    base?: Rates,
  ): Omit<Rates, "tiers"> => {
    const input =
      p.prompt !== undefined ? perM(p.prompt, "input") : base!.input;
    return {
      input,
      output:
        p.completion !== undefined
          ? perM(p.completion, "output")
          : base!.output,
      // Missing cache prices: assume the dearest plausible (no read discount, Anthropic's 2× write).
      cacheRead:
        p.input_cache_read !== undefined
          ? perM(p.input_cache_read, "cache read")
          : input,
      cacheWrite5m:
        p.input_cache_write !== undefined
          ? perM(p.input_cache_write, "cache write")
          : input * 1.25,
      cacheWrite1h:
        p.input_cache_write_1h !== undefined
          ? perM(p.input_cache_write_1h, "1-hour cache write")
          : input * 2,
    };
  };
  if (!entry.pricing)
    throw new Error(`OpenRouter lists no prices for ${entry.id}.`);
  const base: Rates = rates(entry.pricing);
  const tiers = (entry.pricing.overrides ?? [])
    .filter((o) => typeof o.min_prompt_tokens === "number")
    .map((o) => ({
      minPromptTokens: o.min_prompt_tokens!,
      rates: rates(o, base),
    }));
  if (!entry.context_length)
    throw new Error(`OpenRouter lists no context length for ${entry.id}.`);
  return {
    model: entry.id,
    contextLength: entry.context_length,
    rates: tiers.length ? { ...base, tiers } : base,
    source: "openrouter",
    checkedAt,
  };
}

/** The model's live price and context length from OpenRouter's public model list (no key, no spend). */
export async function readModelPrice(
  model: string,
  doFetch: typeof fetch = fetch,
): Promise<ModelPrice> {
  const response = await doFetch("https://openrouter.ai/api/v1/models");
  if (!response.ok)
    throw new Error(`OpenRouter's model list answered ${response.status}.`);
  const list = (await response.json()) as {
    data: {
      id: string;
      context_length?: number;
      pricing?: OpenRouterPricing;
    }[];
  };
  const entry = list.data.find((m) => m.id === model);
  if (!entry) throw new Error(`OpenRouter doesn't list ${model}.`);
  return priceFromOpenRouter(entry);
}

/** The table copy, for a dry run without a network. */
export function knownPrice(model: string): ModelPrice | null {
  const known = KNOWN_PRICES[model];
  return known ? { model, source: "table", ...known } : null;
}

/**
 * Arms whose worst-case prompt plus the output ceiling won't fit the model's context window. Both arms
 * must run on the same model, so any misfit means the model can't be used for the comparison.
 */
export function armsThatDontFit(
  sizes: readonly ArmSize[],
  price: Pick<ModelPrice, "contextLength">,
  settings: Pick<PilotSettings, "maxTokens">,
) {
  return sizes.filter(
    (s) => s.worstTokens + settings.maxTokens > price.contextLength,
  );
}

export interface PilotSettings {
  model: string;
  effort: "low" | "medium" | "high";
  /** Validation attempts per evaluation (generateTool's maxAttempts). */
  maxAttempts: number;
  /** Transient retries per call; no fallback model, so the model stays fixed. */
  transientRetries: number;
  /** Output ceiling per call; the hosted paid ceiling (PAID_MAX_TOKENS) is 32,000. */
  maxTokens: number;
  repetitions: number;
  /** For the ceiling: fewer characters per token means more tokens, so 3 over-counts code and prose. */
  worstCharsPerToken: number;
  /** For the estimate only. */
  typicalCharsPerToken: number;
  typicalOutputTokens: number;
  /** Share of evaluations that need a second (correction) call, for the estimate only. */
  typicalCorrectionRate: number;
}

export const PILOT_SETTINGS: PilotSettings = {
  model: "anthropic/claude-opus-5.5",
  effort: "medium",
  maxAttempts: 2,
  transientRetries: 1,
  maxTokens: 32_000,
  repetitions: 1,
  worstCharsPerToken: 3,
  typicalCharsPerToken: 4,
  typicalOutputTokens: 12_000,
  typicalCorrectionRate: 0.25,
};

/**
 * What a fixture's base can be: a template, or an example whose template was merged away (RETIRED_EXAMPLES,
 * kept in packages/generator/examples/), as the AI builder still shows it.
 */
export const fixtureBases = (sources: GeneratorSources) => [
  ...sources.templates,
  ...(sources.examples ?? []).filter(
    (e) =>
      RETIRED_EXAMPLES.includes(e.file) &&
      !sources.templates.some((t) => t.file === e.file),
  ),
];

/** A fixture as the request generateTool gets (base tool loaded, repair breakage applied). */
export function fixtureRequest(
  fixture: BenchFixture,
  templates: GeneratorSources["templates"],
  settings: Pick<PilotSettings, "model" | "effort">,
): GenerateRequest {
  const common = { model: settings.model, effort: settings.effort };
  if (fixture.mode === "create")
    return {
      mode: "create",
      prompt: fixture.prompt,
      ...(fixture.lesson ? { lesson: fixture.lesson } : {}),
      ...common,
    };
  const template = templates.find((t) => t.file === fixture.base);
  if (!template)
    throw new Error(`${fixture.id}: base template ${fixture.base} not found`);
  let html = template.source;
  if (fixture.inject) {
    if (!html.includes(fixture.inject.find))
      throw new Error(
        `${fixture.id}: "${fixture.inject.find}" is not in ${fixture.base}`,
      );
    html = html.replace(fixture.inject.find, fixture.inject.replace);
  }
  const base = parseToolFile(html);
  if (fixture.mode === "refine")
    return { mode: "refine", prompt: fixture.prompt, base, ...common };
  return {
    mode: "repair",
    base,
    errors: fixture.errors ?? [],
    ...(fixture.prompt ? { prompt: fixture.prompt } : {}),
    ...common,
  };
}

/**
 * One arm of a comparison: a prompt variant, optionally with the brief (step 3) or edits (step 4) on,
 * written "lean-v1", "lean-v1+brief" or "lean-v1+edits" (docs/plans/ai-build-cost-and-speed.md).
 */
export interface BenchArm {
  label: string;
  variant: PromptVariant;
  brief: boolean;
  edits: boolean;
}

/** An arm from its label, or null when the variant or an option is unknown. */
export function parseArm(label: string): BenchArm | null {
  const [variant, ...options] = label.split("+").map((s) => s.trim());
  if (!isPromptVariant(variant)) return null;
  if (options.some((o) => o !== "brief" && o !== "edits")) return null;
  return {
    label: [variant, ...options].join("+"),
    variant,
    brief: options.includes("brief"),
    edits: options.includes("edits"),
  };
}

/** An arm's cached prefix, as the admin page lists arms: `variant` is the arm's label. */
export interface ArmSize extends Omit<PromptVersion, "variant"> {
  variant: string;
  /** The prompt variant behind the label. */
  base: PromptVariant;
  typicalTokens: number;
  worstTokens: number;
}

export async function armSizes(
  sources: GeneratorSources,
  arms: readonly (BenchArm | PromptVariant)[],
  settings: PilotSettings,
): Promise<ArmSize[]> {
  return Promise.all(
    arms.map(async (given) => {
      const arm = typeof given === "string" ? parseArm(given)! : given;
      const text = buildSystemPrompt(sources, arm.variant);
      const version = await promptVersion(
        text,
        arm.variant,
        examplesFor(sources.templates, arm.variant, sources.examples).map(
          (t) => t.file,
        ),
      );
      return {
        ...version,
        variant: arm.label,
        base: arm.variant,
        typicalTokens: Math.ceil(text.length / settings.typicalCharsPerToken),
        worstTokens: Math.ceil(text.length / settings.worstCharsPerToken),
      };
    }),
  );
}

const messagesChars = (messages: ReturnType<typeof buildMessages>) =>
  messages.reduce(
    (n, m) =>
      n +
      (typeof m.content === "string"
        ? m.content.length
        : m.content.reduce(
            (k, p) => k + (p.type === "text" ? p.text.length : 0),
            0,
          )),
    0,
  );

/**
 * Characters a request adds after the cached prefix: the user turn, and for curated-v1-picked and
 * lean-v1 the block chosen for this request.
 */
export function suffixChars(
  request: GenerateRequest,
  sources: GeneratorSources,
  variant: PromptVariant,
) {
  return (
    messagesChars(buildMessages(sources, request, variant)) -
    buildSystemPrompt(sources, variant).length
  );
}

/** About what a brief's call reads and writes (characters in, tokens out). */
const BRIEF_CHARS = 14_000;
const BRIEF_OUTPUT_TOKENS = 600;

export interface MatrixRow {
  fixture: string;
  mode: BenchFixture["mode"];
  arm: string;
  repetitions: number;
  expectedCalls: number;
  maxCalls: number;
  suffixChars: number;
  /** Every call billed as a cold 1-hour cache write of all its input plus the full output ceiling. */
  worstUsd: number;
  /** One cache write per arm, reads after, typical output and correction rate. */
  typicalUsd: number;
}

export interface CostPlan {
  rows: MatrixRow[];
  evaluations: number;
  maxCalls: number;
  worstUsd: number;
  typicalUsd: number;
}

/** The cost of the worst possible call with this much input. */
export function worstCallUsd(
  inputChars: number,
  settings: Pick<PilotSettings, "maxTokens" | "worstCharsPerToken">,
  rates: Rates,
) {
  const input = inputChars / settings.worstCharsPerToken;
  const r = ratesFor(rates, input);
  return (input * r.cacheWrite1h + settings.maxTokens * r.output) / 1e6;
}

/**
 * The call matrix and its cost. Worst case per evaluation: maxAttempts × (1 + transientRetries)
 * calls, each a cold 1-hour write of the prefix, the request and (for a correction) a full previous
 * reply, plus the full output ceiling. The runner's cap guard (capChat) enforces the ceiling the
 * approval names, whatever this estimate says.
 */
export function costPlan(
  fixtures: readonly BenchFixture[],
  sizes: readonly ArmSize[],
  sources: GeneratorSources,
  settings: PilotSettings,
  rates: Rates = OPUS_55_RATES,
): CostPlan {
  const rows: MatrixRow[] = [];
  for (const fixture of fixtures) {
    const request = fixtureRequest(fixture, fixtureBases(sources), settings);
    for (const size of sizes) {
      const suffix = suffixChars(request, sources, size.base);
      const briefed =
        size.variant.includes("+brief") && fixture.mode === "create";
      const callsPerEval =
        settings.maxAttempts * (1 + settings.transientRetries);
      const firstInput = size.chars + suffix;
      const correctionInput =
        firstInput + settings.maxTokens * settings.worstCharsPerToken;
      // Each attempt can be tried 1 + transientRetries times; attempts after the first are corrections.
      const worstEval =
        (callsPerEval / settings.maxAttempts) *
        (worstCallUsd(firstInput, settings, rates) +
          (settings.maxAttempts - 1) *
            worstCallUsd(correctionInput, settings, rates));
      const prefix = size.typicalTokens;
      const tail = suffix / settings.typicalCharsPerToken;
      const out = settings.typicalOutputTokens;
      const r = ratesFor(rates, prefix + tail);
      const call = (prefixRate: number, extra = 0) =>
        (prefix * prefixRate + (tail + extra) * r.input + out * r.output) / 1e6;
      const briefRates = ratesFor(
        rates,
        BRIEF_CHARS / settings.typicalCharsPerToken,
      );
      const typicalEval =
        call(r.cacheRead) +
        settings.typicalCorrectionRate * call(r.cacheRead, out) +
        (briefed
          ? ((BRIEF_CHARS / settings.typicalCharsPerToken) * briefRates.input +
              BRIEF_OUTPUT_TOKENS * briefRates.output) /
            1e6
          : 0);
      rows.push({
        fixture: fixture.id,
        mode: fixture.mode,
        arm: size.variant,
        repetitions: settings.repetitions,
        expectedCalls: 1 + settings.typicalCorrectionRate + (briefed ? 1 : 0),
        maxCalls: callsPerEval + (briefed ? 1 : 0),
        suffixChars: suffix,
        worstUsd:
          (worstEval +
            (briefed ? worstCallUsd(BRIEF_CHARS, settings, rates) : 0)) *
          settings.repetitions,
        typicalUsd: typicalEval * settings.repetitions,
      });
    }
  }
  // One cold 1-hour write per arm (more if the run outlasts the hour or the provider changes).
  const writes = sizes.reduce((sum, s) => {
    const r = ratesFor(rates, s.typicalTokens);
    return sum + (s.typicalTokens * (r.cacheWrite1h - r.cacheRead)) / 1e6;
  }, 0);
  return {
    rows,
    evaluations: rows.reduce((n, r) => n + r.repetitions, 0),
    maxCalls: rows.reduce((n, r) => n + r.maxCalls * r.repetitions, 0),
    worstUsd: rows.reduce((n, r) => n + r.worstUsd, 0),
    typicalUsd: rows.reduce((n, r) => n + r.typicalUsd, 0) + writes,
  };
}

export interface CoverageRow extends SelectionCoverage {
  fixture: string;
  arm: string;
}

/**
 * Offline selection coverage: of the capabilities a fixture needs, how many the arm's examples (and,
 * for a refine or repair, the base tool itself, which the request carries) demonstrate.
 */
export function coverageRows(
  fixtures: readonly BenchFixture[],
  sources: GeneratorSources,
  arms: readonly (BenchArm | PromptVariant)[],
): CoverageRow[] {
  return fixtures.flatMap((fixture) =>
    arms.map((given) => {
      const arm = typeof given === "string" ? parseArm(given)! : given;
      // What the model sees: the cached examples, a lean request's own examples, and the base tool.
      const lean =
        arm.variant === "lean-v1"
          ? leanSelection(
              sources,
              fixtureRequest(fixture, fixtureBases(sources), {
                model: "x/y",
                effort: "medium",
              }),
            ).examples
          : [];
      const examples = examplesFor(
        sources.templates,
        arm.variant,
        sources.examples,
      );
      const base = fixture.base
        ? fixtureBases(sources).filter((t) => t.file === fixture.base)
        : [];
      return {
        fixture: fixture.id,
        arm: arm.label,
        ...selectionCoverage(fixture.capabilities, [
          ...examples,
          ...lean,
          ...base,
        ]),
      };
    }),
  );
}

export function coverageSummary(rows: readonly CoverageRow[]) {
  const arms = [...new Set(rows.map((r) => r.arm))];
  return arms.map((arm) => {
    const mine = rows.filter((r) => r.arm === arm);
    const required = mine.reduce((n, r) => n + r.required.length, 0);
    const covered = mine.reduce((n, r) => n + r.covered.length, 0);
    return {
      arm,
      fixtures: mine.length,
      fullyCovered: mine.filter((r) => r.missing.length === 0).length,
      recall: required ? covered / required : 1,
      missing: [...new Set(mine.flatMap((r) => r.missing))].sort(),
    };
  });
}

/** Every capability id a fixture names must be shown by at least one template, or it can't be scored. */
export function unknownCapabilities(
  fixtures: readonly BenchFixture[],
  templates: GeneratorSources["templates"],
) {
  const known = new Set(
    templates.flatMap((t) => [...templateCapabilities(t.source)]),
  );
  return fixtures.flatMap((f) =>
    f.capabilities.filter((c) => !known.has(c)).map((c) => `${f.id}: ${c}`),
  );
}

export class CapReached extends Error {
  override name = "CapReached";
}

/**
 * A chat model that refuses a call whose worst case could take total spend past `capUsd`, caps each
 * call's output at `maxTokens`, and counts a call with no reported cost (or one that failed part-way)
 * at its worst case.
 */
export function capChat(
  chat: ChatModel,
  options: {
    capUsd: number;
    settings: Pick<PilotSettings, "maxTokens" | "worstCharsPerToken">;
    /** One model's rates, or a lookup by model for a run whose arms use different ones. */
    rates?: Rates | ((model: string) => Rates);
  },
) {
  const given = options.rates ?? OPUS_55_RATES;
  const ratesOf = typeof given === "function" ? given : () => given;
  const state = { spentUsd: 0, unknownCalls: 0, calls: 0 };
  const model: ChatModel = {
    async complete(request) {
      const chars = request.messages.reduce(
        (n, m) =>
          n +
          (typeof m.content === "string"
            ? m.content.length
            : m.content.reduce(
                (k, p) => k + (p.type === "text" ? p.text.length : 0),
                0,
              )),
        0,
      );
      const worst = worstCallUsd(
        chars,
        options.settings,
        ratesOf(request.model),
      );
      if (state.spentUsd + worst > options.capUsd)
        throw new CapReached(
          `Stopped before a call that could cost up to $${worst.toFixed(2)}: $${state.spentUsd.toFixed(2)} of the $${options.capUsd.toFixed(2)} cap is used.`,
        );
      state.calls += 1;
      try {
        const result = await chat.complete({
          ...request,
          maxTokens: Math.min(
            request.maxTokens ?? options.settings.maxTokens,
            options.settings.maxTokens,
          ),
        });
        if (result.usage?.cost !== undefined)
          state.spentUsd += result.usage.cost;
        else {
          state.spentUsd += worst;
          state.unknownCalls += 1;
        }
        return result;
      } catch (error) {
        const status = (error as { status?: number }).status;
        // Refused with an HTTP status before streaming: not billed. Anything else may have been.
        if (status === undefined) {
          state.spentUsd += worst;
          state.unknownCalls += 1;
        }
        throw error;
      }
    },
  };
  return { model, state };
}

/** What OpenRouter says about the key in use (GET /api/v1/key): no spend, and never the key itself. */
export interface KeyInfo {
  /** Total credit limit in dollars, or null for none. */
  limit: number | null;
  /** "daily", "weekly", "monthly" or null (a total that never resets). */
  limitReset: string | null;
  /** Dollars spent on the key so far (all time). */
  usage: number;
  limitRemaining: number | null;
}

export function keyInfoFrom(body: unknown): KeyInfo {
  const d = (body as { data?: Record<string, unknown> })?.data ?? {};
  const num = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  return {
    limit: num(d.limit),
    limitReset: typeof d.limit_reset === "string" ? d.limit_reset : null,
    usage: num(d.usage) ?? 0,
    limitRemaining: num(d.limit_remaining),
  };
}

/**
 * The paid key has one total limit ($300, no reset); the free key resets monthly ($15). A paid run
 * refuses a key with a resetting limit, one with no limit, or one with less left than the cap.
 */
export function paidKeyProblem(info: KeyInfo, capUsd: number): string | null {
  if (info.limitReset)
    return `this key's limit resets ${info.limitReset}: it looks like the free key, which the benchmark must never use`;
  if (info.limit === null)
    return "this key has no credit limit, so it isn't the paid key";
  if (info.limitRemaining !== null && info.limitRemaining < capUsd)
    return `this key has $${info.limitRemaining.toFixed(2)} left, less than the $${capUsd} cap`;
  return null;
}
