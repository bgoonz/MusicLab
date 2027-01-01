/**
 * The in-app guidance: a short tip for each page (what it's for, how to use it, and which other
 * features it works with) and the workflows on the "How it fits together" part of the Guides page (/guides).
 * Everything that depends on AI is marked, so "No AI" mode shows a version without it.
 * Keep the wording here in step with the pages when a feature changes.
 */

import { BETA_FEATURES, type BetaFeature } from "../user-settings";

export interface TipLink {
  to: string;
  label: string;
  /** Why you'd go there from this page, in a few words. */
  why: string;
  /** Only shown when AI is on. */
  ai?: boolean;
  /** Only shown to signed-in musicians. */
  account?: boolean;
  /** Why, in the phone apps, where it differs; false: not shown there. */
  app?: string | false;
}

export interface PageTip {
  /** Stable id, used to remember that a musician hid this tip. */
  id: string;
  title: string;
  /** What the page is for, in a sentence or two. */
  body: string;
  /** Replaces `body` when AI is off, where the body talks about AI. */
  bodyNoAi?: string;
  /** Replaces both in the phone apps, which have no builder, publishing or live lessons. */
  bodyApp?: string;
  /**
   * A few concrete steps. Steps marked ai are left out when AI is off. `app`: the step in the phone apps, where it
   * differs; false: left out there.
   */
  steps: { text: string; ai?: boolean; app?: string | false }[];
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
  /** The beta features that are on (Settings → Beta features); all of them when not given. */
  beta?: readonly BetaFeature[];
  /** In the phone apps: what only the website has isn't named. */
  app?: boolean;
}

const linksHidden = (to: string, hidden: readonly string[] = []) =>
  hidden.some((prefix) => to === prefix || to.startsWith(`${prefix}/`));

