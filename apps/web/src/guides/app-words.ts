import type { Block } from "../app/text/rich-text";
import { msg } from "../i18n";
import type { Guide } from "./messages";

/**
 * What a guide says differently in the phone apps, which have no builder, publishing or import of one tool. By the
 * start of the website's text (messages.ts); null: left out. guides.test.ts checks that each start is still there.
 */
export const APP_WORDS: readonly (readonly [
  slug: string,
  start: string,
  app: string | null,
])[] = [
  [
    "practice-routines",
    "Drag routines onto days",
    msg("Drag routines onto days to plan a week."),
  ],
  [
    "slow-down-and-loop-a-song",
    "Open a recording in your browser",
    msg(
      "Open a recording, loop the hard bars, slow them down without changing the pitch, and work back up to full speed.",
    ),
  ],
  [
    "save-and-share",
    "Keep a practice tool as a file",
    msg(
      "Keep a practice tool as a file, or send someone a copy that runs in any browser.",
    ),
  ],
  [
    "save-and-share",
    "**Saved automatically.**",
    msg(
      "**Saved automatically.** Every tool is saved on this device, or in your account when you're signed in, so it's on every device.",
    ),
  ],
  [
    "save-and-share",
    "**Export** a tool",
    msg(
      "**Export** a tool as one `.html` file to keep or send it. It opens in any browser.",
    ),
  ],
  ["save-and-share", "**Publish** a tool", null],
  [
    "your-data",
    "Without an account, your tools",
    msg(
      "Without an account, your tools, versions, saved progress, lessons, routines and settings are stored on this device. Microphone timing (measured from the bar above tools that listen) is kept per device.",
    ),
  ],
  [
    "your-data",
    "When you build or change a tool",
    msg(
      "This is about the website: the app has no AI builder. When you build or change a tool, clean up a lesson, or use the planner, what you typed (and the tool or lesson involved) goes to OpenRouter and the model you chose. With your own key it goes straight from your browser; with free hosted AI it goes through Practice Lab's server, which keeps the cost, whether it worked, and the new tool's title, not what you typed. It also keeps the finished result for up to two days, so your browser can collect it if the connection breaks.",
    ),
  ],
];

/** The guide in the phone apps' words. */
export function inTheApp(guide: Guide): Guide {
  const mine = APP_WORDS.filter(([slug]) => slug === guide.slug);
  if (!mine.length) return guide;
  const said = (text: string): string | null => {
    const found = mine.find(([, start]) => text.startsWith(start));
    return found ? found[2] : text;
  };
  const all = (list: readonly string[]) =>
    list.map(said).filter((text) => text !== null);
  return {
    ...guide,
    summary: said(guide.summary) ?? guide.summary,
    body: guide.body.flatMap((block): Block[] => {
      if (typeof block === "string") return all([block]);
      if ("ul" in block) return [{ ul: all(block.ul) }];
      if ("ol" in block) return [{ ol: all(block.ol) }];
      return [block];
    }),
  };
}
