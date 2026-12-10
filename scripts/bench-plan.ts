// Planning and guard code for the prompt benchmark (scripts/benchmark.ts --suite prompt): arm sizes,
// the projected call matrix, a worst-case cost ceiling, offline selection coverage and a chat wrapper
// that stops before a call could break the approved cap. Pure functions apart from capChat; no network.
import {
  buildSystemPrompt,
  buildUserMessage,
  examplesFor,
  promptVersion,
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
}

/**
 * Claude Opus 5.5's published standard rates, as Investigation 07 used them. A routed OpenRouter
 * endpoint can differ: check its provider page the day of the run and pass --rates if it does.
 */
export const OPUS_55_RATES: Rates = {
  input: 4,
  output: 20,
  cacheRead: 0.2,
  cacheWrite5m: 5,
  cacheWrite1h: 8,
};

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

export interface ArmSize extends PromptVersion {
  typicalTokens: number;
  worstTokens: number;
}

export async function armSizes(
  sources: GeneratorSources,
  arms: readonly PromptVariant[],
  settings: PilotSettings,
): Promise<ArmSize[]> {
  return Promise.all(
    arms.map(async (arm) => {
      const text = buildSystemPrompt(sources, arm);
      const version = await promptVersion(
        text,
        arm,
        examplesFor(sources.templates, arm).map((t) => t.file),
      );
      return {
        ...version,
        typicalTokens: Math.ceil(text.length / settings.typicalCharsPerToken),
        worstTokens: Math.ceil(text.length / settings.worstCharsPerToken),
      };
    }),
  );
}

/** Characters a request adds after the cached prefix (the user turn). */
export function suffixChars(request: GenerateRequest) {
  return buildUserMessage(request).length;
}

export interface MatrixRow {
  fixture: string;
  mode: BenchFixture["mode"];
  arm: PromptVariant;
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
  return (input * rates.cacheWrite1h + settings.maxTokens * rates.output) / 1e6;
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
    const request = fixtureRequest(fixture, sources.templates, settings);
    const suffix = suffixChars(request);
    for (const size of sizes) {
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
      const call = (prefixRate: number, extra = 0) =>
        (prefix * prefixRate +
          (tail + extra) * rates.input +
          out * rates.output) /
        1e6;
      const typicalEval =
        call(rates.cacheRead) +
        settings.typicalCorrectionRate * call(rates.cacheRead, out);
      rows.push({
        fixture: fixture.id,
        mode: fixture.mode,
        arm: size.variant,
        repetitions: settings.repetitions,
        expectedCalls: 1 + settings.typicalCorrectionRate,
        maxCalls: callsPerEval,
        suffixChars: suffix,
        worstUsd: worstEval * settings.repetitions,
        typicalUsd: typicalEval * settings.repetitions,
      });
    }
  }
  // One cold 1-hour write per arm (more if the run outlasts the hour or the provider changes).
  const writes = sizes.reduce(
    (sum, s) =>
      sum + (s.typicalTokens * (rates.cacheWrite1h - rates.cacheRead)) / 1e6,
    0,
  );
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
  arm: PromptVariant;
}

/**
 * Offline selection coverage: of the capabilities a fixture needs, how many the arm's examples (and,
 * for a refine or repair, the base tool itself, which the request carries) demonstrate.
 */
export function coverageRows(
  fixtures: readonly BenchFixture[],
  sources: GeneratorSources,
  arms: readonly PromptVariant[],
): CoverageRow[] {
  return fixtures.flatMap((fixture) =>
    arms.map((arm) => {
      const examples = examplesFor(sources.templates, arm);
      const base = fixture.base
        ? sources.templates.filter((t) => t.file === fixture.base)
        : [];
      return {
        fixture: fixture.id,
        arm,
        ...selectionCoverage(fixture.capabilities, [...examples, ...base]),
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
    rates?: Rates;
  },
) {
  const rates = options.rates ?? OPUS_55_RATES;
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
      const worst = worstCallUsd(chars, options.settings, rates);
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
