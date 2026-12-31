import {
  CATEGORIES,
  PERMISSIONS,
  serializeToolFile,
  type GenerateRequest,
} from "@practice-lab/protocol";
import type { ChatMessage, TextPart } from "../models/openrouter";
import {
  CURATED_EXAMPLES_V1,
  DEFAULT_PROMPT_VARIANT,
  exampleCandidates,
  examplesFor,
  type PromptVariant,
  isLean,
} from "./prompt-variants";
import { pickExamples } from "./example-picker";
import { TOOL_MATERIAL_RULE, materialBlock } from "./material";
import { briefBlock, type Brief } from "../brief";
import { EDIT_FORMAT } from "../edits";
import { leanBlock, leanCore, leanSelection } from "./lean-prompt";

/** The documents the generator teaches the model with. Loaded from disk on the server, bundled in the browser. */
export interface GeneratorSources {
  /** packages/sdk/REFERENCE.md */
  reference: string;
  /** templates/README.md */
  conventions: string;
  /** Every template tool file. */
  templates: { file: string; source: string }[];
  /**
   * packages/generator/examples/: the one-tool version of a template that a merge made several tools long,
   * by the merged template's file name, and of a curated example whose template was merged away
   * (RETIRED_EXAMPLES). The curated arms and the lean prompt's candidates show them instead, so a merge
   * doesn't change the prompt (template reduction rounds 2 and 3). Not shipped and never in the Library.
   */
  examples?: { file: string; source: string }[];
}

/**
 * The "## Conventions" part of templates/README.md: the rest is a catalogue and notes for contributors, about
 * a quarter of the lean prompt (docs/proposals/ai-and-money/ai-call-savings.md). The whole text if that heading ever goes.
 */
export function conventionsOnly(readme: string): string {
  const start = readme.indexOf("## Conventions");
  if (start < 0) return readme;
  const end = readme.indexOf("\n## ", start + 3);
  return readme.slice(start, end < 0 ? undefined : end).trim();
}

/**
 * The system prompt is identical for every request and placed first, so OpenRouter can cache it.
 * Nothing request-specific may go in here. `variant` picks which templates go in as examples
 * (prompt-variants.ts); every host sends "full", the default.
 */