/** Route patterns (":param" matches one path segment) to tips, most specific first. */
const TIPS: [pattern: string, tip: PageTip][] = [
  [
    "/",
    {
      id: "library",
      title: "Your library: every practice tool in one place",
      body: "Tools are small interactive exercises (metronomes, ear training, chord and scale drills). Start from a template, or describe a new one and AI builds it for you.",
      bodyNoAi:
        "Tools are small interactive exercises (metronomes, ear training, chord and scale drills). Start from a template, or install one someone shared in the Community.",
      steps: [
        {
          text: "Open a template to try it, or press Customize on it to make your own copy.",
          app: "Open a template to try it. Add to your tools, in its menu, keeps a copy.",
        },
        {
          text: "Type what you want to practice in the box at the top to build your own tool. You can paste a picture of one.",
          ai: true,
        },
        {
          text: "Your tools, linked on this page, keeps what you've made, your routines and what you used last.",
        },
      ],
      pairs: [
        {
          to: "/calendar",
          label: "Calendar",
          why: "put tools into a routine and plan your week",
        },
        {
          to: "/lessons",
          label: "Lessons",
          why: "turn a lesson into a plan with tools for each item",
        },
        {
          to: "/community",
          label: "Community",
          why: "tools other musicians made",
        },
      ],
    },
  ],
  [
    "/tools",
    {
      id: "your-tools",
      title: "Your tools: everything you've made",
      body: "What you practiced last, your routines, and every tool you've built, customized or imported. Use a tool's menu to change, publish or export it.",
      bodyApp:
        "Every tool you've added, or built on the website. Use a tool's menu to export or delete it.",
      steps: [
        { text: "Search by name when the list is long." },
        {
          text: "Press New routine to play a few tools in a row, with minutes for each.",
          app: false,
        },
      ],
      pairs: [
        {
          to: "/",
          label: "Library",
          why: "build a new tool or start from a template",
          app: "start from a template",
        },
        {
          to: "/calendar",
          label: "Calendar",
          why: "put a tool into a routine",
        },
      ],
    },
  ],
  [
    "/new",
    {
      id: "workshop",
      collapsed: true,
      title: "The workshop: describe a tool and AI builds it",
      body: "Say what you want to practice, in your own words. Paste a picture of a tool if that's easier. The tool appears on the right as it's built; ask for changes in the chat until it's right, then save it to your library.",
      steps: [
        {
          text: "Be specific: the instrument, the skill, the tempo range, how you want to be tested.",
        },
        {
          text: "Paste a picture of a tool, a sketch, or a chart into the box when showing it is easier than describing it.",
        },
        {
          text: 'Ask for changes in plain language ("make it slower", "add a bass clef option").',
        },
        {
          text: "Set your instrument and extra instructions once in Settings, and every build uses them.",
        },
      ],
      pairs: [
        {
          to: "/settings#ai",
          label: "AI settings",
          why: "your instrument, model and your own key",
        },
        {
          to: "/calendar",
          label: "Calendar",
          why: "use the new tool as a drill in a routine",
        },
        {
          to: "/community",
          label: "Community",
          why: "publish it for others, or find one that already exists",
        },
      ],
    },
  ],
  [
    "/t/:id/edit",
    {
      id: "workshop-edit",
      collapsed: true,
      title: "Changing a tool",
      body: "Ask for changes in the chat. Try each change, then keep it or undo it to go back to how the tool was.",
      steps: [
        {
          text: "Describe one change at a time; it's quicker and easier to undo.",
        },
      ],
      pairs: [
        { to: "/calendar", label: "Calendar", why: "add it to a routine" },
      ],
    },
  ],
  [
    "/templates/:file/edit",
    {
      id: "workshop-edit",
      collapsed: true,
      title: "Changing a tool",
      body: "Ask for changes in the chat. Try each change, then keep it or undo it to go back to how the tool was.",
      steps: [
        {
          text: "Describe one change at a time; it's quicker and easier to undo.",
        },
      ],
      pairs: [
        { to: "/calendar", label: "Calendar", why: "add it to a routine" },
      ],
    },
  ],
  [
    "/t/:id",
    {
      id: "tool",
      collapsed: true,
      title: "Using a tool",
      body: "Tools play sound, so check your volume. Set your preferred tempo, sound and clef once in Settings and tools that offer them start there.",
      steps: [
        {
          text: "Use it as a drill: add it to a routine on the Calendar page with a number of minutes.",
        },
        {
          text: "Press Customize with AI to make it your own.",
          ai: true,
        },
      ],
      pairs: [
        {
          to: "/calendar",
          label: "Calendar",
          why: "practice it in a routine on a schedule",
        },
        {
          to: "/community",
          label: "Community",
          why: "publish it so others can use it",
          account: true,
          app: false,
        },
        {
          to: "/settings",
          label: "Settings",
          why: "default tempo, sound and clef for every tool",
        },
      ],
    },
  ],
  [
    "/templates/:file",
    {
      id: "tool",
      collapsed: true,
      title: "Using a tool",
      body: "Tools play sound, so check your volume. Set your preferred tempo, sound and clef once in Settings and tools that offer them start there.",
      steps: [
        {
          text: "Use it as a drill: add it to a routine on the Calendar page with a number of minutes.",
        },
        {
          text: "Press Customize with AI to make it your own.",
          ai: true,
        },
      ],
      pairs: [
        {
          to: "/calendar",
          label: "Calendar",
          why: "practice it in a routine on a schedule",
        },
        {
          to: "/settings",
          label: "Settings",
          why: "default tempo, sound and clef for every tool",
        },
      ],
    },
  ],
  [
    "/templates",
    {
      id: "templates",
      collapsed: true,
      title: "Templates: ready-made practice tools",
      body: "Every template, grouped by what it trains. Open one to practice with it as it is, or customize it into a tool of your own.",
      bodyApp:
        "Every template, grouped by what it trains. Open one to practice with it as it is, or add it to your tools.",
      steps: [
        { text: "Search by name, skill or category." },
        {
          text: "Open a template, then press Customize to save your own copy to your library.",
          app: "Open a template, then choose Add to your tools in its menu to keep a copy.",
        },
      ],
      pairs: [
        {
          to: "/",
          label: "Library",
          why: "your own tools, and building a new one",
          app: "your own tools and routines",
        },
        {
          to: "/community",
          label: "Community",
          why: "tools other musicians made",
        },
      ],
    },
  ],
  [
    "/practice/:slug",
    {
      id: "practice-page",
      title: "Try it right here",
      body: "This tool runs in your browser with no account. Save it to your library to keep your settings and add it to a routine.",
      bodyApp:
        "This tool works with no account. Add it to your tools to keep your settings and put it in a routine.",
      steps: [
        {
          text: "Other tools like this one are linked at the bottom of the page.",
        },
      ],
      pairs: [
        { to: "/", label: "Library", why: "every tool" },
        { to: "/guides", label: "Guides", why: "how to practice this skill" },
      ],
    },
  ],
  [
    "/calendar",
    {
      id: "calendar",
      title: "Calendar: routines and your practice week",
      body: "A routine is a list of drills (tools, each with a number of minutes). Make routines here, drag them onto days, and press Start to practice one start to finish with a timer. Or ask the planner to plan your week.",
      bodyNoAi:
        "A routine is a list of drills (tools, each with a number of minutes). Make routines here, drag them onto days, and press Start to practice one start to finish with a timer.",
      steps: [
        {
          text: "Make a routine, then add drills from your library and templates.",
        },
        { text: "Drag the routine onto a day of the week to plan it." },
        {
          text: "Tell the planner your goals and time, and it fills in the week.",
          ai: true,
        },
      ],
      pairs: [
        { to: "/", label: "Library", why: "the tools your drills come from" },
        {
          to: "/lessons",
          label: "Lessons",
          why: "make a routine from a lesson's practice plan",
        },
      ],
    },
  ],
  [
    "/routines/:routineId/play",
    {
      id: "play-routine",
      collapsed: true,
      title: "Playing a routine",
      body: "Each drill has its minutes: a chime plays when time is up, and you decide when to move on. Your session is logged, so the Calendar shows what you practiced.",
      steps: [
        {
          text: "Pause, or skip a drill you can't do today; the log notes what you skipped.",
        },
        { text: "Choose whether timers count down or up in Settings." },
      ],
      pairs: [
        {
          to: "/calendar",
          label: "Calendar",
          why: "your week and past sessions",
        },
        { to: "/settings", label: "Settings", why: "timer and tool defaults" },
      ],
    },
  ],
  [
    "/routines/:routineId",
    {
      id: "routine",
      title: "Editing a routine",
      body: "Add drills from your library and templates, give each a number of minutes, and put them in order. Share a link to it with a student or friend.",
      steps: [
        {
          text: "Keep a routine to one focus and 20–40 minutes; make several and spread them over the week.",
        },
        { text: "Press Start to practice it start to finish." },
        {
          text: "Use YouTube videos to paste a reference link or link a playlist for practice.",
        },
      ],
      pairs: [
        {
          to: "/calendar",
          label: "Calendar",
          why: "drag this routine onto a day",
        },
        {
          to: "/",
          label: "Library",
          why: "find or make more tools for drills",
        },
      ],
    },
  ],
  [
    "/shared/:shareId",
    {
      id: "shared-routine",
      title: "A routine someone shared with you",
      body: "Copy it to your own routines to practice it, change it and plan it on your calendar. If you shared this link, recaps may include a completion code—a signed time report of time with the routine open, not proof anyone practiced.",
      steps: [
        { text: "The copy is yours; changing it doesn't change the original." },
      ],
      pairs: [
        { to: "/calendar", label: "Calendar", why: "plan it on your week" },
        {
          to: "/lessons",
          label: "Lessons",
          why: "keep your teacher's notes with it",
        },
      ],
    },
  ],
  [
    "/lessons/new",
    {
      id: "new-lesson",
      title: "Adding a lesson",
      body: "Paste the transcript of a lesson, or your own notes. AI tidies them into notes and a practice plan, with a tool for each item.",
      bodyNoAi:
        "Write or paste your notes from a lesson and keep them with your practice. Turn on the transcript in a live lesson here and it's saved as a lesson when the call ends.",
      bodyApp:
        "Write or paste your notes from a lesson and keep them with your practice.",
      steps: [
        {
          text: "A rough transcript is fine; the cleanup keeps the original too.",
          ai: true,
        },
        {
          text: "Had the lesson here as a live lesson, with the transcript on? It's already saved in Lessons.",
          app: false,
        },
      ],
      pairs: [
        {
          to: "/live",
          label: "Live lessons",
          why: "video lessons that can save a transcript",
          account: true,
        },
        {
          to: "/calendar",
          label: "Calendar",
          why: "practice the plan as a routine",
        },
      ],
    },
  ],
  [
    "/lessons/:lessonId",
    {
      id: "lesson",
      title: "One lesson: notes, plan and tools",
      body: "The practice plan lists what to work on, each with a tool. Tick items as you practice them, and make a routine from the plan to put it on your calendar.",
      bodyNoAi:
        "Keep your notes here and tick items in the plan as you practice them. Make a routine from the plan to put it on your calendar.",
      steps: [
        {
          text: 'Press "Make a practice routine" to turn the plan into drills you can play and schedule.',
        },
        {
          text: "Build a tool for any item that doesn't have one yet.",
          ai: true,
        },
      ],
      pairs: [
        {
          to: "/calendar",
          label: "Calendar",
          why: "plan the routine on your week",
        },
        {
          to: "/videos",
          label: "YouTube library",
          why: "save videos to attach to this lesson",
        },
      ],
    },
  ],
  [
    "/lessons",
    {
      id: "lessons",
      title: "Lessons: keep what your teacher said, and practice it",
      body: "Each lesson keeps its notes and a practice plan. Add one by pasting a transcript or notes, or have the lesson here as a live lesson with the transcript on, and it's saved for you.",
      bodyApp:
        "Each lesson keeps its notes and a practice plan. Add one by writing or pasting your notes.",
      steps: [
        { text: "Add a lesson, then make a routine from its plan." },
        {
          text: "Turn on the transcript in a live lesson and it's saved as a lesson here when the call ends.",
          app: false,
        },
      ],
      pairs: [
        {
          to: "/live",
          label: "Live lessons",
          why: "video lessons with a transcript and recording",
          account: true,
        },
        {
          to: "/calendar",
          label: "Calendar",
          why: "practice each lesson's plan",
        },
      ],
    },
  ],
  [
    "/videos",
    {
      id: "youtube-library",
      title: "YouTube library",
      body: "Save individual videos by category, or build an ordered playlist for a lesson or routine.",
      steps: [
        {
          text: "Open a video to change speed, mark a start and end, and repeat the passage in the practice player.",
        },
        {
          text: "In a lesson or routine, paste a YouTube link or choose a saved video or playlist.",
        },
      ],
      pairs: [
        {
          to: "/lessons",
          label: "Lessons",
          why: "attach videos and playlists to your notes",
        },
        {
          to: "/calendar",
          label: "Calendar",
          why: "open routines that use your playlists",
        },
      ],
    },
  ],
  [
    "/live/:roomId",
    {
      id: "live-room",
      collapsed: true,
      title: "In a live lesson",
      body: "The lesson is between two signed-in people. Turn on the transcript to save what was said as a lesson; record to save the video to a folder on this device as you go.",
      steps: [
        {
          text: "Use headphones to stop echo, and the shared metronome to play in time together.",
        },
        {
          text: "With the transcript on, it becomes a lesson when the call ends, and you can make a routine from it.",
        },
      ],
      pairs: [
        {
          to: "/lessons",
          label: "Lessons",
          why: "where the transcript is saved",
        },
        {
          to: "/calendar",
          label: "Calendar",
          why: "practice what you covered",
        },
      ],
    },
  ],
  [
    "/live",
    {
      id: "live",
      title: "Live lessons: video lessons that remember themselves",
      body: "Start a lesson and send the link to your teacher or student. Both of you need to be signed in. Turn on the transcript and it's saved as a lesson when the call ends. The video can be recorded to this device.",
      steps: [
        {
          text: "Start a lesson, copy its link and send it. Or paste a link you were sent to join.",
        },
        {
          text: "Afterwards, open the lesson in Lessons and make a routine from it.",
        },
      ],
      pairs: [
        {
          to: "/lessons",
          label: "Lessons",
          why: "every lesson's notes and plan",
        },
        {
          to: "/calendar",
          label: "Calendar",
          why: "share a routine with a student afterwards",
        },
      ],
    },
  ],
  [
    "/community/:publishedId",
    {
      id: "community-tool",
      title: "A tool from the community",
      body: "Try it here, then add it to your library to keep it and use it in your routines.",
      steps: [{ text: "Rate it to help others find the good ones." }],
      pairs: [
        { to: "/", label: "Library", why: "your copy" },
        { to: "/calendar", label: "Calendar", why: "use it as a drill" },
      ],
    },
  ],
  [
    "/community",
    {
      id: "community",
      title: "Community: tools other musicians made",
      body: "Browse and search published tools, try them, and add the ones you like to your library. Publish your own from any tool's page.",
      bodyApp:
        "Browse and search published tools, try them, and add the ones you like to your library.",
      steps: [
        { text: "Filter by instrument and level to find tools at your stage." },
      ],
      pairs: [
        { to: "/", label: "Library", why: "the tools you added" },
        {
          to: "/discover",
          label: "Discover",
          why: "the musicians and teachers behind them",
        },
        {
          to: "/",
          label: "Build a tool",
          why: "describe what you can't find in the Library's box",
          ai: true,
        },
      ],
    },
  ],
  [
    "/discover",
    {
      id: "discover",
      title: "Discover musicians",
      body: "Public profiles and posts from musicians and teachers, with the tools they've published.",
      steps: [{ text: "Make your own profile to share your tools and posts." }],
      pairs: [
        {
          to: "/profile",
          label: "Your profile",
          why: "say who you are and what you teach",
          account: true,
        },
        { to: "/community", label: "Community", why: "every published tool" },
      ],
    },
  ],
  [
    "/profile",
    {
      id: "edit-profile",
      title: "Your public profile",
      body: "Anyone can see your profile, your posts and the tools you publish. Nothing else in your account is shown.",
      steps: [
        {
          text: "Teachers: add your instruments and levels so students can find you.",
        },
      ],
      pairs: [
        {
          to: "/posts/new",
          label: "New post",
          why: "write about practice or a tool",
        },
        {
          to: "/community",
          label: "Community",
          why: "publish tools to show here",
        },
      ],
    },
  ],
  [
    "/settings",
    {
      id: "settings",
      title: "Settings shape every page",
      body: "Your default tempo, sound and clef apply to every tool, and your instrument to everything AI makes. Turn on No AI to use the site without any AI features, or turn page tips like this one off.",
      bodyNoAi:
        "Your default tempo, sound and clef apply to every tool, and the routine timer to every routine. You can turn page tips like this one off under Appearance.",
      steps: [
        {
          text: "Set your default tempo, sound and clef under Practice; tools that offer them start there.",
        },
      ],
      pairs: [
        {
          to: "/guides",
          label: "Guides",
          why: "how the whole site fits together",
        },
      ],
    },
  ],
];

