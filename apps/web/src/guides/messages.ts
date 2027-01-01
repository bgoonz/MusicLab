import type { Block } from "../app/text/rich-text";
import { msg } from "../i18n";

/**
 * The words of /guides and every guide page (phase 18): short walkthroughs for musicians, an
 * explanation of where data goes, and a developer guide. Markup inside strings is described in
 * app/text/rich-text.ts. Every text is marked with msg() and shown through localize() or t(); the developer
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
  lede: msg("Tools, then routines, then practice."),
  musicians: {
    title: msg("How do I use the practice tools?"),
  },
  tools: {
    title: msg("Every tool, explained"),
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
            `On the [Library](/), describe it in a sentence under *Build your own music tool*: "a metronome that drops out every fourth bar", "flashcards for notes on the bass clef up to two ledger lines", "trade fours with me over a blues in F".`,
          ),
          msg(
            "Press **Build tool**. Sign in to use your account's free AI tool builds when they're available. Without signing in, you can always add your own OpenRouter key. You can buy credits in [Plan & billing](/settings#billing) or add your own OpenRouter key in [AI settings](/settings#ai). Under *Options* you can pick the model and how hard it thinks, when you pay with your own key or credits.",
          ),
          msg(
            `The tool opens in the Workshop. Try it. If it isn't right, describe the change ("make the clicks louder, add a tempo slider") and press **Change this tool**. Then press **Keep change**, or **Undo** to go back.`,
          ),
          msg(
            "If a tool shows an error, it goes back to the AI for up to two automatic fixes, or press **Fix with AI** in its console. With credits, each fix is charged like any other change; fixing a free build is free.",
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
        "Open the [metronome](/practice/online-metronome) and set **Go silent** to 2 bars in 4. If the gap feels too long, choose 1 bar in 4. Pick a comfortable tempo and repeat a short phrase or clap quarter notes through the silence.",
      ),
      { h2: msg("How can I tell if I rushed or slowed down?") },
      msg(
        "Listen for the first click after the gap. If you expected the downbeat before it sounded, you rushed. If it sounded before you expected it, you slowed down. Keep counting through the gap and try again with the same settings.",
      ),
      { h2: msg("Can I do this in two minutes?") },
      msg(
        "Set **80 BPM** and **Go silent** to 2 bars in 4, then press Play. Clap or play quarter notes for the two bars of clicks and keep going through the two silent bars. Check where you land when the click returns. Repeat three times, then try the same drill with a short phrase from a song you're learning.",
      ),
      msg(
        "To see how early or late you are in milliseconds, use [Groove Pads](/practice/online-drum-machine): let the band drop out, and keep pressing **Tap the beat** until it comes back.",
      ),
      { h2: msg("Can the metronome drop beats at random?") },
      msg(
        "Yes. Under **Go silent**, choose 1 beat in 10, 1 beat in 4 or half the beats. The first beat of every bar always stays; any of the others can go missing, so you can't lean on the next click. Start with 1 beat in 10 at a tempo that feels easy, or [open it with 1 beat in 4 missing](/practice/online-metronome?settings=eyJzaWxlbnRCZWF0cyI6IjAuMjUifQ).",
      ),
      { h2: msg("When should I make it harder?") },
      msg(
        "Once you land with the click three times in a row, choose a longer gap, up to 4 bars in 8. When you can hold the pulse through it, turn on **Speed up** to build up to your target tempo.",
      ),
    ],
  },
  {
    slug: "send-a-student-an-exercise",
    title: msg("Send a student an exercise that is already set up"),
    summary: msg(
      "Choose the tempo and settings, copy one link, and your student opens exactly that. No account needed.",
    ),
    audience: "musicians",
    body: [
      msg(
        "Every ready-made tool with settings can open the way you set it. Your student opens the link on a phone, tablet or computer and starts. Neither of you needs an account.",
      ),
      { h2: msg("How do I make the link?") },
      {
        ol: [
          msg(
            "Open a tool, such as the [metronome](/practice/online-metronome), and press **Share**.",
          ),
          msg(
            "Turn on **Choose settings for the link** and set the exercise there: the tempo, for example, or how many bars go silent. The link carries only the settings listed there, as you choose them there, not what is set in the tool at that moment.",
          ),
          msg(
            "Press **Copy link** and send it in a message, an email or your lesson notes.",
          ),
        ],
      },
      { h2: msg("Which exercises can I send right now?") },
      msg("Open one of these, try it, then copy its address."),
      {
        ul: [
          msg(
            "[Keep the beat through two silent bars](/practice/online-metronome?settings=eyJzaWxlbnRCYXJzIjoiMi0yIn0): two bars of clicks, two bars of nothing.",
          ),
          msg(
            "[Read and tap quarters and eighths](/practice/rhythm-reading-practice?settings=eyJicG0iOjYwfQ) at 60 BPM, with each tap marked early, late or on time.",
          ),
          msg(
            "[Name notes on the bass clef](/practice/note-reading-practice?settings=eyJjbGVmIjoiYmFzcyJ9), one at a time.",
          ),
          msg(
            "[Hear seconds and thirds](/practice/interval-ear-training?settings=eyJmb2N1cyI6InNtYWxsIn0), each going up from a different starting note.",
          ),
          msg(
            "[Play Ode to Joy from the bass clef](/practice/sight-reading-practice?settings=eyJ0dW5lIjoib2RlLWJhc3MiLCJ0aW1pbmciOiJmcmVlIn0) at any pace, while the microphone checks the notes.",
          ),
        ],
      },
      { h2: msg("What does my student see?") },
      msg(
        "The tool, with a line that says it was opened with shared settings. The same link works every day, and **Use my own settings** goes back to theirs.",
      ),
      { h2: msg("Will I know if they did it?") },
      msg(
        "No, the link doesn't report back to you. Ask for something you can check at the next lesson: the fastest tempo that stayed steady, or the bar where the beat slipped.",
      ),
    ],
  },
  {
    slug: "three-against-two",
    title: msg("How to play 3 against 2 with both hands"),
    summary: msg(
      "Learn it as one rhythm, count six, then put your hands together slowly. The same way works for 4 against 3.",
    ),
    audience: "musicians",
    body: [
      msg(
        "In 3 against 2, one hand plays three even notes in the time the other plays two. It feels hard while you try to hear two rhythms at once. Learn it first as a single rhythm shared between your hands.",
      ),
      { h2: msg("How do I count 3 against 2?") },
      msg(
        "Count a slow, even **1 2 3 4 5 6**. The hand with three notes plays on 1, 3 and 5. The hand with two plays on 1 and 4. So you play both hands together, then three, two, three: long, short, short, long.",
      ),
      { h2: msg("How do I practice it with both hands?") },
      {
        ol: [
          msg(
            "Open the [polyrhythm trainer with both voices on](/practice/polyrhythm-trainer?settings=eyJicG0iOjUwLCJwbGF5IjoiYm90aCJ9) at 50 BPM and press Play. Listen to the first cycle.",
          ),
          msg(
            "Tap the high voice, which has three, with your left hand (**F** on a computer) and the low voice, which has two, with your right (**J**). Each tap tells you if it was early or late.",
          ),
          msg(
            "If it falls apart, choose one voice under **You play** and let the tool play the other. Do that for each hand, then go back to both.",
          ),
          msg(
            "When a few cycles in a row score 90 or more, raise the tempo a little.",
          ),
          msg(
            "Choose **2 against 3** to swap, so that your other hand has the three.",
          ),
        ],
      },
      { h2: msg("How do I play 4 against 3?") },
      msg(
        "The same way, counting twelve. The hand with four notes plays on 1, 4, 7 and 10, and the hand with three on 1, 5 and 9. [Open 4 against 3](/practice/polyrhythm-trainer?settings=eyJyYXRpbyI6IjQ6MyIsImJwbSI6NDAsInBsYXkiOiJib3RoIn0) at 40 BPM and learn it one hand at a time.",
      ),
      { h2: msg("Where will I use it?") },
      msg(
        "In piano music such as Debussy's Arabesque No. 1, where triplets in the right hand run over eighth notes in the left, and anywhere you want a triplet feel over a straight beat.",
      ),
    ],
  },
  {
    slug: "solo-over-your-own-chords",
    title: msg("How to solo over your own chord changes"),
    summary: msg(
      "Type the chords you're working on, let a band play them at your tempo, and practice landing on the right notes.",
    ),
    audience: "musicians",
    body: [
      msg(
        "A backing track helps most when it has your chords in it. Enter the changes you're working on, and bass, drums and chords play them slowly.",
      ),
      {
        ol: [
          msg(
            "Open [Chord Play-Along](/practice/chord-progression-play-along) and press **Clear**. For Dm7 G7 Cmaj7, press **D**, **Minor**, **Dm7** and **Next chord**, then **G**, **G7** and **Next chord**, then **C** and **Cmaj7**. Or press **Type** and write them: `Dm7 G7 Cmaj7`.",
          ),
          msg(
            "Choose a groove under **Band**, and a tempo slow enough to say each chord's name before it arrives. Press Play.",
          ),
          msg(
            "Under **Show**, choose the scale on piano or guitar to see the notes that fit each chord.",
          ),
        ],
      },
      { h2: msg("What should I practice first?") },
      {
        ul: [
          msg(
            "**Landing notes.** Play only the third of each chord, on beat one: F on Dm7, B on G7, E on Cmaj7. Your line should tell a listener which chord it is, even without the band.",
          ),
          msg(
            "**One rhythm.** Keep one short rhythm and change only the notes as the chords move.",
          ),
          msg(
            "**The hard spot.** Press **Loop bars**, then the first and last bar of the change that trips you up.",
          ),
        ],
      },
      { h2: msg("How do I take it through all 12 keys?") },
      msg(
        "In the tool's settings, under **Each time through**, set **Change key** to go up a 4th each time. [Open a ii–V–I that does this](/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJrZXlzIjoiNSIsImJhc3MiOiJ3YWxraW5nIn0).",
      ),
    ],
  },
  {
    slug: "slow-down-and-loop-a-song",
    title: msg("How to slow down and loop part of a song"),
    summary: msg(
      "Open a recording in your browser, loop the hard bars, slow them down without changing the pitch, and work back up to full speed.",
    ),
    audience: "musicians",
    body: [
      msg(
        "Learning a part from a recording goes faster when you hear a few bars again and again, slowly. [Song Studio](/practice/song-chords-tempo-key-score) does that with an audio file you have, and finds the bars for you.",
      ),
      { h2: msg("How do I loop the hard part?") },
      {
        ol: [
          msg(
            "Press **Open a song** and choose a file. It listens for a few seconds and writes the chords bar by bar.",
          ),
          msg(
            "Press **Chords**. On that page Play plays your recording. On the lead sheet and the full score, choose **The recording** to hear it instead of the written notes.",
          ),
          msg(
            "Under **Loop**, choose 1, 2, 4 or 8 bars, or this section. Then press the bar where the loop should start.",
          ),
          msg(
            "Under **Speed**, start at 50% or 60%. The pitch stays the same, so you can play along in tune.",
          ),
        ],
      },
      { h2: msg("How slow should I start?") },
      msg(
        "Slow enough to play the loop three times in a row without a mistake. Then go up one step: 60%, 70%, 75%, 80%, 90%, 100%. If a step falls apart, go back one and make the loop shorter.",
      ),
      { h2: msg("What if the bars are in the wrong place?") },
      msg(
        "A computer can't always tell 60 beats a minute from 120, or where a bar starts. Press **Fix timing** and choose half or double tempo, or move the bar line. The fix is kept for that song.",
      ),
      { h2: msg("Can I change the key?") },
      msg(
        "Yes. **Key** moves the recording up or down by as many as 6 semitones, so you can play it where it suits your voice or instrument. The chords on the page are estimates: check them by ear.",
      ),
    ],
  },
  {
    slug: "save-and-share",
    title: msg("Save, export and share your tools"),
    summary: msg(
      "Keep a practice tool as a file, publish it to the Community, or send someone a copy that runs in any browser.",
    ),
    audience: "musicians",
    body: [
      {
        ul: [
          msg(
            "**Saved automatically.** Every tool is saved in this browser, or in your account when you're signed in, so it's on every device.",
          ),
          msg(
            "**Export** a tool as one `.html` file to keep or send it. If you import a different version of a tool you already have, you choose: keep both, or replace yours.",
          ),
          msg(
            "**Publish** a tool to the [community](/community) under a name you choose. Anyone can use it, rate it out of 10, or add a copy to their own library to change. Your saved progress stays private. After you change the tool you can publish it again, or unpublish at any time.",
          ),
          msg(
            "**Everything at once:** Settings → Your data exports every tool, lesson, routine and setting as one file you can import later. Importing brings back everything in it except the settings.",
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
        "The original transcript stays with the lesson, so you can redo the notes later. **Redo with AI** keeps plan items you checked off or built tools for, and replaces the notes and the rest of the plan.",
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
        "Sign in with Google and press Move to my account on the home page, and that data goes into your account (Google Firestore), so it follows you to other devices. Other musicians can't read it unless you share it. The person who runs Practice Lab can, to run the service. Your account record holds your name and when you were last active, for the admin dashboard; no email.",
      ),
      { h2: msg("In your Google Drive or Dropbox, if you connect it") },
      msg(
        "[My files](/files) can keep a copy, in your own Google Drive or Dropbox, of what you save. The files go directly between your device and Google or Dropbox: we don't receive or store them. In Google Drive, Practice Lab can see only the files it puts there. In Dropbox, it can see only its own folder (Apps › Practice Lab), with everything in it, also files you put there yourself.",
      ),
      msg(
        "So you don't have to connect again each time, our server keeps an encrypted key for the connection. With it we keep your account ID, scrambled codes that stand for the connection and your Google or Dropbox account, when you connected, and when and how often it was last used, but not your Google or Dropbox email address or your files' names. A note of each time you press Connect is deleted within two days.",
      ),
      msg(
        "If you haven't picked a folder on your computer, your browser keeps a copy of the files too; signing out removes the ones that are safely in your Google Drive or Dropbox. You can disconnect at any time in My files: we delete the key and ask Google or Dropbox to cancel it, and your files stay where they are. Deleting your account also deletes the key and leaves the files in your Google Drive or Dropbox. A key nobody has used for six months is deleted too.",
      ),
      { h2: msg("Sent to an AI provider") },
      msg(
        "When you build or change a tool, clean up a lesson, or use the planner, what you typed (and the tool or lesson involved) goes to OpenRouter and the model you chose. With your own key it goes straight from your browser; with free hosted AI it goes through Practice Lab's server, which keeps the cost, whether it worked, and the new tool's title, not what you typed. It also keeps the finished result for up to two days, so your browser can collect it if the connection breaks.",
      ),
      { h2: msg("Sent from Song Studio") },
      msg(
        "A song you open in [Song Studio](/practice/song-chords-tempo-key-score) is played and analysed on your device. If you ask it to separate the instruments, to write each instrument apart, or to write a piano more accurately, that recording is sent to our processing service (Modal) for that one job. Our service deletes it when the job is done. Modal, the company whose computers it runs on, can hold a copy of what was sent and what came back for up to 7 days.",
      ),
      { h2: msg("Public") },
      msg(
        "Only what you publish to the community, your public profile, posts and comments if you make them, and ratings and reviews you write, are public.",
      ),
      { h2: msg("Inside tools") },
      msg(
        "Tools run in a locked-down sandbox on a separate site. They can't reach the network, your account, your key or your other tools. A tool that listens gets pitch, timing and level from the app, never raw audio; MIDI notes stay on this device.",
      ),
      { h2: msg("Removing it") },
      msg(
        "[Settings → Your data](/settings) exports everything, deletes tools, lessons or routines in bulk, clears what this browser kept from before you signed in, and deletes your account with everything in it; tools you published to the Community, and comments on other people's posts, stay up without your name. The [privacy policy](/privacy) has the details.",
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
          "`apps/mobile`: the iPhone app, which wraps the web app with Capacitor.",
          "`packages/protocol`: shared types and zod schemas. `packages/sdk`: the Practice SDK tools are written against. `packages/generator`: prompts, validation and repair.",
          "`templates/`: the built-in tools, which double as SDK integration tests and examples for the generator.",
        ],
      },
      { h2: "Run it" },
      "Node 22.12 or newer and pnpm, then `pnpm install` and `pnpm run dev` (`npm install` does not work here). That starts the app on `localhost:5173`, the sandbox on `127.0.0.1:5174` and the API on `127.0.0.1:8787`. The app and sandbox must stay on different hosts so the browser isolates them.",
      "`npm run check` runs the type check, unit tests (Vitest) and browser tests (Playwright).",
      { h2: "Tools and the sandbox" },
      "A tool is one HTML file with a JSON manifest (title, category, permissions, settings). It runs in an opaque-origin iframe with a content security policy that blocks networking, and talks to the app only through a validated message protocol. The SDK gives it a shared clock, instrument sounds, theory, notation, scoring, microphone and MIDI events, settings, results and per-tool storage. See `packages/sdk/REFERENCE.md` and `docs/security/sandbox-security.md`.",
      { h2: "Storage" },
      "Guests use IndexedDB. Signed in, the same repositories are backed by Firestore under `users/{uid}`, with offline persistence; `firestore.rules` scopes every private record to its owner. Without Firebase settings the app runs fully local, which is how the automated tests run.",
      { h2: "AI" },
      "Generation goes through OpenRouter, so any model it lists works. Bring-your-own-key requests go straight from the browser. Free hosted AI goes through the Worker, which verifies the Firebase sign-in, picks the model, reserves budget, streams events and charges what OpenRouter reports. `npm run bench` compares models on fixed prompts.",
      "Deployment and setup on a new machine are in `docs/setup.md`; public pages and indexing in `docs/features/operations/search-and-indexing.md`.",
    ],
  },
];