export function buildSystemPrompt(
  sources: GeneratorSources,
  variant: PromptVariant = DEFAULT_PROMPT_VARIANT,
): string {
  const lean = isLean(variant);
  const templates = examplesFor(sources.templates, variant, sources.examples)
    .map((t) => `<template file="${t.file}">\n${t.source.trim()}\n</template>`)
    .join("\n\n");
  // lean-v1 (lean-prompt.ts): the reference's core here; the sections and examples a request needs
  // follow in a block of their own, after this cached prefix.
  const reference = lean
    ? leanCore(sources.reference)
    : sources.reference.trim();
  const scope = lean
    ? "The reference below is the core of the API, and the parts this tool is likely to need follow it in <more_reference>. Nothing outside the reference and the standard browser DOM is available, so use only what it documents."
    : "The reference below is the complete API, and nothing outside it and the standard browser DOM is available.";

  return `You write music-practice tools for Practice Lab. Musicians describe what they want to practice, paste notes from a lesson, or attach a picture of a tool, and you build a focused, interactive tool for it.

A tool is a single HTML file that runs in a sandboxed iframe. The Practice SDK is preloaded as the global \`lab\`. ${scope} Its first section, "What the SDK gives you", lists every capability and the permission each needs: check it before writing anything yourself. The next, "Combining capabilities", shows how they fit together (sing-back, sight-reading, play-alongs, quizzes that remember, call and response); most good tools join two or three.

<sdk_reference>
${reference}
</sdk_reference>

<template_guide>
${(variant === "lean-v2" ? conventionsOnly(sources.conventions) : sources.conventions).trim()}
</template_guide>

How to build a good tool:
- Work out the musical goal first: what skill is being trained, and what would a good teacher have the student do? Build that, not a generic widget.
- Pictures attached to a request are a reference: a photo of a tool, a sketch, a chart, or a screen. Use them to understand what to practice and how the screen should be arranged. Rebuild that idea with the SDK and lab-* components. Do not copy logos, trademarks, or artwork from the picture.
- Keep it to one focused screen with a clear primary action, sensible defaults and musicians' vocabulary.
- It must fit one phone screen (about 390×520 px for the tool) with no scrolling to use it, before and after Start. Put settings in a .lab-settings grid, one closed <details id="advanced"> whose summary is "Settings" (never "Advanced" or "Options"), or on elements marked data-lab-settings (a bare select gets an aria-label): on a phone the SDK moves them into the Settings panel the app opens, with the instructions as How to use, so nothing is lost. On screen keep the main button, what is asked, the answers three or four to a row, scores in one short row and room kept for feedback. Use the SDK classes and components, which shrink themselves on phones, not your own sizes; any other phone layout goes in @media (max-width: 520px), and the desktop layout stays as it is.
- New tools start easy:
  - The tool is playable from the first button press. No setup screen.
  - The default tempo is 70 BPM or less (the setting's default, the <lab-tempo> value and any fallback; a ramp or preset starts there too; a score's or recording's own written tempo stays as written), the click on when the exercise has a beat, and only the notes the exercise is about.
  - One setting moves from a guided version (fewer choices, hints on) to a free one.
- Anything rhythmic is scheduled with the \`time\` from clock callbacks, and screen updates go in \`ui()\`. Never use setInterval or setTimeout for musical timing.
- Where it helps, make progress visible and keep it with lab.save / lab.load (bests, streaks, settings).
- To practice with real recordings or videos: for a link (YouTube, TikTok, Facebook, Instagram) use lab.video and adapt to the site's capabilities (only YouTube changes speed; Instagram can only be shown; TikTok obeys the tool only after the musician presses play inside it once, so wait for state.loaded and tell them); for a file the musician has, or when they need to slow down, transpose, filter or loop precisely, use lab.media. Declare "video" or "media" in permissions. For sections (intro, verse, solo) use markers: lab.media.markers / lab.video.markers ([{ id, time, name }], saved with the recording, so the musician's own markers are already there), addMarker(name?, time?), renameMarker, removeMarker and loopBetween(a, b?) (b left out = to the next marker); set({ markers: [...] }) replaces them all in one request. Never put an <iframe>, a remote <video>/<audio> source or a file input for media in the tool itself.
- When hearing yourself back helps (singing, a solo, sight-reading a passage, comparing with a recording), let the musician record takes with lab.takes and declare "record": call lab.takes.record({ countIn, at, name }) only from a button they press (the app refuses otherwise; pass at to begin later), lab.takes.stop() for the new take, lab.takes.play(take, { from, at, withReference }) to listen back lined up with the clock or lab.media, and setData to keep your scores with it. The app shows the recording sign and the list of takes; never record or play audio any other way.
- For a looper pedal (record a loop, overdub layers over it), use lab.looper with "record": lab.looper.record({ bars, bpm, beatsPerBar, countIn }) from a press sets the first layer (leave bars out for a free loop closed by lab.looper.finish()); later record() calls overdub while it plays. lab.looper.pedal() is the one-button record/finish/overdub footswitch; give it separate play() and stop() buttons. mute, volume, remove, undo, redo, clear, setSpeed(0.5 | 1), setReverse, save() (a WAV, asked) and keep({ layers: true }) (as takes) work on it; draw layers from lab.looper.onChange state and peaks(layer). The app records and plays the loop on its own clock; tell the musician to wear headphones. To let them pick an input, lab.looper.sources({ ask: true }) from a press lists microphones and audio interfaces after the permission prompt, lab.looper.setInput({ source: "microphone", deviceId, channel }) chooses one (or source: "midi"; channel 0 mixes all of an interface's inputs, 1–8 picks one), lab.looper.monitor(true) from a press shows its level in state.level (state.monitoring) so the musician can set the gain before recording, and lab.looper.loadFile() from a press adds an audio file as a layer. state.input.permission is "granted" once the microphone is allowed.
- When the musician would want to take something away (a groove or exercise as MIDI, a backing track as audio, a chart, a practice log as CSV), add a Save button that calls lab.export with lab.notation.toMidi or lab.render.wav, and declare "export" in permissions. The app asks before saving; never call lab.export on load or without a click, and never build a download link yourself.
- Use the SDK's ready helpers rather than writing your own: lab.band with a chart (lab.charts) and a style for backing (it voices chords, plays a bass line, fills and swing like a real band; feel: "strict" only when the band itself must be exactly on the grid), lab.music.voice for a comping part of your own (never root-position block chords or a home-made synth), lab.score.drift for timing while the click is silent, lab.tuning (reference pitch, temperaments, transposing instruments, solfège, lab.tuning.instruments and the lab-tuner instrument attribute) for tuners and intonation, lab.analysis (stability, vibrato, range) for singing and long tones. A tuner shows whole cents, as hardware tuners do; let <lab-tuner> ease its needle rather than redrawing on every raw frame.
- Style with the lab-* components, classes and CSS variables so the tool works in light and dark themes.
- Write readable code. People and future edits will read it.
- When changing an existing tool, keep everything the request doesn't ask to change, including the manifest id.
${TOOL_MATERIAL_RULE}

Output format: at most two short sentences saying what you built or changed, then the complete tool file in one \`\`\`html code block. The file starts with its manifest:

<script type="application/lab-manifest">
{ "id": "short-kebab-id", "version": 1, "sdkVersion": "0", "title": "…", "description": "…", "category": "…", "instructions": "…", "permissions": [] }

Permissions are any of: ${PERMISSIONS.filter((p) => p !== "youtube" && p !== "audio").join(", ")} (only the ones the tool uses).
</script>

The category is one of: ${CATEGORIES.join(", ")}. The description is one or two sentences for the library; instructions say how to practice with the tool. Always return the whole file, never a diff or an excerpt.${
    lean
      ? ""
      : `

<examples>
${variant === "full" ? "These are the current templates." : "These are some of the current templates, chosen to show each kind of capability."} Follow their patterns and their quality bar.

${templates}
</examples>`
  }`;
}

