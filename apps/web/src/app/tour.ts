/**
 * The in-app guidance: a short tip for each page (what it's for, how to use it, and which other
 * features it works with) and the workflows on the "How it fits together" part of the Guides page (/guides).
 * Everything that depends on AI is marked, so "No AI" mode shows a version without it.
 * Keep the wording here in step with the pages when a feature changes.
 */

export interface TipLink {
  to: string;
  label: string;
  /** Why you'd go there from this page, in a few words. */
  why: string;
  /** Only shown when AI is on. */
  ai?: boolean;
  /** Only shown to signed-in musicians. */
  account?: boolean;
}

export interface PageTip {
  /** Stable id, used to remember that a musician hid this tip. */
  id: string;
  title: string;
  /** What the page is for, in a sentence or two. */
  body: string;
  /** Replaces `body` when AI is off, where the body talks about AI. */
  bodyNoAi?: string;
  /** A few concrete steps. Steps marked ai are left out when AI is off. */
  steps: { text: string; ai?: boolean }[];
  /** Features that work together with this one. */
  pairs: TipLink[];
  /** Start as a one-line bar even on a first visit (full-screen pages: tools, the workshop, calls). */
  collapsed?: boolean;
}

export interface TourContext {
  aiOff: boolean;
  signedIn: boolean;
  /** Addresses of unfinished features that are hidden (app/features.ts): never linked to. */
  hidden?: readonly string[];
}

const linksHidden = (to: string, hidden: readonly string[] = []) => hidden.some((prefix) => to === prefix || to.startsWith(`${prefix}/`));

