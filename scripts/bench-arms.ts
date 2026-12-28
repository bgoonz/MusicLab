// The savings benchmark's arms (docs/proposals/ai-call-savings.md): today's live settings beside cheaper
// or faster ones, each a model, an effort, a brief model and a few prompt treatments. Every treatment is
// applied here, to the sources and calls the benchmark hands the generator, so the live builder is untouched.
import {
  BRIEF_MODEL,
  leanBlock,
  leanSelection,
  buildSystemPrompt,
  type ChatMessage,
  type ChatModel,
  type GeneratorSources,
} from "@practice-lab/generator";
import type { Effort } from "@practice-lab/protocol";
import type { BenchFixture } from "./bench-fixtures";
import {
  fixtureBases,
  fixtureRequest,
  ratesFor,
  worstCallUsd,
  type Rates,
} from "./bench-plan";

export interface SavingsArm {
  label: string;
  what: string;
  model: string;
  effort: Effort;
  /** Which model writes the brief; the live one unless set. */
  briefModel: string;
  /** Only the "Conventions" part of templates/README.md, not its catalogue and contributor notes. */
  trimGuide: boolean;
  /** Leave templates longer than this out of the example picks (0: no limit). */
  maxExampleChars: number;
  /** Send the per-request block without a cache write (only a correction would read it). */
  noBlockCache: boolean;
}

const SONNET_55 = "anthropic/claude-sonnet-5.5";
const SONNET_56 = "anthropic/claude-sonnet-5.6";
const OPUS_55 = "anthropic/claude-opus-5.5";
const OPUS_56 = "anthropic/claude-opus-5.6";
const HAIKU_55 = "anthropic/claude-haiku-5.5";

const live = {
  briefModel: BRIEF_MODEL,
  trimGuide: false,
  maxExampleChars: 0,
  noBlockCache: false,
};
const trimmed = {
  briefModel: HAIKU_55,
  trimGuide: true,
  maxExampleChars: 60_000,
  noBlockCache: true,
};

export const SAVINGS_ARMS: readonly SavingsArm[] = [
  {
    label: "live-free",
    what: "What a free build gets today: Opus 5.5, medium",
    model: OPUS_55,
    effort: "medium",
    ...live,
  },
  {
    label: "live-auto",
    what: "What Auto gives an everyday paid build today: Sonnet 5.5, medium",
    model: SONNET_55,
    effort: "medium",
    ...live,
  },
  {
    label: "sonnet56",
    what: "Sonnet 5.6, medium, shorter prompt, Haiku brief",
    model: SONNET_56,
    effort: "medium",
    ...trimmed,
  },
  {
    label: "sonnet56-low",
    what: "The same at low effort",
    model: SONNET_56,
    effort: "low",
    ...trimmed,
  },
  {
    label: "opus56-low",
    what: "Opus 5.6, low, shorter prompt, Haiku brief",
    model: OPUS_56,
    effort: "low",
    ...trimmed,
  },
  {
    label: "haiku",
    what: "Haiku 5.5, medium, shorter prompt, Haiku brief",
    model: HAIKU_55,
    effort: "medium",
    ...trimmed,
  },
];

export const armByLabel = (label: string) =>
  SAVINGS_ARMS.find((a) => a.label === label);

/** The "## Conventions" section alone; the whole text if that heading ever goes. */
export function conventionsOnly(readme: string): string {
  const start = readme.indexOf("## Conventions");
  if (start < 0) return readme;
  const end = readme.indexOf("\n## ", start + 3);
  return readme.slice(start, end < 0 ? undefined : end).trim();
}

/** The sources an arm's prompt is built from. */
export function armSources(
  sources: GeneratorSources,
  arm: Pick<SavingsArm, "trimGuide" | "maxExampleChars">,
): GeneratorSources {
  const fits = (t: { source: string }) =>
    !arm.maxExampleChars || t.source.length <= arm.maxExampleChars;
  return {
    ...sources,
    ...(arm.trimGuide
      ? { conventions: conventionsOnly(sources.conventions) }
      : {}),
    templates: sources.templates.filter(fits),
    ...(sources.examples ? { examples: sources.examples.filter(fits) } : {}),
  };
}

const isBrief = (messages: readonly ChatMessage[]) => {
  const first = messages[0]?.content;
  return (
    typeof first === "string" &&
    first.startsWith("You plan a music-practice tool")
  );
};

/** Drops every system cache breakpoint but the first (the shared core's). */
function withoutBlockCache(messages: ChatMessage[]): ChatMessage[] {
  return messages.map((m) =>
    m.role !== "system" || typeof m.content === "string"
      ? m
      : {
          ...m,
          content: m.content.map((part, i) => {
            if (i === 0 || part.type !== "text") return part;
            const { cache_control: _, ...rest } = part;
            return rest;
          }),
        },
  );
}

