import type { ReactNode } from "react";
import { Link } from "react-router";
import { GUIDE_SLUGS } from "./slugs";

/**
 * The guides (phase 18): short walkthroughs for musicians, an explanation of where data goes, and
 * a developer guide. Each is one page at /guides/:slug.
 */

export interface Guide {
  slug: string;
  title: string;
  summary: string;
  audience: "musicians" | "developers";
  body: ReactNode;
}

export const GUIDES: Guide[] = [
  {
    slug: "build-a-tool",
    title: "Build a practice tool",
    summary: "Describe what you want to work on and get a working tool in about a minute.",
    audience: "musicians",
    body: (
      <>
        <ol>
          <li>
            On the <Link to="/">Library</Link>, answer <em>What do you want to practice?</em> in a sentence: "a metronome that drops
            out every fourth bar", "flashcards for notes on the bass clef up to two ledger lines", "trade fours with me over a
            blues in F".
          </li>
          <li>
            Press <strong>Build tool</strong>. Sign in to use the free hosted AI allowance when available. You can buy credits in{" "}
            <Link to="/settings#billing">Plan &amp; billing</Link> or add your own OpenRouter key in <Link to="/settings#ai">AI settings</Link>.
            Under <em>Advanced</em> you can pick the model and how hard it thinks.
          </li>
          <li>
            The tool opens in the Workshop. Try it. If it isn't right, describe the change ("make the clicks louder, add a
            tempo slider") and press <strong>Change this tool</strong>. Every result is kept as a version you can switch back to.
          </li>
          <li>If a tool shows an error, it goes back to the AI for up to two automatic fixes, or press <strong>Fix with AI</strong> in its console.</li>
        </ol>
        <p>
          Not sure what to ask for? Start from one of the ready-made templates (metronomes, ear training, rhythm, sight-reading,
          theory, play-along) and press <strong>Customize with AI</strong>.
        </p>
      </>
    ),
  },
  {
    slug: "practice-routines",
    title: "Practice with routines and the calendar",
    summary: "Put drills in order with timers and goals, plan them on days, and see what you did.",
    audience: "musicians",
    body: (
      <>
        <p>
          A <strong>routine</strong> is a list of drills. Each drill is a tool opened for a set number of minutes, with a goal and,
          when the tool has them, preset settings (tempo, level, which intervals).
        </p>
        <ol>
          <li>On the <Link to="/calendar">Calendar</Link>, start the 10-minute warm-up, make a routine from scratch, or turn a lesson's plan into one.</li>
          <li><strong>Start</strong> walks through the drills with a timer. A chime says time's up; you decide when to move on.</li>
          <li>The <strong>recap</strong> shows time spent and what each tool reported, and asks where to pick up next time. The calendar shows that note next time.</li>
          <li>Drag routines onto days to plan a week, or ask the practice planner ("I have a recital in three weeks"). Nothing changes until you accept its suggestions.</li>
        </ol>
        <p>Quizzes remember what you missed and bring those items back in later sessions about half the time. Each drill can turn this off.</p>
      </>
    ),
  },
  {
    slug: "practice-with-a-gap-click",
    title: "How to practice with a metronome that drops out",
    summary: "Use silent bars to check whether you keep a steady beat, then make the gaps longer as your timing improves.",
    audience: "musicians",
    body: (
      <>
        <h2>How do I set up a gap click?</h2>
        <p>
          Open the <Link to="/practice/metronome-with-silent-bars">Metronome with Silent Bars</Link>. Set <strong>Clicks on</strong> to
          four bars, <strong>Silent</strong> to one bar, and <strong>Speed up by</strong> to 0 BPM. Pick a comfortable tempo and repeat
          a short phrase or tap quarter notes through the silence.
        </p>
        <h2>How can I tell if I rushed or slowed down?</h2>
        <p>
          Listen for the first click after the gap. If you expected the downbeat before it sounded, you rushed. If it sounded
          before you expected it, you slowed down. Keep counting through the gap and try again with the same settings.
        </p>
        <h2>When should I make it harder?</h2>
        <p>
          Once you land with the click three times in a row, add a silent bar or shorten the audible section. When you can hold
          the pulse through several silent bars, try setting <strong>Speed up by</strong> to 2 BPM to build up to your target tempo.
        </p>
      </>
    ),
  },
  {
    slug: "save-and-share",
    title: "Save, export and share your tools",
    summary: "Versions, files, the community library, and ratings.",
    audience: "musicians",
    body: (
      <>
        <ul>
          <li><strong>Saved automatically.</strong> Every tool and every version is saved in this browser, or in your account when you're signed in, so it's on every device.</li>
          <li><strong>Export</strong> a tool as one <code>.html</code> file to keep or send it. Importing a file for a tool you already have adds it as a new version.</li>
          <li>
            <strong>Publish</strong> a version to the <Link to="/community">community</Link> under a name you choose. Anyone can use it, rate
            it out of 10, or add a copy to their own library to change. Your saved progress and other versions stay private.
            You can publish a newer version or unpublish at any time.
          </li>
          <li><strong>Everything at once:</strong> Settings → Your data exports every tool, lesson, routine and setting as one file you can import later.</li>
        </ul>
      </>
    ),
  },
  {
    slug: "lessons-to-routines",
    title: "Turn a lesson into a routine",
    summary: "Paste a transcript or notes; get organized notes, a practice plan, tools and a routine.",
    audience: "musicians",
    body: (
      <>
        <ol>
          <li>Open <Link to="/lessons/new">Lessons → Add a lesson</Link>. Paste a transcript (from Zoom, a voice recorder or a transcription app), open a <code>.txt</code>, <code>.vtt</code> or <code>.srt</code> file, or type your own notes.</li>
          <li><strong>Clean up with AI</strong> fixes speech-to-text mistakes ("be flat" → B♭), drops small talk, and writes notes plus a practice plan of a few items with minutes and how to practice them.</li>
          <li>Each plan item links to a template that fits, or offers <strong>Build a tool</strong> with the lesson's context already filled in.</li>
          <li>Press <strong>Make a practice routine</strong> to turn the plan into a routine, then plan it on the calendar.</li>
        </ol>
        <p>The original transcript stays with the lesson, so you can redo the notes later. <strong>Redo with AI</strong> keeps plan items you checked off or built tools for.</p>
      </>
    ),
  },
  {
    slug: "your-data",
    title: "Where your data goes",
    summary: "What stays on your device, what syncs to your account, what goes to an AI provider, and how to remove it.",
    audience: "musicians",
    body: (
      <>
        <h2>On this device</h2>
        <p>
          Without an account, your tools, versions, saved progress, lessons, routines and settings are stored in this browser
          (IndexedDB and local storage). Your OpenRouter key is always stored here only, encrypted, and is never sent to Practice Lab.
          Microphone timing (measured from the bar above tools that listen) is kept per device.
        </p>
        <h2>In your account</h2>
        <p>
          Signing in with Google moves that data into your account (Google Firestore) so it follows you to other devices. Only
          you can read it. Your account record holds your name and when you were last active, for the admin dashboard; no email.
        </p>
        <h2>Sent to an AI provider</h2>
        <p>
          When you build or change a tool, clean up a lesson, or use the planner, what you typed (and the tool or lesson
          involved) goes to OpenRouter and the model you chose. With your own key it goes straight from your browser; with free
          hosted AI it goes through Practice Lab's server, which keeps the cost, whether it worked, and the new tool's title, not what you typed.
        </p>
        <h2>Public</h2>
        <p>Only what you publish to the community, and ratings and reviews you write, are public.</p>
        <h2>Inside tools</h2>
        <p>
          Tools run in a locked-down sandbox on a separate site. They can't reach the network, your account, your key or your
          other tools. A tool that listens gets pitch, timing and level from the app, never raw audio; MIDI notes stay on this device.
        </p>
        <h2>Removing it</h2>
        <p>
          <Link to="/settings">Settings → Your data</Link> exports everything, deletes tools, lessons or routines in bulk, clears what this
          browser kept from before you signed in, and deletes your account with everything in it, including what you published.
          The <Link to="/privacy">privacy policy</Link> has the details.
        </p>
      </>
    ),
  },
  {
    slug: "developers",
    title: "Developer guide",
    summary: "How the app, the sandbox, the SDK, storage, Firebase and OpenRouter fit together.",
    audience: "developers",
    body: (
      <>
        <h2>Repository</h2>
        <ul>
          <li><code>apps/web</code>: the app (Vite + React). <code>src/app/services.tsx</code> is the one place that picks local or Firebase storage.</li>
          <li><code>apps/sandbox</code>: the page that runs tool code, served from a separate site with strict security headers.</li>
          <li><code>apps/server</code>: the local API for generation with a server key (loopback only, for development).</li>
          <li><code>apps/worker</code>: the Cloudflare Worker for free hosted AI (budgets and allowances in D1) and feedback issues.</li>
          <li><code>packages/protocol</code>: shared types and zod schemas. <code>packages/sdk</code>: the Practice SDK tools are written against. <code>packages/generator</code>: prompts, validation and repair.</li>
          <li><code>templates/</code>: the built-in tools, which double as SDK integration tests and examples for the generator.</li>
        </ul>
        <h2>Run it</h2>
        <p>Node 22.12 or newer, then <code>npm install</code> and <code>npm run dev</code>. That starts the app on <code>localhost:5173</code>, the sandbox on <code>127.0.0.1:5174</code> and the API on <code>127.0.0.1:8787</code>. The app and sandbox must stay on different hosts so the browser isolates them.</p>
        <p><code>npm run check</code> runs the type check, unit tests (Vitest) and browser tests (Playwright).</p>
        <h2>Tools and the sandbox</h2>
        <p>
          A tool is one HTML file with a JSON manifest (title, category, permissions, settings). It runs in an opaque-origin
          iframe with a content security policy that blocks networking, and talks to the app only through a validated message
          protocol. The SDK gives it a shared clock, instrument sounds, theory, notation, scoring, microphone and MIDI events,
          settings, results and per-tool storage. See <code>packages/sdk/REFERENCE.md</code> and <code>docs/security/sandbox-security.md</code>.
        </p>
        <h2>Storage</h2>
        <p>
          Guests use IndexedDB. Signed in, the same repositories are backed by Firestore under <code>users/{"{uid}"}</code>, with
          offline persistence; <code>firestore.rules</code> scopes every private record to its owner. Without Firebase settings
          the app runs fully local, which is how the automated tests run.
        </p>
        <h2>AI</h2>
        <p>
          Generation goes through OpenRouter, so any model it lists works. Bring-your-own-key requests go straight from the browser.
          Free hosted AI goes through the Worker, which verifies the Firebase sign-in, picks the model, reserves budget, streams
          events and charges what OpenRouter reports. <code>npm run bench</code> compares models on fixed prompts.
        </p>
        <p>Deployment and setup on a new machine are in <code>docs/handoff.md</code>; public pages and indexing in <code>docs/features/search-and-indexing.md</code>.</p>
      </>
    ),
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);

// Every guide has a pre-rendered page; keep the list in slugs.ts in step with GUIDES.
export const missingFromSlugs = () => GUIDES.map((g) => g.slug).filter((slug) => !(GUIDE_SLUGS as readonly string[]).includes(slug));