/** Route patterns (":param" matches one path segment) to tips, most specific first. */
const TIPS: [pattern: string, tip: PageTip][] = [
  ["/", {
    id: "library",
    title: "Your library: every practice tool in one place",
    body: "Tools are small interactive exercises (metronomes, ear training, chord and scale drills). Start from a template, or describe a new one and AI builds it for you.",
    bodyNoAi: "Tools are small interactive exercises (metronomes, ear training, chord and scale drills). Start from a template, or install one someone shared in the Community.",
    steps: [
      { text: "Open a template to try it, or press Customize on it to make your own copy." },
      { text: "Type what you want to practice in the box at the top to build your own tool.", ai: true },
      { text: "Pick up where you left off from the cards at the top, once you've practiced." },
    ],
    pairs: [
      { to: "/calendar", label: "Calendar", why: "put tools into a routine and plan your week" },
      { to: "/repertoire", label: "Repertoire", why: "attach tools to the pieces you're learning" },
      { to: "/lessons", label: "Lessons", why: "turn a lesson into a plan with tools for each item" },
      { to: "/community", label: "Community", why: "tools other musicians made" },
    ],
  }],
  ["/new", {
    id: "workshop",
    collapsed: true,
    title: "The workshop: describe a tool and AI builds it",
    body: "Say what you want to practice, in your own words. The tool appears on the right as it's built; ask for changes in the chat until it's right, then save it to your library.",
    steps: [
      { text: "Be specific: the instrument, the skill, the tempo range, how you want to be tested." },
      { text: "Ask for changes in plain language (\"make it slower\", \"add a bass clef option\")." },
      { text: "Set your instrument and extra instructions once in Settings, and every build uses them." },
    ],
    pairs: [
      { to: "/history", label: "Build history", why: "every build, to go back to an earlier version" },
      { to: "/settings#ai", label: "AI settings", why: "your instrument, model and your own key" },
      { to: "/calendar", label: "Calendar", why: "use the new tool as a drill in a routine" },
      { to: "/community", label: "Community", why: "publish it for others, or find one that already exists" },
    ],
  }],
  ["/t/:id/edit", {
    id: "workshop-edit",
    collapsed: true,
    title: "Changing a tool",
    body: "Ask for changes in the chat. Each change is saved as a new version you can go back from in Build history.",
    steps: [{ text: "Describe one change at a time; it's quicker and easier to undo." }],
    pairs: [
      { to: "/history", label: "Build history", why: "earlier versions of this tool" },
      { to: "/calendar", label: "Calendar", why: "add it to a routine" },
    ],
  }],
  ["/templates/:file/edit", {
    id: "workshop-edit",
    collapsed: true,
    title: "Changing a tool",
    body: "Ask for changes in the chat. Each change is saved as a new version you can go back from in Build history.",
    steps: [{ text: "Describe one change at a time; it's quicker and easier to undo." }],
    pairs: [
      { to: "/history", label: "Build history", why: "earlier versions of this tool" },
      { to: "/calendar", label: "Calendar", why: "add it to a routine" },
    ],
  }],
  ["/history", {
    id: "history",
    title: "Build history: every tool AI built for you",
    body: "Each build and change is kept here, with what you asked for. Open one to use it, or start a new change from it.",
    steps: [{ text: "Pick an earlier build to go back to a version you liked better." }],
    pairs: [
      { to: "/new", label: "New tool", why: "build another" },
      { to: "/", label: "Library", why: "the tools you saved" },
    ],
  }],
  ["/t/:id", {
    id: "tool",
    collapsed: true,
    title: "Using a tool",
    body: "Tools play sound, so check your volume. Set your preferred tempo, sound and clef once in Settings and tools that offer them start there.",
    steps: [
      { text: "Use it as a drill: add it to a routine on the Calendar page with a number of minutes." },
      { text: "Learning a piece? Attach the tool to a section of it in Repertoire." },
      { text: "Press Change with AI (or Customize, on a template) to make it your own.", ai: true },
    ],
    pairs: [
      { to: "/calendar", label: "Calendar", why: "practice it in a routine on a schedule" },
      { to: "/repertoire", label: "Repertoire", why: "link it to a piece" },
      { to: "/community", label: "Community", why: "publish it so others can use it", account: true },
      { to: "/settings", label: "Settings", why: "default tempo, sound and clef for every tool" },
    ],
  }],
  ["/templates/:file", {
    id: "tool",
    collapsed: true,
    title: "Using a tool",
    body: "Tools play sound, so check your volume. Set your preferred tempo, sound and clef once in Settings and tools that offer them start there.",
    steps: [
      { text: "Use it as a drill: add it to a routine on the Calendar page with a number of minutes." },
      { text: "Learning a piece? Attach the tool to a section of it in Repertoire." },
      { text: "Press Change with AI (or Customize, on a template) to make it your own.", ai: true },
    ],
    pairs: [
      { to: "/calendar", label: "Calendar", why: "practice it in a routine on a schedule" },
      { to: "/repertoire", label: "Repertoire", why: "link it to a piece" },
      { to: "/settings", label: "Settings", why: "default tempo, sound and clef for every tool" },
    ],
  }],
  ["/practice/:slug", {
    id: "practice-page",
    title: "Try it right here",
    body: "This tool runs in your browser with no account. Save it to your library to keep your settings and add it to a routine.",
    steps: [{ text: "Other tools like this one are linked at the bottom of the page." }],
    pairs: [
      { to: "/", label: "Library", why: "every tool" },
      { to: "/guides", label: "Guides", why: "how to practice this skill" },
    ],
  }],
  ["/calendar", {
    id: "calendar",
    title: "Calendar: routines and your practice week",
    body: "A routine is a list of drills (tools, each with a number of minutes). Make routines here, drag them onto days, and press Play to practice one start to finish with a timer. Or ask the planner to plan your week.",
    bodyNoAi: "A routine is a list of drills (tools, each with a number of minutes). Make routines here, drag them onto days, and press Play to practice one start to finish with a timer.",
    steps: [
      { text: "Make a routine, then add drills from your library and templates." },
      { text: "Drag the routine onto a day of the week to plan it." },
      { text: "Tell the planner your goals and time, and it fills in the week.", ai: true },
    ],
    pairs: [
      { to: "/", label: "Library", why: "the tools your drills come from" },
      { to: "/lessons", label: "Lessons", why: "make a routine from a lesson's practice plan" },
      { to: "/repertoire", label: "Repertoire", why: "keep your pieces' drills in the same plan" },
    ],
  }],
  ["/routines/:routineId/play", {
    id: "play-routine",
    collapsed: true,
    title: "Playing a routine",
    body: "Each drill runs for its minutes and then moves on. Your session is logged, so the Calendar shows what you practiced.",
    steps: [
      { text: "Pause, or skip a drill you can't do today; the log notes what you skipped." },
      { text: "Choose whether timers count down or up in Settings." },
    ],
    pairs: [
      { to: "/calendar", label: "Calendar", why: "your week and past sessions" },
      { to: "/settings", label: "Settings", why: "timer and tool defaults" },
    ],
  }],
  ["/routines/:routineId", {
    id: "routine",
    title: "Editing a routine",
    body: "Add drills from your library and templates, give each a number of minutes, and put them in order. Share a link to it with a student or friend.",
    steps: [
      { text: "Keep a routine to one focus and 20–40 minutes; make several and spread them over the week." },
      { text: "Press Play to practice it start to finish." },
    ],
    pairs: [
      { to: "/calendar", label: "Calendar", why: "drag this routine onto a day" },
      { to: "/", label: "Library", why: "find or make more tools for drills" },
    ],
  }],
  ["/shared/:shareId", {
    id: "shared-routine",
    title: "A routine someone shared with you",
    body: "Copy it to your own routines to practice it, change it and plan it on your calendar.",
    steps: [{ text: "The copy is yours; changing it doesn't change the original." }],
    pairs: [
      { to: "/calendar", label: "Calendar", why: "plan it on your week" },
      { to: "/lessons", label: "Lessons", why: "keep your teacher's notes with it" },
    ],
  }],
  ["/lessons/new", {
    id: "new-lesson",
    title: "Adding a lesson",
    body: "Paste the transcript of a lesson, or your own notes. AI tidies them into notes and a practice plan, with a tool for each item.",
    bodyNoAi: "Write or paste your notes from a lesson and keep them with your practice. A live lesson here saves its transcript automatically.",
    steps: [
      { text: "A rough transcript is fine; the cleanup keeps the original too.", ai: true },
      { text: "Had the lesson here as a live lesson? It's already saved in Lessons." },
    ],
    pairs: [
      { to: "/live", label: "Live lessons", why: "video lessons that save their own transcript", account: true },
      { to: "/calendar", label: "Calendar", why: "practice the plan as a routine" },
    ],
  }],
  ["/lessons/:lessonId", {
    id: "lesson",
    title: "One lesson: notes, plan and tools",
    body: "The practice plan lists what to work on, each with a tool. Tick items as you practice them, and make a routine from the plan to put it on your calendar.",
    bodyNoAi: "Keep your notes here and tick items in the plan as you practice them. Make a routine from the plan to put it on your calendar.",
    steps: [
      { text: "Press \"Make a routine\" to turn the plan into drills you can play and schedule." },
      { text: "Build a tool for any item that doesn't have one yet.", ai: true },
    ],
    pairs: [
      { to: "/calendar", label: "Calendar", why: "plan the routine on your week" },
      { to: "/repertoire", label: "Repertoire", why: "track the pieces your teacher gave you" },
    ],
  }],
  ["/lessons", {
    id: "lessons",
    title: "Lessons: keep what your teacher said, and practice it",
    body: "Each lesson keeps its notes and a practice plan. Add one by pasting a transcript or notes, or have the lesson here as a live lesson and it's saved for you.",
    steps: [
      { text: "Add a lesson, then make a routine from its plan." },
      { text: "Live lessons save their transcript straight into a lesson here.", },
    ],
    pairs: [
      { to: "/live", label: "Live lessons", why: "video lessons with a transcript and recording", account: true },
      { to: "/calendar", label: "Calendar", why: "practice each lesson's plan" },
      { to: "/repertoire", label: "Repertoire", why: "the pieces you're working on" },
    ],
  }],
  ["/live/:roomId", {
    id: "live-room",
    collapsed: true,
    title: "In a live lesson",
    body: "The lesson is between two signed-in people. Turn on the transcript to save what was said as a lesson; record to save the video to a folder on this device as you go.",
    steps: [
      { text: "Use headphones to stop echo, and the shared metronome to play in time together." },
      { text: "When it ends, the transcript becomes a lesson you can make a routine from." },
    ],
    pairs: [
      { to: "/lessons", label: "Lessons", why: "where the transcript is saved" },
      { to: "/calendar", label: "Calendar", why: "practice what you covered" },
    ],
  }],
  ["/live", {
    id: "live",
    title: "Live lessons: video lessons that remember themselves",
    body: "Start a lesson and send the link to your teacher or student. Both of you need to be signed in. The transcript is saved as a lesson, and the video can be recorded to this device.",
    steps: [
      { text: "Start a lesson, copy its link and send it. Or paste a link you were sent to join." },
      { text: "Afterwards, open the lesson in Lessons and make a routine from it." },
    ],
    pairs: [
      { to: "/lessons", label: "Lessons", why: "every lesson's notes and plan" },
      { to: "/calendar", label: "Calendar", why: "share a routine with a student afterwards" },
    ],
  }],
  ["/repertoire/:pieceId", {
    id: "piece",
    title: "One piece: sections, tempos and drills",
    body: "Split the piece into sections, give each a target tempo and a tool to drill it with, and log the tempo you can play it at. The log shows your progress and estimates when you'll reach the target.",
    steps: [
      { text: "Log a tempo after each practice; a few entries make the estimate useful." },
      { text: "Practice hard passages with a recording in Your audio: loop and slow them down." },
    ],
    pairs: [
      { to: "/audio", label: "Your audio", why: "loop and slow a recording of the piece" },
      { to: "/calendar", label: "Calendar", why: "put the section drills in a routine" },
    ],
  }],
  ["/repertoire", {
    id: "repertoire",
    title: "Repertoire: the pieces you're learning",
    body: "Add a piece, break it into sections and track the tempo of each until you reach your target.",
    steps: [{ text: "Add a piece, then its sections, each with a target tempo and a tool." }],
    pairs: [
      { to: "/audio", label: "Your audio", why: "practice along with a recording" },
      { to: "/calendar", label: "Calendar", why: "schedule time on each piece" },
      { to: "/lessons", label: "Lessons", why: "what your teacher said about it" },
    ],
  }],
  ["/audio", {
    id: "audio",
    title: "Your audio: practice with a recording",
    body: "Open a recording from this device to loop a passage, slow it down without changing the pitch, and record takes over it to compare. Nothing is uploaded.",
    steps: [
      { text: "Alt-click the waveform to start a loop and Shift-click to end it (or use the buttons), then lower the speed." },
      { text: "Record a take over the loop and play it back against the original." },
    ],
    pairs: [
      { to: "/repertoire", label: "Repertoire", why: "log the tempo you reached" },
      { to: "/settings", label: "Settings", why: "latency so takes line up" },
    ],
  }],
  ["/community/:publishedId", {
    id: "community-tool",
    title: "A tool from the community",
    body: "Try it here, then add it to your library to keep it and use it in your routines.",
    steps: [{ text: "Rate it to help others find the good ones." }],
    pairs: [
      { to: "/", label: "Library", why: "your copy" },
      { to: "/calendar", label: "Calendar", why: "use it as a drill" },
    ],
  }],
  ["/community", {
    id: "community",
    title: "Community: tools other musicians made",
    body: "Browse and search published tools, try them, and add the ones you like to your library. Publish your own from any tool's page.",
    steps: [{ text: "Filter by instrument and level to find tools at your stage." }],
    pairs: [
      { to: "/", label: "Library", why: "the tools you added" },
      { to: "/discover", label: "Discover", why: "the musicians and teachers behind them" },
      { to: "/new", label: "New tool", why: "build what you can't find", ai: true },
    ],
  }],
  ["/discover", {
    id: "discover",
    title: "Discover musicians",
    body: "Public profiles and posts from musicians and teachers, with the tools they've published.",
    steps: [{ text: "Make your own profile to share your tools and posts." }],
    pairs: [
      { to: "/profile", label: "Your profile", why: "say who you are and what you teach", account: true },
      { to: "/community", label: "Community", why: "every published tool" },
    ],
  }],
  ["/profile", {
    id: "edit-profile",
    title: "Your public profile",
    body: "Anyone can see your profile, your posts and the tools you publish. Nothing else in your account is shown.",
    steps: [{ text: "Teachers: add your instruments and levels so students can find you." }],
    pairs: [
      { to: "/posts/new", label: "New post", why: "write about practice or a tool" },
      { to: "/community", label: "Community", why: "publish tools to show here" },
    ],
  }],
  ["/settings", {
    id: "settings",
    title: "Settings shape every page",
    body: "Your default tempo, sound and clef apply to every tool, and your instrument to everything AI makes. Turn on No AI to use the site without any AI features, or turn page tips like this one off.",
    bodyNoAi: "Your default tempo, sound and clef apply to every tool, and the routine timer to every routine. You can turn page tips like this one off under Appearance.",
    steps: [{ text: "Set your default tempo, sound and clef under Practice; tools that offer them start there." }],
    pairs: [
      { to: "/guides", label: "Guides", why: "how the whole site fits together" },
    ],
  }],
];

