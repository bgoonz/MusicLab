import type { Block } from "../../app/text/rich-text";

/**
 * One tool's guide (/guides/{slug}-guide, ToolGuidePage.tsx). The page shows it in this order: the tool, `start`,
 * `controls`, `practice`, `questions`, the tool again, then `tech` well below. In every string, **bold** is only for
 * words the musician can read on the screen: tool-guides.test.ts looks each one up in the tool's own code.
 */
export interface ToolGuide {
  /** What the tool is for, in two or three sentences: the first text on the page. */
  intro: string;
  /** How to use it first, step by step. */
  start: { title: string; steps: readonly string[]; after?: readonly Block[] };
  /** Every setting and control, in groups, in the order the screen has them. */
  controls: readonly ControlGroup[];
  /** How to practise with it: an exercise or two that use what was just explained. */
  practice: { title: string; body: readonly Block[] };
  /** Things musicians search for or get stuck on, each with a short answer. */
  questions: readonly { q: string; a: string }[];
  /** The technology behind it: which parts of the SDK it uses, and how the sound, timing, microphone or notation works. */
  tech: readonly Block[];
}

export interface ControlGroup {
  title: string;
  intro?: string;
  items: readonly Control[];
}

export interface Control {
  /** The control's name exactly as the tool shows it. */
  name: string;
  /** The tool shows no name for it, so `name` only describes it ("The beat dots"). */
  unnamed?: true;
  /** What it does, with its choices and limits. */
  text: string;
  /** The tool's own settings (its manifest's keys) this explains. Every one must be explained somewhere. */
  settings?: readonly string[];
}