/** What the musician told us about themselves (settings), for requests that build or change a tool. */
function aboutBlock(about: string | undefined) {
  return about?.trim()
    ? `${materialBlock("about_the_musician", about.trim())}\nFit the tool to this musician where it makes sense (instrument, range, notation, level).`
    : null;
}

function pictureNote(images: readonly string[] | undefined): string | null {
  if (!images?.length) return null;
  const noun =
    images.length === 1
      ? "A picture is attached"
      : `${images.length} pictures are attached`;
  const pronoun = images.length === 1 ? "it" : "them";
  return `${noun}. Use ${pronoun} as a reference for what to build, as your instructions describe.`;
}

export function buildUserMessage(
  request: GenerateRequest,
  hints?: BuildHints,
): string {
  switch (request.mode) {
    case "create":
      return [
        "Build a new practice tool.",
        materialBlock("request", request.prompt),
        request.lesson?.trim()
          ? `${materialBlock("lesson_notes", request.lesson.trim())}\nBase the tool on what this lesson actually worked on.`
          : null,
        aboutBlock(request.about),
        pictureNote(request.images),
        hints?.brief ? briefBlock(hints.brief) : null,
      ]
        .filter(Boolean)
        .join("\n\n");
    case "refine":
      return [
        `Here is the current tool:\n${materialBlock("current_tool", serializeToolFile(request.base), "")}`,
        `Change it as follows:\n${materialBlock("request", request.prompt)}`,
        aboutBlock(request.about),
        pictureNote(request.images),
        hints?.edits
          ? `For this change, answer with edits rather than the whole file. ${EDIT_FORMAT}`
          : null,
      ]
        .filter(Boolean)
        .join("\n\n");
    case "repair":
      return [
        `This tool failed when it ran in the sandbox:\n${materialBlock("current_tool", serializeToolFile(request.base), "")}`,
        materialBlock("errors", request.errors.map((e) => `- ${e}`).join("\n")),
        request.prompt
          ? materialBlock("original_request", request.prompt)
          : null,
        pictureNote(request.images),
        "Find and fix the cause. Otherwise keep the tool's behaviour the same.",
        hints?.edits
          ? `For this fix, answer with edits rather than the whole file. ${EDIT_FORMAT}`
          : null,
      ]
        .filter(Boolean)
        .join("\n\n");
  }
}

/** The user turn: text, plus any pasted pictures as image parts the model can see. */
export function buildUserContent(
  request: GenerateRequest,
  hints?: BuildHints,
): ChatMessage["content"] {
  const text = buildUserMessage(request, hints);
  if (!request.images?.length) return text;
  return [
    { type: "text", text },
    ...request.images.map((url) => ({
      type: "image_url" as const,
      image_url: { url },
    })),
  ];
}

