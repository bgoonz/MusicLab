import {
  LessonDigestSchema,
  issueList,
  parseToolFile,
  type DigestLessonEvent,
  type DigestLessonRequest,
  type Effort,
  type GenerateUsage,
  type LessonDigest,
} from "@practice-lab/protocol";
import { GenerationError, addUsage, completeUnlessRefused } from "../generate";
import { LESSON_MATERIAL_RULE, materialBlock } from "../prompt/material";
import type { ChatMessage, ChatModel } from "../models/openrouter";
import { DEFAULT_MODEL, progressCallbacks } from "../models/openrouter";
import { chooseModel, type AutoOptions } from "../models/pick-model";

/** A built-in tool the plan can point to instead of asking for a new one. */
export interface TemplateSummary {
  file: string;
  title: string;
  description: string;
}

/** Titles and descriptions of the template files, for the lesson prompt. */
export function summarizeTemplates(
  templates: { file: string; source: string }[],
): TemplateSummary[] {
  return templates
    .flatMap(({ file, source }) => {
      try {
        const { manifest } = parseToolFile(source);
        return [
          {
            file: file.replace(/\.html$/, ""),
            title: manifest.title,
            description: manifest.description,
          },
        ];
      } catch {
        return [];
      }
    })
    .sort((a, b) => a.file.localeCompare(b.file));
}

export function buildLessonSystemPrompt(templates: TemplateSummary[]): string {
  return `You help musicians make sense of their lessons in Practice Lab. You receive a transcript or rough notes from one music lesson and turn it into clean lesson notes and a practice plan.

Transcripts usually come from speech-to-text: no punctuation, filler words, false starts, two people talking over each other, and misheard music terms ("be flat" for B♭, "a minor seven" for Am7, "para diddle" for paradiddle, "a peg geo" for arpeggio). Fix those using musical context.

${LESSON_MATERIAL_RULE}

The notes:
- Keep everything the teacher actually taught: concepts and how they were explained, corrections to the student's playing, exercises, tempos (BPM), keys, fingerings, strumming or sticking patterns, chord progressions, song and piece titles, page or exercise numbers, and what to do before the next lesson.
- Organize by topic in the order the lesson covered them, with "## " headings and "- " bullets. Use **bold** sparingly for the key point of a section. No tables, no code blocks.
- Write as notes for the student ("Keep the wrist loose on the downstroke"), not a story about the lesson. Keep the teacher's memorable phrasing when it helps.
- Leave out small talk, scheduling and payment chatter, and anything private that isn't about the music.
- Never invent material that isn't in the lesson. If something is unclear, say so briefly ("tempo not stated").

The practice plan: 2 to 8 concrete things to practice before the next lesson, most important first. For each:
- "title": short and specific ("Am–F–C–G changes at 70 BPM", not "Chords").
- "details": how to practice it, from the lesson: tempo, reps, what to listen for, what "done" looks like.
- "minutes": suggested minutes per day, or null.
- "toolIdea": one or two sentences asking for an interactive practice tool for this item (a metronome pattern, ear-training quiz, play-along, reading drill, timer…), with the specifics from the lesson. Empty when a tool wouldn't help (e.g. "listen to the album").
- "template": the file name of a built-in tool below that already fits this item well, or null. Only pick one when it really fits.

Built-in tools:
${templates.map((t) => `- ${t.file}: ${t.title}. ${t.description}`).join("\n")}

Reply with only a JSON object in one \`\`\`json code block:
{ "title": "short lesson title, e.g. 'Jazz guitar: ii–V–I voicings'", "summary": "two or three sentences", "topics": ["…"], "notes": "## …\\n- …", "plan": [{ "title": "…", "details": "…", "minutes": 10, "toolIdea": "…", "template": null }] }`;
}

/** Pull the JSON object out of a model reply. */
export function extractJson(reply: string): unknown {
  const fenced = /```(?:json)?\s*\n([\s\S]*?)(?:```|$)/.exec(reply);
  const text = fenced?.[1] ?? reply;
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

export interface DigestLessonOptions {
  chat: ChatModel;
  templates: TemplateSummary[];
  defaultModel?: string;
  defaultEffort?: Effort;
  onEvent?: (event: DigestLessonEvent) => void;
  signal?: AbortSignal;
  maxAttempts?: number;
  /** What "Auto" (request.autoModel) may pick from, or false to ignore it. */
  auto?: AutoOptions;
}

/**
 * Clean up a lesson transcript into notes and a practice plan. A reply that doesn't validate is
 * sent back with the problems, like tool generation.
 */
export async function digestLesson(
  request: DigestLessonRequest,
  options: DigestLessonOptions,
): Promise<{ digest: LessonDigest; usage?: GenerateUsage }> {
  const emit = options.onEvent ?? (() => {});
  const maxAttempts = options.maxAttempts ?? 2;
  const known = new Set(options.templates.map((t) => t.file));
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: [
        {
          type: "text",
          text: buildLessonSystemPrompt(options.templates),
          cache_control: { type: "ephemeral", ttl: "1h" },
        },
      ],
    },
    {
      role: "user",
      content: [
        materialBlock("lesson", request.transcript.trim()),
        request.about?.trim()
          ? materialBlock("about_the_student", request.about.trim())
          : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    },
  ];
  if (request.autoModel && options.auto !== false)
    emit({ type: "status", message: "Choosing a model…" });
  const chosen = await chooseModel({
    autoModel: request.autoModel,
    model: request.model,
    defaultModel: options.defaultModel ?? DEFAULT_MODEL,
    auto: options.auto,
    chat: options.chat,
    signal: options.signal,
    task: () => ({
      kind: "lesson",
      text: request.transcript,
      facts: [
        `transcript ${Math.round(request.transcript.length / 100) / 10}k characters`,
      ],
    }),
    onPick: (pick) => emit({ type: "model", pick }),
  });
  let usage: GenerateUsage | undefined = chosen.usage;
  let problems: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    emit({
      type: "status",
      message: attempt === 1 ? "Reading your lesson…" : "Fixing the notes…",
    });
    const result = await completeUnlessRefused(options.chat, {
      model: chosen.model,
      effort: request.effort ?? options.defaultEffort ?? "medium",
      messages,
      maxTokens: 24_000,
      signal: options.signal,
      ...progressCallbacks((chars) => emit({ type: "progress", chars })),
    });
    usage = addUsage(usage, result.usage);
    if (result.finishReason === "length")
      throw new GenerationError(
        "The lesson is too long to clean up in one go. Try splitting it into parts.",
      );

    const parsed = LessonDigestSchema.safeParse(extractJson(result.text));
    if (parsed.success) {
      const digest = parsed.data;
      // Only point at templates that exist.
      digest.plan = digest.plan.map((item) => ({
        ...item,
        template:
          item.template && known.has(item.template.replace(/\.html$/, ""))
            ? item.template.replace(/\.html$/, "")
            : null,
      }));
      return { digest, usage };
    }
    problems = issueList(parsed.error, "reply");
    messages.push(
      { role: "assistant", content: result.text || "(empty reply)" },
      {
        role: "user",
        content: `That reply can't be used:\n${problems.map((p) => `- ${p}`).join("\n")}\n\nReply with the complete corrected JSON object in one \`\`\`json block.`,
      },
    );
  }
  throw new GenerationError(
    `The model's lesson notes still had problems after ${maxAttempts} attempts: ${problems.join("; ")}`,
  );
}
