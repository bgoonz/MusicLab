import "../zod-config";
import { z } from "zod";
import { ToolSchema } from "../manifest";
import type { Language } from "../user-settings";

/** API between the app and the generation server (POST /api/generate). */

export const EFFORTS = ["low", "medium", "high"] as const;
export type Effort = (typeof EFFORTS)[number];

/** Who pays for a Worker request: the one-time free allowance, or purchased credits. */
export const PAY_WITH = ["free", "credits"] as const;
export type PayWith = (typeof PAY_WITH)[number];

/**
 * The app's id for one request (a UUID), so it can ask the Worker what became of it when the stream
 * breaks (GET /free/run/:id). In the body, not a header: an older Worker just ignores it.
 */
export const RunIdSchema = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);

/** This browser's random id, sent signed out: the monthly pool counts builds by it (POST /free/pool, /free/generate). */
export const DeviceIdSchema = z.string().regex(/^[\w-]{16,64}$/);

/** One sentence of what the model is thinking, already filtered (packages/generator/src/thinking.ts): plain text. */
export interface Thought {
  text: string;
  /** The language it is in, whatever the app is shown in. */
  lang: Language;
}

/** What GET /free/run/:id answers. `event` is the request's final event (the tool, notes or plan). */
export interface RunStatus {
  status: "running" | "done" | "failed" | "unknown";
  event?: unknown;
  error?: string;
  code?: string;
  /** Paid with credits, and whether any were charged (only a finished request is charged). */
  paid?: boolean;
  charged?: boolean;
  /** A paid build that ran short of credits (`credits_short`) kept its draft: `resume` can carry on. */
  resumable?: boolean;
  /** While it runs: the last things the model was thinking, for a page that came back. Never kept with the result. */
  thinking?: Thought[];
  /** An app of this account already saved this build (it may have been changed since): don't save it again. */
  saved?: boolean;
}

/**
 * A build the Worker carries on with after its page is closed (GET /free/builds): one that is still going,
 * or whose result no app has yet. The app that opens next saves it, on whichever device.
 */
export interface WaitingBuild extends BuildKeep {
  runId: string;
  status: "running" | "done" | "failed";
  mode: GenerateRequest["mode"];
  startedAt: number;
  paid: boolean;
  error?: string;
  code?: string;
}

/** An OpenRouter model id such as "anthropic/claude-opus-5.5". */
export const ModelIdSchema = z
  .string()
  .regex(
    /^~?[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._:-]*$/i,
    "Not a valid model id",
  )
  .max(120);

/**
 * How a new tool may be built differently from the usual way (the gear beside Build), by name only: never
 * prompt text or a number. A field left out is the default. Only a run on credits or the musician's own key
 * uses them; free builds are fixed.
 */
export const PROMPT_SIZES = ["short"] as const;
/** How many finished templates the model is shown. Left out: up to three, chosen for the request. */
export const EXAMPLE_CHOICES = ["none", "one", "two", "three"] as const;
export type ExampleChoice = (typeof EXAMPLE_CHOICES)[number];
const promptSize = z.enum(PROMPT_SIZES).optional();

/** The gear's choices as kept on a device; one it doesn't know (an older or newer app's) is dropped. */
export const BuildChoicesSchema = z.object({
  planModel: ModelIdSchema.optional().catch(undefined),
  promptSize: promptSize.catch(undefined),
  examples: z.enum(EXAMPLE_CHOICES).optional().catch(undefined),
  plan: z.literal("skip").optional().catch(undefined),
});
export type BuildChoices = z.infer<typeof BuildChoicesSchema>;

/** What a saved version was made with, where it wasn't the default: to compare one build with another. */
export interface MadeWith extends BuildChoices {
  model?: string;
  effort?: Effort;
}

/** How a finished build is saved, sent with the request so that any device can save it (WaitingBuild). */
export const BuildKeepSchema = z.object({
  /** The version's label ("Built: a drone"). */
  label: z.string().max(500),
  basedOn: z.string().max(200).optional(),
  /** An AI change to a saved tool, which waits for Keep or Undo. */
  review: z.boolean(),
  madeWith: BuildChoicesSchema.extend({
    model: ModelIdSchema.optional(),
    effort: z.enum(EFFORTS).optional(),
  }).optional(),
});
export type BuildKeep = z.infer<typeof BuildKeepSchema>;
// One that can't be read is left out: it never stops a build.
const keep = BuildKeepSchema.optional().catch(undefined);