/** The tip for a path, or null. Patterns match whole segments; ":x" matches any one segment. */
export function tipFor(pathname: string, context: TourContext): PageTip | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  const parts = path.split("/");
  for (const [pattern, tip] of TIPS) {
    const want = pattern.split("/");
    if (want.length !== parts.length) continue;
    if (want.every((segment, i) => segment.startsWith(":") ? Boolean(parts[i]) : segment === parts[i])) return adapt(tip, context);
  }
  return null;
}

function adapt(tip: PageTip, { aiOff, signedIn, hidden }: TourContext): PageTip | null {
  // The workshop is AI only; with AI off those pages show their own "AI is off" message.
  if (aiOff && ["workshop", "workshop-edit", "history"].includes(tip.id)) return null;
  return {
    ...tip,
    body: aiOff && tip.bodyNoAi ? tip.bodyNoAi : tip.body,
    steps: tip.steps.filter((s) => !(aiOff && s.ai)),
    pairs: tip.pairs.filter((p) => !(aiOff && p.ai) && !(p.account && !signedIn) && !linksHidden(p.to, hidden)),
  };
}

// ---------- workflows: how the features fit together ----------

export interface WorkflowStep {
  to: string;
  label: string;
  text: string;
  ai?: boolean;
  account?: boolean;
}