/** The tip for a path, or null. Patterns match whole segments; ":x" matches any one segment. */
export function tipFor(pathname: string, context: TourContext): PageTip | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  const parts = path.split("/");
  for (const [pattern, tip] of TIPS) {
    const want = pattern.split("/");
    if (want.length !== parts.length) continue;
    if (
      want.every((segment, i) =>
        segment.startsWith(":") ? Boolean(parts[i]) : segment === parts[i],
      )
    )
      return adapt(tip, context);
  }
  return null;
}

function adapt(
  tip: PageTip,
  { aiOff, signedIn, hidden, app }: TourContext,
): PageTip | null {
  // The workshop is AI only; with AI off those pages show their own "AI is off" message.
  if (aiOff && ["workshop", "workshop-edit"].includes(tip.id)) return null;
  const body = aiOff && tip.bodyNoAi ? tip.bodyNoAi : tip.body;
  const here = (part: { app?: string | false }) => !(app && part.app === false);
  return {
    ...tip,
    body: (app && tip.bodyApp) || body,
    steps: tip.steps
      .filter((s) => !(aiOff && s.ai) && here(s))
      .map((s) => (app && s.app ? { ...s, text: s.app } : s)),
    pairs: tip.pairs
      .filter(
        (p) =>
          !(aiOff && p.ai) &&
          !(p.account && !signedIn) &&
          !linksHidden(p.to, hidden) &&
          here(p),
      )
      .map((p) => (app && p.app ? { ...p, why: p.app } : p)),
  };
}

