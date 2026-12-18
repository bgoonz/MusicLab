import type { Block } from "../app/rich-text";
import { msg } from "../i18n";

/**
 * The words of /guides and every guide page (phase 18): short walkthroughs for musicians, an
 * explanation of where data goes, and a developer guide. Markup inside strings is described in
 * app/rich-text.ts. Every text is marked with msg() and shown through localize() or t(); the developer
 * guide's body stays English (its title and summary are translated). Each guide is one page at /guides/:slug; keep slugs.ts in step with GUIDES.
 */

export interface Guide {
  slug: string;
  title: string;
  summary: string;
  audience: "musicians" | "developers";
  body: readonly Block[];
}

/** The /guides index page. */
export const GUIDES_PAGE = {
  metaDescription: msg(
    "Learn how to build a custom practice tool, turn lesson notes into timed drills, and schedule your music practice with routines and the calendar.",
  ),
  eyebrow: msg("Guides"),
  title: msg("How Practice Lab fits together"),
  lede: msg(
    "**Tools** are small practice exercises. A **routine** strings tools together with minutes for each, and the **calendar** plans routines across your week.",
  ),
  ledeEnd: {
    aiOn: msg(" Lessons, the community and AI all feed into that plan."),
    aiOff: msg(" Lessons and the community feed into that plan."),
  },
  musicians: {
    title: msg("How do I use the practice tools?"),
    intro: msg(
      "Open a ready-made drill, then use these guides to plan your practice, save your work or share a tool.",
    ),
  },
  glossaryTitle: msg("Words we use"),
  developersTitle: msg("For developers"),
  moreGuides: msg("More guides"),
  notFound: {
    metaTitle: msg("Guide not found | Practice Lab"),
    title: msg("Guide not found"),
    back: msg("All guides"),
  },
} as const;

