import type {
  BriefSummary,
  BuildChoices,
  MadeWith,
  ModelPick,
} from "@practice-lab/protocol";
import { DEFAULT_EFFORT } from "@practice-lab/generator";
import { currentLanguage, intlLocale, msg, t, tn } from "../../i18n";
import type { Effort, Thought } from "@practice-lab/protocol";
import { needConnection } from "../../services/firestore/queued-write";
import { explainError } from "../load-state";

/**
 * Why an AI request can't be sent now, or null. Asked before sending: a request that never left the device would
 * otherwise be waited for as if it were running.
 */
export function cantSend(): string | null {
  try {
    needConnection();
    return null;
  } catch (error) {
    return explainError(error);
  }
}

/** The Worker's line while our free budget finishes a paid build (apps/worker finish-free.ts), here to be translated. */
export const FINISHING_FREE = msg(
  "Your credits don't cover the rest, so our free budget is finishing your tool…",
);

/** Effort as a setting's value ("Medium"), as a menu choice ("Medium effort"), and after a model's name. */
const EFFORT_LEVELS: Record<Effort, string> = {
  low: msg("Low"),
  medium: msg("Medium"),
  high: msg("High"),
};
const EFFORT_CHOICES: Record<Effort, string> = {
  low: msg("Low effort"),
  medium: msg("Medium effort"),
  high: msg("High effort"),
};
const MODEL_AT_EFFORT: Record<Effort, string> = {
  low: msg("{model} at low effort"),
  medium: msg("{model} at medium effort"),
  high: msg("{model} at high effort"),
};
export const effortLevel = (effort: Effort) => t(EFFORT_LEVELS[effort]);
export const effortChoice = (effort: Effort) => t(EFFORT_CHOICES[effort]);
export const modelAtEffort = (model: string, effort: Effort) =>
  t(MODEL_AT_EFFORT[effort], { model });

/**
 * "Auto": no model chosen, so a short call picks one for each request (Bryan, 9 December). Stored
 * as no saved model (`preferredModel` / `plannerModel` null), so it is what everyone starts with.
 */
export const AUTO_MODEL = "auto";
export const isAuto = (model: string) => model === AUTO_MODEL;

/**
 * The model fields of a request. For Auto: `autoModel`, plus the model to use if the pick fails
 * (today's default for this kind of request), so an older Worker that ignores Auto still runs it.
 */
export function modelFields(
  choice: string,
  fallback: string,
): { model: string; autoModel?: true } {
  return isAuto(choice)
    ? { model: fallback, autoModel: true }
    : { model: choice };
}

/**
 * The gear's choices on a request, by name. Nothing when they are all on their defaults or free AI pays (its
 * way of building is fixed); a change or fix has no plan and no examples, so only the prompt's size counts.
 */
export function choiceFields(
  mode: "create" | "refine" | "repair",
  choices: BuildChoices,
  payer: "key" | "free" | "credits",
): BuildChoices {
  if (payer === "free") return {};
  const { planModel, plan, examples, promptSize } = choices;
  return {
    ...(promptSize ? { promptSize } : {}),
    ...(mode !== "create"
      ? {}
      : {
          ...(plan ? { plan } : planModel ? { planModel } : {}),
          ...(examples ? { examples } : {}),
        }),
  };
}

/** What to keep with the version a request makes: its choices that weren't the defaults, or nothing. */
export function madeWithOf(
  sent: BuildChoices,
  model: string,
  effort: Effort,
  payer: "key" | "free" | "credits",
): MadeWith | undefined {
  if (payer === "free") return undefined;
  const made: MadeWith = {
    ...sent,
    ...(isAuto(model) ? {} : { model }),
    ...(effort === DEFAULT_EFFORT ? {} : { effort }),
  };
  return Object.keys(made).length ? made : undefined;
}