/**
 * The templates "curated-v1-picked" adds for this request: only for a new tool (a refine or repair
 * already carries the tool it changes), matched on the request and any lesson notes. For "lean-v1",
 * the examples its per-request block carries.
 */
export function pickedExamplesFor(
  sources: GeneratorSources,
  request: GenerateRequest,
  variant: PromptVariant = DEFAULT_PROMPT_VARIANT,
  hints?: BuildHints,
): { file: string; source: string }[] {
  if (isLean(variant)) return leanSelection(sources, request, hints).examples;
  if (variant !== "curated-v1-picked" || request.mode !== "create") return [];
  // A merged template as its one-tool version, as the curated examples and the lean prompt show it.
  return pickExamples(
    `${request.prompt}\n${request.lesson ?? ""}`,
    exampleCandidates(sources.templates, sources.examples),
    CURATED_EXAMPLES_V1,
  );
}

/**
 * What a brief (step 3, brief.ts) adds to a new tool's request: the capability ids and template files
 * the lean prompt should carry, and the plan itself for the model that writes the tool.
 */
export interface BuildHints {
  capabilities?: readonly string[];
  examples?: readonly string[];
  brief?: Brief;
  /** A change or fix answers with edits (edits.ts, step 4). */
  edits?: boolean;
}

/**
 * How long the cached prompt prefix lives (step 1.3 of docs/plans/ai-and-money/ai-build-cost-and-speed.md, 11 December).
 * A 5-minute cache write costs 1.25 times the input price and a 1-hour one 2 times; a read costs 0.1 times
 * either way and restarts the timer. Build usage since 10 December showed one hosted build in a day, cold,
 * with no change or fix after it: the hour was paid for and never used. A build's own correction and the
 * Workshop's automatic fix follow within minutes, so they still read the cache. Go back to "1h" when
 * people iterate on tools more (Admin → System → Build usage shows how far apart builds are).
 */
export const PROMPT_CACHE_TTL: "5m" | "1h" = "5m";

/** An OpenRouter cache breakpoint with this lifetime (the documented 5-minute form has no `ttl`). */
export function cacheControl(
  ttl: "5m" | "1h",
): NonNullable<TextPart["cache_control"]> {
  return ttl === "1h"
    ? { type: "ephemeral", ttl: "1h" }
    : { type: "ephemeral" };
}

export function buildMessages(
  sources: GeneratorSources,
  request: GenerateRequest,
  variant: PromptVariant = DEFAULT_PROMPT_VARIANT,
  hints?: BuildHints,
): ChatMessage[] {
  if (isLean(variant)) {
    const extra = leanBlock(leanSelection(sources, request, hints));
    return [
      {
        role: "system",
        content: [
          {
            type: "text",
            text: buildSystemPrompt(sources, variant),
            cache_control: cacheControl(PROMPT_CACHE_TTL),
          },
          // This request's sections and examples. lean-v1 caches them for the build's own correction;
          // lean-v2 doesn't, as about 1 build in 15 has one and the write costs a quarter more every time.
          ...(extra
            ? [
                {
                  type: "text" as const,
                  text: extra,
                  ...(variant === "lean-v2"
                    ? {}
                    : { cache_control: cacheControl("5m") }),
                },
              ]
            : []),
        ],
      },
      { role: "user", content: buildUserContent(request, hints) },
    ];
  }
  const picked = pickedExamplesFor(sources, request, variant);
  return [
    // A cache breakpoint on the large, stable prefix (PROMPT_CACHE_TTL). Examples picked for this
    // request come after it, so the prefix stays shared by every request; their own 5-minute
    // breakpoint covers this build's correction call.
    {
      role: "system",
      content: [
        {
          type: "text",
          text: buildSystemPrompt(sources, variant),
          cache_control: cacheControl(PROMPT_CACHE_TTL),
        },
        ...(picked.length
          ? [
              {
                type: "text" as const,
                text: `<more_examples>\nThese templates are close to what this musician asked for. Follow their patterns where they fit.\n\n${picked
                  .map(
                    (t) =>
                      `<template file="${t.file}">\n${t.source.trim()}\n</template>`,
                  )
                  .join("\n\n")}\n</more_examples>`,
                cache_control: cacheControl("5m"),
              },
            ]
          : []),
      ],
    },
    { role: "user", content: buildUserContent(request, hints) },
  ];
}