export interface CallTiming {
  brief: boolean;
  /** Call start to the first character of the answer, or null when none came. */
  firstTextMs: number | null;
  totalMs: number;
}

/** The arm's calls: its brief model, its cache treatment, and each call's time to first text. */
export function armChat(
  chat: ChatModel,
  arm: Pick<SavingsArm, "briefModel" | "noBlockCache">,
  timings: CallTiming[],
  now: () => number = () => performance.now(),
): ChatModel {
  return {
    async complete(request) {
      const brief = isBrief(request.messages);
      const started = now();
      let first: number | null = null;
      try {
        return await chat.complete({
          ...request,
          ...(brief ? { model: arm.briefModel } : {}),
          messages: arm.noBlockCache
            ? withoutBlockCache(request.messages)
            : request.messages,
          onText: (chars) => {
            first ??= now() - started;
            request.onText?.(chars);
          },
        });
      } finally {
        timings.push({ brief, firstTextMs: first, totalMs: now() - started });
      }
    },
  };
}

/**
 * Tokens in a prompt, fitted to the 18 lean-v1 builds of 11 December (2.23–2.39 characters a token once
 * table padding is left out, which costs almost nothing).
 */
export const promptTokens = (text: string) =>
  text.replace(/([ -])\1{3,}/g, "").length / 2.3;

/** Measured on 11 December with the brief on: 11,733 output tokens a build; 1 build in 12 corrected. */
export const TYPICAL_OUTPUT_TOKENS = 11_700;
/** The guard's floor: no real prompt came under 2.5 characters a token. */
export const GUARD_CHARS_PER_TOKEN = 2.2;
export const GUARD_MAX_TOKENS = 32_000;
const CORRECTIONS = 0.15;
const BRIEF = { input: 5_800, output: 540, chars: 14_000 };

export interface ArmPlan {
  arm: string;
  coreTokens: number;
  blockTokens: number;
  /** One build with nothing cached, as a quiet site mostly sees it. */
  coldUsd: number;
  /** This run: the first build of the arm writes the core, the rest read it. */
  runUsd: number;
  /** Every call as dear as it can be: two attempts, each retried once. */
  worstUsd: number;
}

export function planArms(
  fixtures: readonly BenchFixture[],
  arms: readonly SavingsArm[],
  sources: GeneratorSources,
  rates: (model: string) => Rates,
): ArmPlan[] {
  return arms.map((arm) => {
    const src = armSources(sources, arm);
    const core = buildSystemPrompt(src, "lean-v1");
    const coreTokens = promptTokens(core);
    let block = 0;
    let cold = 0;
    let run = 0;
    let worst = 0;
    for (const [i, fixture] of fixtures.entries()) {
      const request = fixtureRequest(fixture, fixtureBases(sources), arm);
      const text = leanBlock(leanSelection(src, request));
      const tokens = promptTokens(text);
      const r = ratesFor(rates(arm.model), coreTokens + tokens);
      const output = (TYPICAL_OUTPUT_TOKENS * r.output) / 1e6;
      const brief =
        fixture.mode === "create"
          ? (BRIEF.input * rates(arm.briefModel).input +
              BRIEF.output * rates(arm.briefModel).output) /
            1e6
          : 0;
      const blockCost =
        (tokens * (arm.noBlockCache ? r.input : r.cacheWrite5m)) / 1e6;
      const read = (coreTokens * r.cacheRead) / 1e6;
      const write = (coreTokens * r.cacheWrite5m) / 1e6;
      const correction =
        CORRECTIONS *
        (output +
          read +
          ((arm.noBlockCache ? tokens * r.input : tokens * r.cacheRead) +
            TYPICAL_OUTPUT_TOKENS * r.input) /
            1e6);
      block += tokens;
      cold += brief + write + blockCost + output + correction;
      run += brief + (i ? read : write) + blockCost + output + correction;
      const guard = {
        maxTokens: GUARD_MAX_TOKENS,
        worstCharsPerToken: GUARD_CHARS_PER_TOKEN,
      };
      const chars = core.length + text.length + fixture.prompt.length + 5_000;
      worst +=
        2 *
          (worstCallUsd(chars, guard, rates(arm.model)) +
            worstCallUsd(
              chars + GUARD_MAX_TOKENS * GUARD_CHARS_PER_TOKEN,
              guard,
              rates(arm.model),
            )) +
        worstCallUsd(BRIEF.chars, guard, rates(arm.briefModel));
    }
    return {
      arm: arm.label,
      coreTokens: Math.round(coreTokens),
      blockTokens: Math.round(block / fixtures.length),
      coldUsd: cold / fixtures.length,
      runUsd: run,
      worstUsd: worst,
    };
  });
}
