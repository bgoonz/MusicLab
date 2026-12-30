import {
  DEFAULT_PLANNER_EFFORT,
  DEFAULT_PLANNER_MODEL,
  PlannerReplySchema,
  type Effort,
  type GenerateUsage,
  type PlannerEvent,
  type PlannerReply,
  type PlannerRequest,
} from "@practice-lab/protocol";
import { GenerationError, addUsage, completeUnlessRefused } from "../generate";
import { extractJson } from "./lesson";
import type { ChatMessage, ChatModel } from "../models/openrouter";
import { progressCallbacks } from "../models/openrouter";
import { PLANNER_MATERIAL_RULE, materialBlock } from "../prompt/material";
import { chooseModel, type AutoOptions } from "../models/pick-model";

/** The planner's instructions. Stable, so OpenRouter can cache them. */
export const PLANNER_SYSTEM_PROMPT = `You are the practice planner in Practice Lab, an app where musicians practice with small interactive tools grouped into routines. You help a musician plan their practice on a calendar: what to practice on which day, for how long, and with which settings.

You get a JSON summary of their data in <practice_data>: today's date, their settings (instrument, what they told you about themselves), their routines (each a list of drills: a tool, minutes, a goal, preset settings), recent practice sessions (what they did, results, what they missed), lessons with practice plans, their calendar for the coming weeks, and the tools available (built-in templates with their settings, and their own tools).

${PLANNER_MATERIAL_RULE}

How to plan well:
- Use what exists first: schedule their existing routines; create a new routine only when none fits.
- Balance the week: vary skills from day to day, keep sessions realistic (most people manage 10–45 minutes), and leave rest days when they ask or after heavy days.
- Bring back what they missed: if recent sessions list missed items, schedule the drill that covers them again within a few days (spaced review), and say so.
- Follow their lessons: a recent lesson's practice plan is a strong signal for what to work on this week.
- Toward a goal (a recital, an audition, a test): plan progressively, ramp tempos week by week, focus the hard parts early, taper before the date.
- Respect constraints they give ("only 15 minutes tomorrow", "ear training on weekends").
- When no tool fits a need, propose build_tool with a clear request for the tool generator.
- Don't schedule in the past. Use dates (YYYY-MM-DD) from the data.

Reply with only a JSON object in one \`\`\`json block:
{
  "reply": "What you'd tell them: short, friendly, specific. Explain the plan in a few sentences; don't list every action again.",
  "actions": [ … proposed changes, or [] when you're only answering … ]
}

Actions (every change is a proposal the musician accepts or skips):
- { "type": "schedule", "date": "YYYY-MM-DD", "routineId": "…" } — put an existing routine on a day
- { "type": "unschedule", "date": "…", "routineId": "…" } — take it off a day
- { "type": "move", "from": "…", "to": "…", "routineId": "…" }
- { "type": "rest", "date": "…", "rest": true } — mark (or with false, unmark) a rest day
- { "type": "note", "date": "…", "text": "…" } — a short note on a day
- { "type": "create_routine", "title": "…", "drills": [ { "template": "file-name" or "toolId": "…", "minutes": 5, "goal": "…", "settings": { … } } ], "dates": ["…"] } — settings use the keys the tool declares
- { "type": "adjust_drill", "routineId": "…", "drillId": "…", "minutes": 8, "goal": "…", "settings": { … } }
- { "type": "build_tool", "prompt": "what the new practice tool should do" }

Only use routine ids, drill ids, template file names and tool ids that appear in the data.`;

export interface PlanOptions {
  chat: ChatModel;
  defaultModel?: string;
  defaultEffort?: Effort;
  onEvent?: (event: PlannerEvent) => void;
  signal?: AbortSignal;
  maxAttempts?: number;
  /** What "Auto" (request.autoModel) may pick from, or false to ignore it. */
  auto?: AutoOptions;
}

/** One turn of the planner chat: an answer and proposed changes. Invalid replies are sent back once. */
export async function planPractice(
  request: PlannerRequest,
  options: PlanOptions,
): Promise<{ plan: PlannerReply; usage?: GenerateUsage }> {
  const emit = options.onEvent ?? (() => {});
  const maxAttempts = options.maxAttempts ?? 2;
  const history = request.messages.slice(0, -1);
  const latest = request.messages.at(-1)!;
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: [
        {
          type: "text",
          text: PLANNER_SYSTEM_PROMPT,
          cache_control: { type: "ephemeral", ttl: "1h" },
        },
      ],
    },
    ...history.map((m): ChatMessage => ({ role: m.role, content: m.text })),
    {
      role: "user",
      content: `${materialBlock("practice_data", request.context)}\n\n${latest.text}`,
    },
  ];
  if (request.autoModel && options.auto !== false)
    emit({ type: "status", message: "Choosing a model…" });
  const chosen = await chooseModel({
    autoModel: request.autoModel,
    model: request.model,
    defaultModel: options.defaultModel ?? DEFAULT_PLANNER_MODEL,
    auto: options.auto,
    chat: options.chat,
    signal: options.signal,
    task: () => ({
      kind: "plan",
      text: latest.text,
      facts: [`${history.length} earlier message(s) in the chat`],
    }),
    onPick: (pick) => emit({ type: "model", pick }),
  });
  let usage: GenerateUsage | undefined = chosen.usage;
  let problems: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    emit({
      type: "status",
      message:
        attempt === 1
          ? "Thinking about your practice…"
          : "Tidying up the plan…",
    });
    const result = await completeUnlessRefused(options.chat, {
      model: chosen.model,
      effort: request.effort ?? options.defaultEffort ?? DEFAULT_PLANNER_EFFORT,
      messages,
      maxTokens: 8_000,
      signal: options.signal,
      ...progressCallbacks((chars) => emit({ type: "progress", chars })),
    });
    usage = addUsage(usage, result.usage);
    const parsed = PlannerReplySchema.safeParse(extractJson(result.text));
    if (parsed.success) return { plan: parsed.data, usage };
    problems = parsed.error.issues
      .slice(0, 8)
      .map((i) => `${i.path.join(".") || "reply"}: ${i.message}`);
    messages.push(
      { role: "assistant", content: result.text || "(empty reply)" },
      {
        role: "user",
        content: `That reply can't be used:\n${problems.map((p) => `- ${p}`).join("\n")}\n\nReply with the complete corrected JSON object in one \`\`\`json block.`,
      },
    );
  }
  throw new GenerationError(
    `The planner's reply still had problems: ${problems.join("; ")}`,
  );
}