/**
 * Pictures pasted with a build. The browser shrinks them to JPEG data URLs first, so a request
 * stays within the generate endpoint's body limit (tool file plus these pictures).
 */
export const PROMPT_IMAGE_LIMITS = {
  maxCount: 3,
  /** Characters in one data URL, including the prefix. About 160 KB of JPEG. */
  maxDataUrlChars: 220_000,
} as const;

const PromptImageSchema = z
  .string()
  .max(PROMPT_IMAGE_LIMITS.maxDataUrlChars)
  .regex(
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/,
    "A picture must be a JPEG data URL.",
  );

export const PromptImagesSchema = z
  .array(PromptImageSchema)
  .max(PROMPT_IMAGE_LIMITS.maxCount);

/** JPEG pictures of a tool, sketch, or screen, for the model to look at. */
const images = PromptImagesSchema.optional();

/** The most characters in a request and in the lesson notes sent with it. */
export const REQUEST_LIMITS = { prompt: 4_000, lesson: 30_000 } as const;

const upTo = (what: string, max: number) =>
  `${what} can have up to ${max.toLocaleString("en-US")} characters.`;

const promptTooLong = upTo("Your request", REQUEST_LIMITS.prompt);
const promptText = z
  .string()
  .trim()
  .min(1)
  .max(REQUEST_LIMITS.prompt, promptTooLong);

/** What is too long to send, in plain words with its length, or null. */
export function tooLongToSend(request: {
  prompt?: string;
  lesson?: string;
}): string | null {
  const over = (what: string, text: string | undefined, max: number) =>
    text && text.length > max
      ? `${upTo(what, max)} This has ${text.length.toLocaleString("en-US")}: shorten it and try again.`
      : null;
  return (
    over("Your request", request.prompt?.trim(), REQUEST_LIMITS.prompt) ??
    over("Lesson notes", request.lesson, REQUEST_LIMITS.lesson)
  );
}

export const GenerateRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("create"),
    prompt: promptText,
    /** Lesson notes or a transcript to build from. */
    lesson: z
      .string()
      .max(REQUEST_LIMITS.lesson, upTo("Lesson notes", REQUEST_LIMITS.lesson))
      .optional(),
    images,
    /** Who writes the plan before a new tool (brief.ts). Left out ("Auto"): Practice Lab's own choice. */
    planModel: ModelIdSchema.optional(),
    /** "skip": write the tool without a plan. */
    plan: z.literal("skip").optional(),
    examples: z.enum(EXAMPLE_CHOICES).optional(),
    promptSize,
    model: ModelIdSchema.optional(),
    effort: z.enum(EFFORTS).optional(),
    /** About the musician (instrument, level, preferences), from their settings. */
    about: z.string().max(600).optional(),
    /** "credits": only paid credits. "free", or omitted: free AI first, then credits when it can't pay. */
    payWith: z.enum(["free", "credits"]).optional(),
    /** They have an OpenRouter key of their own in the app: when free AI can't pay, say so instead of using credits. */
    ownKey: z.boolean().optional(),
    /** No model chosen ("Auto"): a short call picks one for this request first (model is then ignored). */
    autoModel: z.boolean().optional(),
    runId: RunIdSchema.optional(),
    keep,
    device: DeviceIdSchema.optional(),
    /** Carry on from a paid request of yours that ran out of credits partway (its run id). */
    resume: RunIdSchema.optional(),
  }),
  z.object({
    mode: z.literal("refine"),
    prompt: promptText,
    base: ToolSchema,
    images,
    promptSize,
    model: ModelIdSchema.optional(),
    effort: z.enum(EFFORTS).optional(),
    /** About the musician (instrument, level, preferences), from their settings. */
    about: z.string().max(600).optional(),
    payWith: z.enum(["free", "credits"]).optional(),
    /** They have an OpenRouter key of their own in the app: when free AI can't pay, say so instead of using credits. */
    ownKey: z.boolean().optional(),
    /** No model chosen ("Auto"): a short call picks one for this request first (model is then ignored). */
    autoModel: z.boolean().optional(),
    runId: RunIdSchema.optional(),
    keep,
    device: DeviceIdSchema.optional(),
    /** Carry on from a paid request of yours that ran out of credits partway (its run id). */
    resume: RunIdSchema.optional(),
  }),
  z.object({
    mode: z.literal("repair"),
    base: ToolSchema,
    errors: z.array(z.string().max(4_000)).min(1).max(20),
    /** What the user originally asked for, so the fix keeps the intent. */
    prompt: z.string().max(REQUEST_LIMITS.prompt, promptTooLong).optional(),
    images,
    promptSize,
    model: ModelIdSchema.optional(),
    effort: z.enum(EFFORTS).optional(),
    /** About the musician (instrument, level, preferences), from their settings. */
    about: z.string().max(600).optional(),
    payWith: z.enum(["free", "credits"]).optional(),
    /** They have an OpenRouter key of their own in the app: when free AI can't pay, say so instead of using credits. */
    ownKey: z.boolean().optional(),
    /** No model chosen ("Auto"): a short call picks one for this request first (model is then ignored). */
    autoModel: z.boolean().optional(),
    runId: RunIdSchema.optional(),
    keep,
    device: DeviceIdSchema.optional(),
    /** Carry on from a paid request of yours that ran out of credits partway (its run id). */
    resume: RunIdSchema.optional(),
  }),
]);
export type GenerateRequest = z.infer<typeof GenerateRequestSchema>;