export interface Workflow {
  id: string;
  title: string;
  /** Who it's for, or when you'd use it. */
  forWhom: string;
  steps: WorkflowStep[];
  ai?: boolean;
  account?: boolean;
  /** Set by workflowsFor: this workflow needs an account and the musician isn't signed in. */
  needsAccount?: boolean;
}

const WORKFLOWS: Workflow[] = [
  {
    id: "daily",
    title: "A daily practice habit",
    forWhom: "Anyone who wants to practice regularly without deciding what to do each day.",
    steps: [
      { to: "/", label: "Library", text: "Pick a few tools for what you're working on: templates, your own, or from the Community." },
      { to: "/calendar", label: "Calendar", text: "Make a routine from them, with minutes for each drill, and drag it onto your practice days." },
      { to: "/calendar", label: "Planner", text: "Or tell the planner your goals and how much time you have, and it plans the week.", ai: true },
      { to: "/calendar", label: "Play", text: "Each day, press Play on today's routine. Your sessions are logged on the calendar." },
    ],
  },
  {
    id: "lessons",
    title: "Get the most out of lessons",
    forWhom: "Students with a teacher, in person or online.",
    steps: [
      { to: "/live", label: "Live lessons", text: "Have the lesson here by video; the transcript is saved as a lesson and you can record it to your device.", account: true },
      { to: "/lessons/new", label: "Add a lesson", text: "Or paste a transcript or your notes from a lesson somewhere else." },
      { to: "/lessons", label: "Lessons", text: "AI turns it into tidy notes and a practice plan, with a tool for each item.", ai: true },
      { to: "/calendar", label: "Calendar", text: "Make a routine from the plan and schedule it until the next lesson." },
    ],
  },
  {
    id: "piece",
    title: "Learn a piece",
    forWhom: "Working up a song or piece to a target tempo.",
    steps: [
      { to: "/repertoire", label: "Repertoire", text: "Add the piece and split it into sections, each with a target tempo." },
      { to: "/", label: "Library", text: "Attach a tool to each section to drill it: a metronome, a rhythm or chord trainer." },
      { to: "/audio", label: "Your audio", text: "Loop hard passages from a recording, slow them down, and record takes to compare." },
      { to: "/repertoire", label: "Log tempos", text: "Log the tempo you can play each section at; the estimate shows when you'll get there." },
      { to: "/calendar", label: "Calendar", text: "Put the section drills in a routine so the piece gets regular time." },
    ],
  },
  {
    id: "make",
    title: "Make the tool you need",
    forWhom: "When no template or community tool does quite what you want.",
    ai: true,
    steps: [
      { to: "/community", label: "Community", text: "Check whether someone already published one; you can change a copy." },
      { to: "/new", label: "New tool", text: "Describe it, and change it in the chat until it's right." },
      { to: "/history", label: "Build history", text: "Go back to any earlier version." },
      { to: "/community", label: "Publish", text: "Share it so others can use it.", account: true },
    ],
  },
  {
    id: "teach",
    title: "Teach with Practice Lab",
    forWhom: "Teachers who want to give students practice between lessons.",
    account: true,
    steps: [
      { to: "/live", label: "Live lessons", text: "Teach by video; you both get the transcript, and the shared metronome keeps you in time." },
      { to: "/calendar", label: "Share a routine", text: "Make a routine for a student and send them its share link; they copy it into their own calendar." },
      { to: "/community", label: "Publish tools", text: "Publish the tools you use so students can add them." },
      { to: "/profile", label: "Your profile", text: "A public page with your tools and posts, so students can find you." },
    ],
  },
];

/** The workflows for the Guides page, with AI and account steps left out where they don't apply. */
export function workflowsFor({ aiOff, signedIn, hidden }: TourContext): Workflow[] {
  return WORKFLOWS
    .filter((w) => !(aiOff && w.ai))
    .map((w) => ({ ...w, steps: w.steps.filter((s) => !(aiOff && s.ai) && !linksHidden(s.to, hidden)) }))
    .map((w) => ({ ...w, needsAccount: w.account && !signedIn }));
}

/** Every page with a tip, for a test that each is reachable. */
export const TIP_PATTERNS: string[] = TIPS.map(([pattern]) => pattern);