// ---------- workflows: how the features fit together ----------

export interface WorkflowStep {
  to: string;
  label: string;
  text: string;
  ai?: boolean;
  account?: boolean;
  /** Listed only with this beta feature on. */
  beta?: BetaFeature;
  /** Listed only while this beta feature is off: the way to do it without. */
  without?: BetaFeature;
  /** The step in the phone apps, where it differs; false: left out there. */
  app?: string | false;
}

export interface Workflow {
  id: string;
  title: string;
  /** Who it's for, or when you'd use it. */
  forWhom: string;
  steps: WorkflowStep[];
  ai?: boolean;
  account?: boolean;
  beta?: BetaFeature;
  /** Set by workflowsFor: this workflow needs an account and the musician isn't signed in. */
  needsAccount?: boolean;
}

const WORKFLOWS: Workflow[] = [
  {
    id: "daily",
    title: "A daily practice habit",
    forWhom: "Practice without deciding what to do each day.",
    steps: [
      { to: "/templates", label: "Templates", text: "Pick a few tools." },
      {
        to: "/tools",
        label: "Your tools",
        text: "Make a routine from them, with minutes for each.",
        without: "calendar",
      },
      {
        to: "/tools",
        label: "Play",
        text: "Press Start on the routine. A chime says when to move on.",
        without: "calendar",
      },
      {
        to: "/calendar",
        label: "Calendar",
        text: "Make a routine from them and drag it onto your practice days.",
        beta: "calendar",
      },
      {
        to: "/calendar",
        label: "Planner",
        text: "Or tell the planner your goals, and it plans the week.",
        ai: true,
        beta: "calendar",
      },
      {
        to: "/calendar",
        label: "Play",
        text: "Press Start on today's routine. It's logged on the calendar.",
        beta: "calendar",
      },
    ],
  },
  {
    id: "make",
    title: "Make the tool you need",
    forWhom: "When no template does quite what you want.",
    ai: true,
    steps: [
      {
        to: "/community",
        label: "Community",
        text: "See if someone already made one. You can change a copy.",
      },
      {
        to: "/",
        label: "Build it",
        text: "Describe it in the Library's box, then ask for changes.",
      },
      {
        to: "/community",
        label: "Publish",
        text: "Share it so others can use it.",
        account: true,
      },
    ],
  },
  {
    id: "lessons",
    title: "Get the most out of lessons",
    forWhom: "Students with a teacher, in person or online.",
    beta: "lessons",
    steps: [
      {
        to: "/live",
        label: "Live lessons",
        text: "Have the lesson here by video. Turn on the transcript and it's saved as a lesson.",
        account: true,
        beta: "live",
      },
      {
        to: "/lessons/new",
        label: "Add a lesson",
        text: "Or paste a transcript or your notes.",
        app: "Write or paste your notes.",
      },
      {
        to: "/lessons",
        label: "Lessons",
        text: "AI turns it into notes and a practice plan, with a tool for each item.",
        ai: true,
      },
      {
        to: "/calendar",
        label: "Calendar",
        text: "Schedule the plan until the next lesson.",
        beta: "calendar",
      },
    ],
  },
  {
    id: "teach",
    title: "Teach with Practice Lab",
    forWhom: "Give students practice between lessons.",
    account: true,
    steps: [
      {
        to: "/live",
        label: "Live lessons",
        text: "Teach by video, with a shared metronome.",
        beta: "live",
      },
      {
        to: "/tools",
        label: "Share a routine",
        text: "Make a routine and send its link. Students can send back a signed recap of their time.",
      },
      {
        to: "/community",
        label: "Publish tools",
        text: "Publish the tools you use so students can add them.",
        app: false,
      },
      {
        to: "/profile",
        label: "Your profile",
        text: "A public page with your tools and posts, so students can find you.",
      },
    ],
  },
];