/**
 * A paid build ran out of credits partway: it stopped before its next call, kept its draft on the
 * Worker under its run id, and can carry on (`resume`) once credits are added. Not charged.
 */
export const CREDITS_SHORT_CODE = "credits_short";
/** The request couldn't start: not enough credits for its hold. Nothing ran. */
export const NO_CREDITS_CODE = "no_credits";

/** The server streams newline-delimited JSON events. */
export type GenerateEvent =
  | { type: "status"; message: string }
  | { type: "progress"; chars: number }
  | { type: "model"; pick: ModelPick }
  /** A new tool's plan, before it is written (the brief, when it's on): shown while it builds. */
  | { type: "brief"; brief: BriefSummary }
  /** What the model is thinking right now: shown while it builds, kept nowhere. */
  | ({ type: "thinking" } & Thought)
  /** The build now runs apart from this request: the page may be closed (WaitingBuild). */
  | { type: "hosted" }
  | {
      type: "tool";
      tool: z.infer<typeof ToolSchema>;
      summary: string;
      usage?: GenerateUsage;
      /** What the finished request cost the musician, once it's settled (hosted builds only). */
      cost?: RunCost;
    }
  | { type: "error"; message: string };

/**
 * What a finished hosted request cost, read after it settled (never an estimate): credits charged
 * from the ledger and the balance left, or, for free AI, how many free builds are left. Absent when
 * the Worker couldn't tell; the app then shows nothing.
 */
export type RunCost =
  | {
      paid: true;
      /** Credits as Settings › Plan & billing shows them (rounded). */
      credits: number;
      /** The exact charge in millionths of a dollar (credits round a tiny charge to 0). */
      chargedMicro: number;
      /** Credits left after this charge, when the balance could be read. */
      balanceCredits?: number;
      /** The charge's ref in the account's history, so the tool's picture joins the same charge. */
      ref?: string;
      /** The credits ran out part-way and our free budget finished it: the rest cost nothing. */
      finishedFree?: true;
    }
  | {
      paid: false;
      kind: "build" | "repair" | "assist";
      /** Free builds left after this one (builds only). */
      buildsLeft?: number;
    };

/** What the musician sees of a new tool's brief: its name, one line of plan, and a template that already does it. */
export interface BriefSummary {
  title: string;
  plan: string;
  /** A template file ("gap-click-ramp.html") that already does what was asked. */
  template?: string;
}