/** What the progress line shows while an AI request runs. */
export interface AiProgressState {
  startedAt?: number;
  /** When anything last arrived from the AI (a status, characters, or a keep-alive). */
  lastEventAt?: number;
  message?: string;
  chars?: number;
  /** Auto's choice for this request. */
  pick?: ModelPick;
  /** A new tool's plan, when the brief is on: its name and one line. */
  brief?: BriefSummary;
  /** The last things the AI was thinking, oldest first (Thinking.tsx). In this page's memory only. */
  thoughts?: NumberedThought[];
}

export interface NumberedThought extends Thought {
  n: number;
}
/** More than these wait to be read only if the page fell behind: then the oldest are skipped. */
const THOUGHTS_KEPT = 6;

/**
 * The thoughts with new ones added. English ones are shown in every language, as that is what the models mostly think
 * in; any other language only to those who read the app in it (docs/plans/ai-and-money/live-thinking.md).
 */
export function withThoughts<S extends AiProgressState>(
  state: S,
  fresh: readonly Thought[],
): S {
  let thoughts = state.thoughts ?? [];
  for (const { text, lang } of fresh) {
    if (lang !== "en" && lang !== currentLanguage()) continue;
    if (thoughts.some((known) => known.text === text)) continue;
    thoughts = [
      ...thoughts,
      { n: (thoughts.at(-1)?.n ?? 0) + 1, text, lang },
    ].slice(-THOUGHTS_KEPT);
  }
  return thoughts === state.thoughts || !thoughts.length
    ? state
    : { ...state, thoughts };
}

export function startProgress(now: number, message = t("Starting…")) {
  return {
    startedAt: now,
    lastEventAt: now,
    message,
    chars: undefined,
    brief: undefined,
    thoughts: undefined,
  };
}

type AiEvent =
  | { type: "status"; message: string }
  | { type: "progress"; chars: number }
  | { type: "model"; pick: ModelPick }
  | { type: "brief"; brief: BriefSummary }
  | ({ type: "thinking" } & Thought)
  | { type: string };

/** The progress after one streamed event. Any event shows the request is alive. */
export function progressAfter<S extends AiProgressState>(
  state: S,
  event: AiEvent,
  now: number,
): S {
  const next = { ...state, lastEventAt: now };
  if (event.type === "status" && "message" in event)
    next.message = event.message;
  if (event.type === "progress" && "chars" in event) next.chars = event.chars;
  if (event.type === "model" && "pick" in event) next.pick = event.pick;
  if (event.type === "brief" && "brief" in event) next.brief = event.brief;
  if (event.type === "thinking" && "text" in event)
    return withThoughts(next, [event]);
  return next;
}

/** Nothing from the AI for this long: say so, calmly. */
export const QUIET_MS = 45_000;

export function clock(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function duration(ms: number) {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 90) return tn(seconds, "{count} second", "{count} seconds");
  const minutes = Math.round(seconds / 60);
  return tn(minutes, "{count} minute", "{count} minutes");
}

/** The second line (what's happened, and for how long) and, when it has gone quiet, a notice. */
export function describeProgress(state: AiProgressState, now: number) {
  const elapsed = clock(now - (state.startedAt ?? now));
  const written = state.chars
    ? t("{thousands}k characters written", {
        thousands: (state.chars / 1000).toLocaleString(intlLocale(), {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }),
      })
    : t("Thinking before writing");
  const quietFor = now - (state.lastEventAt ?? state.startedAt ?? now);
  return {
    detail: `${written} · ${elapsed}`,
    quiet:
      quietFor >= QUIET_MS
        ? t(
            "Nothing new from the AI for {time}. Long requests can go quiet while the model thinks. You can keep waiting, or cancel and try again.",
            { time: duration(quietFor) },
          )
        : null,
  };
}

/** The one line that says which model Auto chose and why. */
export function pickLine(pick: ModelPick, name: (id: string) => string) {
  return pick.fellBack
    ? t("Auto couldn't choose this time, so {model} is used.", {
        model: name(pick.model),
      })
    : t("Auto chose {model}: {reason}", {
        model: name(pick.model),
        reason: t(pick.reason),
      });
}