/**
 * The workflows for the Guides page, with AI and account steps left out where they don't apply. `beta` is the
 * beta features that are on: the paths then show how everything works together with those, or without them.
 */
export function workflowsFor({
  aiOff,
  signedIn,
  hidden,
  beta = BETA_FEATURES,
  app,
}: TourContext): Workflow[] {
  const applies = (part: {
    ai?: boolean;
    beta?: BetaFeature;
    without?: BetaFeature;
  }) =>
    !(aiOff && part.ai) &&
    (!part.beta || beta.includes(part.beta)) &&
    !(part.without && beta.includes(part.without));
  return WORKFLOWS.filter(applies)
    .map((w) => ({
      ...w,
      steps: w.steps
        .filter(
          (s) =>
            applies(s) &&
            !linksHidden(s.to, hidden) &&
            !(app && s.app === false),
        )
        .map((s) => (app && s.app ? { ...s, text: s.app } : s)),
    }))
    .map((w) => ({ ...w, needsAccount: w.account && !signedIn }));
}

/** Every page with a tip, for a test that each is reachable. */
export const TIP_PATTERNS: string[] = TIPS.map(([pattern]) => pattern);

// ---------- the sidebar, as the page help describes it ----------

/**
 * The sidebar's pages and names, for the page help's site guide (the Worker can't read the web app's
 * nav.ts). A web test checks this matches apps/web/src/app/nav.ts.
 */
export const SIDEBAR: {
  main: readonly { to: string; label: string }[];
  more: readonly { to: string; label: string }[];
  foot: readonly { to: string; label: string }[];
} = {
  main: [
    { to: "/", label: "Library" },
    { to: "/community", label: "Community" },
    { to: "/templates", label: "Templates" },
  ],
  more: [
    { to: "/calendar", label: "Calendar" },
    { to: "/lessons", label: "Lessons" },
    { to: "/videos", label: "YouTube library" },
    { to: "/live", label: "Live lessons" },
    { to: "/discover", label: "Discover" },
  ],
  foot: [{ to: "/settings", label: "Settings" }],
};

/** Every tip with its route pattern, unadapted, for the page help's site guide. */
export function allTips(
  context: TourContext,
): { pattern: string; tip: PageTip }[] {
  const seen = new Set<string>();
  const out: { pattern: string; tip: PageTip }[] = [];
  for (const [pattern, tip] of TIPS) {
    const adapted = adapt(tip, context);
    if (!adapted || linksHidden(pattern.replace(/\/:.*$/, ""), context.hidden))
      continue;
    const key = `${adapted.id}|${pattern}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ pattern, tip: adapted });
  }
  return out;
}
