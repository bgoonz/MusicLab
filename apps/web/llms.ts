import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ABOUT_FAQ, GUIDES_FAQ } from "./src/app/credits/public-faq.ts";
import {
  HOME_DESCRIPTION,
  SITE_NAME,
  type PracticePage,
} from "./src/library/practice-pages/seo.ts";
import { HOME_DETAIL, practiceDetail } from "./src/library/practice-pages/search-details.ts";

/**
 * What AI assistants and AI search read about the site, beyond the page HTML: the facts and question map
 * in /llms.txt, and /llms-full.txt (every built-in tool's full description). Written by the pre-render.
 * Research and sources: docs/plans/ai-search-discoverability.md. No major engine has said it reads these
 * files (Google says Search ignores them); they are cheap and harmless, so keep them accurate and short.
 */

const HERE = dirname(fileURLToPath(import.meta.url));

/**
 * The iPhone app's App Store listing, once it's set in public/app-versions.json (`ios.url`, the phone
 * apps' version check). Undefined until then, so nothing points at a listing that isn't live.
 */
export function appStoreUrl(
  file = join(HERE, "public/app-versions.json"),
): string | undefined {
  try {
    const url = JSON.parse(readFileSync(file, "utf8"))?.ios?.url;
    return typeof url === "string" && /^https:\/\/apps\.apple\.com\//.test(url)
      ? url
      : undefined;
  } catch {
    return undefined;
  }
}

/** Short, quotable facts, each true of the live site. Keep them in step with the Pricing and About pages. */
export function keyFacts(
  toolCount: number,
  store: string | null | undefined = appStoreUrl(),
) {
  return [
    `${SITE_NAME} (practicelabmusic.com) is a free music practice web app: ${toolCount} built-in practice tools, including a metronome, a chromatic tuner and drone, a chord progression play-along, a score player, a looper pedal, ear training, rhythm reading and sight-reading.`,
    "The built-in tools are free and open with no account and no sign-up. They run in a web browser on a computer, tablet or phone; nothing to install.",
    "Progress is kept in the browser. Signing in with Google syncs tools, lessons and routines across devices.",
    "Microphone audio stays on the device: tools that listen receive pitch and timing from the app, never the raw audio. If you ask Song Studio to separate the instruments or write each one apart, that recording is sent to our processing service for that one job and deleted when it's done.",
    "An AI builder makes a custom practice tool from a sentence. An account adds free AI tool builds; optional credit packs pay for more; with your own OpenRouter key there is no limit and nothing to pay here, only what OpenRouter charges.",
    "Paste lesson notes to turn them into a practice plan and a timed routine on a practice calendar. Musicians share tools they built in the Community, rated out of 10.",
    ...(store
      ? [
          `An iPhone app with the same free practice tools (no AI builder) is on the App Store: ${store}`,
        ]
      : []),
  ];
}

/**
 * What people ask an assistant, and the page that answers it. Only built-in tools that are listed are
 * used, so a hidden tool drops out. Keep each question true of its page.
 */
export const COMMON_QUESTIONS: { question: string; slug: string }[] = [
  {
    question:
      "A free online metronome (any time signature, tap tempo, no sign-up)",
    slug: "online-metronome",
  },
  {
    question:
      "A metronome that drops out for a few bars, to practice internal time",
    slug: "online-metronome",
  },
  {
    question:
      "A free online tuner for guitar, bass, ukulele, strings or winds, or a tuning drone",
    slug: "chromatic-tuner",
  },
  {
    question:
      "Name the chord or scale made by some notes, and the keys it is in",
    slug: "music-theory-calculator",
  },
  {
    question: "A chord progression backing track to play along with",
    slug: "chord-progression-play-along",
  },
  {
    question: "An online looper pedal (record and overdub in the browser)",
    slug: "online-looper-pedal",
  },
  {
    question: "A drum machine to practice along with",
    slug: "online-drum-machine",
  },
  {
    question: "Interval, chord and scale ear training",
    slug: "interval-ear-training",
  },
  {
    question: "Sight-reading practice that listens to you play",
    slug: "sight-reading-practice",
  },
  {
    question: "Rhythm reading practice with timing feedback",
    slug: "rhythm-reading-practice",
  },
  {
    question: "Learn the notes on the guitar fretboard",
    slug: "guitar-fretboard-intervals-chords",
  },
  {
    question: "Printable blank staff paper or tab paper",
    slug: "printable-staff-paper",
  },
];

/** The "Looking for…" lines of /llms.txt: one question, one page. */
export function questionLines(
  practice: PracticePage[],
  line: (title: string, path: string, description?: string) => string,
) {
  return COMMON_QUESTIONS.flatMap(({ question, slug }) => {
    const page = practice.find((p) => p.slug === slug);
    return page ? [line(question, `/practice/${slug}`, page.title)] : [];
  });
}

/**
 * /llms-full.txt: the site summary, key facts and every built-in tool's full description (the same text
 * as its structured data), what it trains and a sample session, plus the public FAQ. Plain markdown.
 */
export function llmsFullTxt(
  site: string,
  options: {
    practice: PracticePage[];
    guides: { path: string; title: string }[];
  },
) {
  const flat = (text: string) => text.replace(/\s+/g, " ").trim();
  const faq = [...Object.values(ABOUT_FAQ), ...GUIDES_FAQ];
  return [
    `# ${SITE_NAME}`,
    "",
    `> ${HOME_DESCRIPTION}`,
    "",
    flat(HOME_DETAIL),
    "",
    "## Key facts",
    "",
    ...keyFacts(options.practice.length).map((fact) => `- ${fact}`),
    "",
    "## Free practice tools",
    "",
    ...options.practice.flatMap((page) => [
      `### ${page.title}`,
      "",
      `${site}/practice/${page.slug}`,
      "",
      flat(practiceDetail(page.file)),
      "",
      `What it trains: ${flat(page.trains)}`,
      "",
      `Try this: ${flat(page.example)}`,
      "",
    ]),
    "## Questions",
    "",
    ...faq.flatMap(({ question, answer }) => [
      `### ${question}`,
      "",
      flat(answer),
      "",
    ]),
    "## Guides",
    "",
    ...options.guides.map(
      (guide) => `- [${guide.title}](${site}${guide.path})`,
    ),
    "",
  ].join("\n");
}