export const GUIDES: readonly Guide[] = [
  {
    slug: "build-a-tool",
    title: msg("Build a practice tool"),
    summary: msg(
      "Describe what you want to work on and get a working tool in about a minute.",
    ),
    audience: "musicians",
    body: [
      {
        ol: [
          msg(
            `On the [Library](/), answer *What do you want to practice?* in a sentence: "a metronome that drops out every fourth bar", "flashcards for notes on the bass clef up to two ledger lines", "trade fours with me over a blues in F".`,
          ),
          msg(
            "Press **Build tool**. Free AI tool builds need an account: sign in to use the free hosted AI allowance when available. Without signing in, add your own OpenRouter key. You can buy credits in [Plan & billing](/settings#billing) or add your own OpenRouter key in [AI settings](/settings#ai). Under *Options* you can pick the model and how hard it thinks, when you pay with your own key or credits.",
          ),
          msg(
            `The tool opens in the Workshop. Try it. If it isn't right, describe the change ("make the clicks louder, add a tempo slider") and press **Change this tool**. Then press **Keep change**, or **Undo** to go back.`,
          ),
          msg(
            "If a tool shows an error, it goes back to the AI for up to two automatic fixes, or press **Fix with AI** in its console.",
          ),
        ],
      },
      msg(
        "Not sure what to ask for? Start from one of the ready-made templates (metronomes, ear training, rhythm, sight-reading, theory, play-along) and press **Customize with AI**.",
      ),
    ],
  },
  {
    slug: "practice-routines",
    title: msg("Practice with routines and the calendar"),
    summary: msg(
      "Put drills in order with timers and goals, plan them on days, and see what you did.",
    ),
    audience: "musicians",
    body: [
      msg(
        "A **routine** is a list of drills. Each drill is a tool opened for a set number of minutes, with a goal and, when the tool has them, preset settings (tempo, level, which intervals).",
      ),
      {
        ol: [
          msg(
            "On the [Calendar](/calendar), start the 10-minute warm-up, make a routine from scratch, or turn a lesson's plan into one.",
          ),
          msg(
            "**Start** walks through the drills with a timer. A chime says time's up; you decide when to move on.",
          ),
          msg(
            "The **recap** shows time spent and what each tool reported, and asks where to pick up next time. The calendar shows that note next time.",
          ),
          msg(
            `Drag routines onto days to plan a week, or ask the practice planner ("I have a recital in three weeks"). Nothing changes until you accept its suggestions.`,
          ),
        ],
      },
      msg(
        "Quizzes remember what you missed and bring those items back in later sessions about half the time. Each drill can turn this off.",
      ),
    ],
  },
  {
    slug: "practice-with-a-gap-click",
    title: msg("How to practice with a metronome that drops out"),
    summary: msg(
      "Use silent bars to check whether you keep a steady beat, then make the gaps longer as your timing improves.",
    ),
    audience: "musicians",
    body: [
      { h2: msg("How do I set up a gap click?") },
      msg(
        "Open the [Metronome with Silent Bars](/practice/metronome-with-silent-bars). Begin with two bars of clicks followed by two bars of silence. If the gap feels too long, set **Clicks on** to four bars and **Silent** to one bar. Pick a comfortable tempo and repeat a short phrase or tap quarter notes through the silence.",
      ),
      { h2: msg("How can I tell if I rushed or slowed down?") },
      msg(
        "Listen for the first click after the gap. If you expected the downbeat before it sounded, you rushed. If it sounded before you expected it, you slowed down. Keep counting through the gap and try again with the same settings.",
      ),
      { h2: msg("Can I do this in two minutes?") },
      msg(
        "Set **80 BPM**, **Clicks on** to two bars, **Silent** to two bars, and **Speed up each cycle by** to 0 BPM. Press play. After the count-in, tap or play quarter notes for the two bars of clicks and keep going through the two silent bars. Check where you land when the click returns. Repeat three times, then try the same drill with a short phrase from a song you're learning.",
      ),
      msg(
        "To measure how early or late you land, tap the beat on the pad (or press Space) while it plays. After each cycle the tool shows whether you rushed or dragged. Under **Advanced** you can clap into the microphone instead.",
      ),
      { h2: msg("When should I make it harder?") },
      msg(
        "Once you land with the click three times in a row, add a silent bar or shorten the audible section. When you can hold the pulse through several silent bars, try setting **Speed up each cycle by** to 2 BPM to build up to your target tempo.",
      ),
    ],
  },
  {
    slug: "save-and-share",
    title: msg("Save, export and share your tools"),
    summary: msg("Files, the community library, and ratings."),
    audience: "musicians",
    body: [
      {
        ul: [
          msg(
            "**Saved automatically.** Every tool is saved in this browser, or in your account when you're signed in, so it's on every device.",
          ),
          msg(
            "**Export** a tool as one `.html` file to keep or send it. Importing a file for a tool you already have replaces that tool with the file's version.",
          ),
          msg(
            "**Publish** a tool to the [community](/community) under a name you choose. Anyone can use it, rate it out of 10, or add a copy to their own library to change. Your saved progress stays private. After you change the tool you can publish it again, or unpublish at any time.",
          ),
          msg(
            "**Everything at once:** Settings → Your data exports every tool, lesson, routine and setting as one file you can import later.",
          ),
        ],
      },
    ],
  },
  {
    slug: "lessons-to-routines",
    title: msg("Turn a lesson into a routine"),
    summary: msg(
      "Paste a transcript or notes; get organized notes, a practice plan, tools and a routine.",
    ),
    audience: "musicians",
    body: [
      // The home page told this story until 17 December 2026 (U4 of the intuitive app plan); it lives here now.
      msg(
        "**From lesson notes to a daily routine, in minutes.** Paste what your teacher told you, or describe one drill. Practice Lab builds the tools, times them into a routine and puts it on your practice calendar, then recaps how it went. Lessons and the calendar are in [Settings → Beta features](/settings#beta).",
      ),
      {
        ol: [
          msg(
            "Open [Lessons → Add a lesson](/lessons/new). Paste a transcript (from Zoom, a voice recorder or a transcription app), open a `.txt`, `.vtt` or `.srt` file, or type your own notes.",
          ),
          msg(
            `**Clean up with AI** fixes speech-to-text mistakes ("be flat" → B♭), drops small talk, and writes notes plus a practice plan of a few items with minutes and how to practice them.`,
          ),
          msg(
            "Each plan item links to a template that fits, or offers **Build a tool** with the lesson's context already filled in.",
          ),
          msg(
            "Press **Make a practice routine** to turn the plan into a routine, then plan it on the calendar.",
          ),
        ],
      },
      msg(
        "The original transcript stays with the lesson, so you can redo the notes later. **Redo with AI** keeps plan items you checked off or built tools for.",
      ),
    ],
  },
  {
    slug: "your-data",
    title: msg("Where your data goes"),
    summary: msg(
      "What stays on your device, what syncs to your account, what goes to an AI provider, and how to remove it.",
    ),
    audience: "musicians",
    body: [
      { h2: msg("On this device") },
      msg(
        "Without an account, your tools, versions, saved progress, lessons, routines and settings are stored in this browser (IndexedDB and local storage). Your OpenRouter key is always stored here only, encrypted, and is never sent to Practice Lab. Microphone timing (measured from the bar above tools that listen) is kept per device.",
      ),
      { h2: msg("In your account") },
      msg(
        "Signing in with Google moves that data into your account (Google Firestore) so it follows you to other devices. Only you can read it. Your account record holds your name and when you were last active, for the admin dashboard; no email.",
      ),
      { h2: msg("Sent to an AI provider") },
      msg(
        "When you build or change a tool, clean up a lesson, or use the planner, what you typed (and the tool or lesson involved) goes to OpenRouter and the model you chose. With your own key it goes straight from your browser; with free hosted AI it goes through Practice Lab's server, which keeps the cost, whether it worked, and the new tool's title, not what you typed.",
      ),
      { h2: msg("Public") },
      msg(
        "Only what you publish to the community, and ratings and reviews you write, are public.",
      ),
      { h2: msg("Inside tools") },
      msg(
        "Tools run in a locked-down sandbox on a separate site. They can't reach the network, your account, your key or your other tools. A tool that listens gets pitch, timing and level from the app, never raw audio; MIDI notes stay on this device.",
      ),
      { h2: msg("Removing it") },
      msg(
        "[Settings → Your data](/settings) exports everything, deletes tools, lessons or routines in bulk, clears what this browser kept from before you signed in, and deletes your account with everything in it; tools you published to the Community stay up, without your name. The [privacy policy](/privacy) has the details.",
      ),
    ],
  },
  {
    slug: "developers",
    title: msg("Developer guide"),
    summary: msg(
      "How the app, the sandbox, the SDK, storage, Firebase and OpenRouter fit together.",
    ),
    audience: "developers",
    body: [
      { h2: "Repository" },
      {
        ul: [
          "`apps/web`: the app (Vite + React). `src/app/services.tsx` is the one place that picks local or Firebase storage.",
          "`apps/sandbox`: the page that runs tool code, served from a separate site with strict security headers.",
          "`apps/server`: the local API for generation with a server key (loopback only, for development).",
          "`apps/worker`: the Cloudflare Worker for free hosted AI (budgets and allowances in D1) and feedback issues.",
          "`packages/protocol`: shared types and zod schemas. `packages/sdk`: the Practice SDK tools are written against. `packages/generator`: prompts, validation and repair.",
          "`templates/`: the built-in tools, which double as SDK integration tests and examples for the generator.",
        ],
      },
      { h2: "Run it" },
      "Node 22.12 or newer, then `npm install` and `npm run dev`. That starts the app on `localhost:5173`, the sandbox on `127.0.0.1:5174` and the API on `127.0.0.1:8787`. The app and sandbox must stay on different hosts so the browser isolates them.",
      "`npm run check` runs the type check, unit tests (Vitest) and browser tests (Playwright).",
      { h2: "Tools and the sandbox" },
      "A tool is one HTML file with a JSON manifest (title, category, permissions, settings). It runs in an opaque-origin iframe with a content security policy that blocks networking, and talks to the app only through a validated message protocol. The SDK gives it a shared clock, instrument sounds, theory, notation, scoring, microphone and MIDI events, settings, results and per-tool storage. See `packages/sdk/REFERENCE.md` and `docs/security/sandbox-security.md`.",
      { h2: "Storage" },
      "Guests use IndexedDB. Signed in, the same repositories are backed by Firestore under `users/{uid}`, with offline persistence; `firestore.rules` scopes every private record to its owner. Without Firebase settings the app runs fully local, which is how the automated tests run.",
      { h2: "AI" },
      "Generation goes through OpenRouter, so any model it lists works. Bring-your-own-key requests go straight from the browser. Free hosted AI goes through the Worker, which verifies the Firebase sign-in, picks the model, reserves budget, streams events and charges what OpenRouter reports. `npm run bench` compares models on fixed prompts.",
      "Deployment and setup on a new machine are in `docs/setup.md`; public pages and indexing in `docs/features/search-and-indexing.md`.",
    ],
  },
];