/** Which model "Auto" chose for a request, and why in one line. `fellBack`: the pick failed, so the default ran. */
export interface ModelPick {
  model: string;
  reason: string;
  auto: true;
  fellBack?: boolean;
}

export interface GenerateUsage {
  model: string;
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  /** Cost in US dollars as reported by OpenRouter, when available. */
  cost?: number;
}

export interface ModelInfo {
  id: string;
  name: string;
  /** US dollars per million tokens. */
  inputPrice: number | null;
  outputPrice: number | null;
  contextLength: number | null;
  recommended: boolean;
}

export interface ServerStatus {
  configured: boolean;
  defaultModel: string;
  defaultEffort: Effort;
  message?: string;
}

/** A run of free builds on one model: the first `builds` builds use it, then the next tier starts. */
export interface FreeTier {
  model: string;
  effort: Effort;
  builds: number;
}

/** What every account gets: shown before signing in. */
export interface FreeOffer {
  limit: number;
  tiers: FreeTier[];
  /** Free requests for everything else (lesson notes, the planner): `builds` is how many. */
  assists: FreeTier;
  /** Credit packs on sale to everyone, for the public pricing page; empty or missing when sales are closed. */
  packs?: { id: string; priceCents: number; creditMicro: number }[];
  /**
   * Song separation is set up (Song Studio stems): free, `perDay` songs a day with an account and
   * `visitorPerDay` signed out (21 December 2026; before, free tries then credits).
   */
  stems?: {
    perDay: number;
    visitorPerDay?: number;
  };
  /**
   * Song Studio can have MuScriptor write each instrument the musician names (20 December 2026): free for
   * everyone up to a monthly budget, `perDay` songs a day each. Absent: songs are written the usual way. `parts`: the
   * service takes a separated song as its six parts, a model for each. `piano`: it writes a piano playing alone, better than
   * the device can.
   */
  notes?: { perDay: number; parts?: boolean; piano?: boolean };
  /**
   * The monthly pool of free builds is switched on: anyone may build, signed in or not, up to `perDay` a day while
   * it lasts. The same whether or not it has money now, which POST /free/pool says.
   */
  pool?: { perDay: number };
  /** The Worker's switch for showing what the AI is thinking (SHOW_THINKING), for builds on a person's own key too. */
  thinking?: boolean;
}

/** A signed-in user's free AI tool builds, paid for with the app's key (apps/worker). */
export interface FreeStatus {
  /** Free builds each account gets, all tiers together. */
  limit: number;
  used: number;
  remaining: number;
  /** False once this month's free-build budget is spent by everyone together. */
  budgetOpen: boolean;
  /** The same for lesson notes and the planner, which need far less of it. Missing from older Workers. */
  assistsOpen?: boolean;
  /** True once too many of this account's free requests ended without a result. */
  paused: boolean;
  /** Free fixes allowed per build, for tools the free AI made. */
  repairsPerBuild: number;
  /** Free fixes still left, all builds together (builds × repairsPerBuild − fixes used). Missing from older Workers. */
  repairsRemaining?: number;
  /** In order: e.g. 2 builds on the best model, then 10 on a faster, cheaper one. */
  tiers: FreeTier[];
  /** The model and effort the next free build uses (the last tier's once all are used; fixes then use the model that made the tool). */
  model: string;
  effort: Effort;
  /** When the budget starts again (ISO date). */
  resetsAt: string;
  /** Free requests for everything else (lesson notes, the planner). */
  assists: {
    limit: number;
    used: number;
    remaining: number;
    model: string;
    effort: Effort;
  };
  /**
   * Paid credits (phase 19): `ready` when this account can pay for a request with credits once its
   * free allowance is used up (billing is open to it and it has at least one request's hold).
   * Absent from Workers without credits.
   */
  credits?: { ready: boolean };
  /**
   * Builds that carry on after their page is closed: whether new ones do, and how many are waiting for an
   * app (GET /free/builds), those still running included. Absent when neither.
   */
  background?: { on: boolean; waiting: number };
}

/** Why a free build was refused. */
export type FreeRefusal =
  | "used_up"
  | "busy"
  | "budget"
  | "failing"
  | "signed_out";
