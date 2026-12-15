import { IS_NATIVE } from "../platform";
import { SIGN_IN_LABEL } from "../services/sign-in-method";
import type {
  BetaFeature,
  PREFERRED_SOUNDS,
  THEME_MODES,
} from "@practice-lab/protocol";

/**
 * The words of Settings (SettingsPage.tsx); Plan & billing has its own in Credits.messages.ts.
 * Markup inside strings is described in rich-text.ts. Text that depends on a value is a function.
 */
export const SETTINGS = {
  meta: {
    title: "Settings | Practice Lab",
    description: "Your Practice Lab preferences.",
  },
  title: "Settings",
  savedGuest: "Saved in this browser.",
  /** The iOS and Android app. */
  savedGuestApp: "Saved on this device.",
  savedAccount: "Saved to your account, so they follow you to any device.",
  savesAsYouGo: "Changes save as you make them.",
  backToSettings: "← All settings",
  feedback: "Want something else here? [Send feedback](/feedback).",

  nav: {
    label: "Settings sections",
    sections: {
      beta: "Beta features",
      account: "Account",
      practice: "Practice",
      ai: "AI",
      appearance: "Appearance",
      data: "Your data",
      danger: "Delete",
    },
    billing: "Plan & billing",
  },

  blocked: {
    title: "Blocked in the Community",
    intro:
      "You don't see their tools, posts, ratings, reviews or comments. They aren't told.",
    unblock: "Unblock",
  },

  beta: {
    title: "Beta features",
    intro:
      "Pages that are still being finished. Turn one on and it appears in the sidebar under More.",
    /** The iOS and Android app, whose phone layout has tabs and no sidebar: the pages open from here. */
    introApp:
      "Pages that are still being finished. Turn one on, then open it from here.",
    open: (page: string) => `Open ${page}`,
    features: {
      lessons: {
        label: "Lessons",
        body: "Notes and a practice plan from a lesson transcript.",
      },
      live: {
        label: "Live lessons",
        body: "Teach or take a lesson live, with video and shared tools.",
      },
      videos: {
        label: "YouTube library",
        body: "Save YouTube videos to loop, slow down and attach to lessons.",
      },
      calendar: {
        label: "Calendar",
        body: "Plan practice by the day and see what's due.",
      },
    } satisfies Record<BetaFeature, { label: string; body: string }>,
  },

  account: {
    title: "Account",
    guestBefore: "You're using Practice Lab without an account.",
    signIn: SIGN_IN_LABEL,
    guestAfter:
      "to keep your tools, lessons, routines and settings in your account and publish to the community.",
    noAccounts:
      "Accounts aren't set up on this copy of Practice Lab, so everything stays in this browser.",
    profileNote: IS_NATIVE
      ? "Your name and photo come from Apple or Google. Practice Lab doesn't keep a separate profile."
      : "Your name and photo come from Google. Practice Lab doesn't keep a separate profile.",
    signOut: "Sign out",
    deleteLink: "Delete your account…",
  },

  practice: {
    title: "Practice",
    applies:
      "Applies the next time a tool opens (reload a tool that's already open). A routine's own presets take precedence.",
    intro:
      "Starting points for tools that have these settings. A tool you've already set up keeps its own, and a routine's settings come first.",
    toolsOwn: "Each tool's own",
    tempo: "Usual tempo",
    tempoCustom: "Start at…",
    tempoBpm: "Tempo in BPM",
    clef: "Clef",
    clefs: { treble: "Treble", bass: "Bass" },
    sound: "Sound",
    sounds: {
      piano: "Piano",
      "electric-piano": "Electric piano",
      organ: "Organ",
      "nylon-guitar": "Nylon guitar",
      strings: "Strings",
      violin: "Violin",
      flute: "Flute",
      "alto-sax": "Alto sax",
    } satisfies Record<(typeof PREFERRED_SOUNDS)[number], string>,
    timer: "Routine timer",
    timerModes: {
      "count-down": "Counts down to zero",
      "count-up": "Counts up",
    },
  },

  ai: {
    title: "AI",
    noAi: "**No AI.** Hide every AI feature: building and changing tools with AI, lesson cleanup and the practice planner. Templates, your tools, routines, the calendar, lessons and the community all keep working, and you can still edit a tool's code by hand. Nothing is sent to an AI provider while this is on.",
    applies:
      "Applies to your next build, change or AI request. Nothing already built changes.",
    freeModels:
      "Free AI is once per account and uses its own models. It does not reset each month. The model, planner model and effort below apply when Options is set to your key or paid credits.",
    instrument: "Your instrument",
    instrumentPlaceholder: "e.g. guitar, alto sax, voice",
    model: "Model",
    plannerModel: "Planner model",
    effort: "Effort",
    aboutYou: "Tell the AI about yourself",
    aboutYouPlaceholder:
      "e.g. Intermediate player working on jazz standards. I read treble clef and prefer tab for guitar parts.",
    aboutYouNote: (left: number) =>
      `Added to every tool you build and every lesson you clean up. ${left} characters left.`,
    key: "OpenRouter key",
  },

  appearance: {
    title: "Appearance",
    applies: "Applies right away.",
    language: "Language",
    /** "Automatic": the first of the browser's or phone's languages the app has, named in itself. */
    languageAuto: (language: string) => `Same as my device (${language})`,
    theme: "Theme",
    themes: {
      light: "Light",
      dark: "Dark",
      system: "Same as my device",
    } satisfies Record<(typeof THEME_MODES)[number], string>,
    compact: "Compact templates (a list instead of cards)",
    pageTips:
      "Page tips (a short note at the top of each page: what it's for and what it works with)",
    showHidden: (count: number) => `Show the ${count} you hid again`,
    guides: "[How Practice Lab fits together](/guides)",
  },

  timing: {
    title: "Timing measurements",
    intro:
      "How late each of your speakers and headphones plays, measured by tapping along. Kept on this device only.",
    empty:
      "Nothing measured yet. Rhythm tools have a Measure button in their Advanced settings.",
    forget: "Forget",
    forgetLabel: (name: string) => `Forget the timing for ${name}`,
  },

  data: {
    title: "Your data",
    exportTitle: "Export everything",
    exportBody:
      "One JSON file with every tool and version, saved progress, lessons and their scores, YouTube videos and playlists, routines, practice history and settings.",
    exportButton: "Export",
    exporting: "Exporting…",
    exported: "Your export is downloading.",
    filesTitle: "Download your files",
    filesBody: (count: number, size: string) =>
      `The ${count === 1 ? "file" : `${count} files`} Practice Lab keeps in this browser, which the export can't hold (${size}): files tools kept, takes and lesson recordings, as one zip. Import doesn't read the zip back; keep it as a copy.`,
    filesButton: "Download files (.zip)",
    zipping: "Gathering your files…",
    zipped: "Your files are downloading.",
    importTitle: "Import an export",
    importBody:
      "Adds what's in the file. Tools whose id you already use come in as copies; lessons and routines you already have are skipped.",
    importButton: "Import file",
    reading: "Reading the file…",
    imported: (n: {
      tools: number;
      lessons: number;
      routines: number;
      sessions: number;
      weeks: number;
      videos: number;
      playlists: number;
      skipped: number;
    }) =>
      `Imported ${n.tools} tools, ${n.lessons} lessons, ${n.routines} routines, ${n.sessions} sessions, ${n.weeks} planned weeks, ${n.videos} YouTube videos and ${n.playlists} playlists${n.skipped ? ` (${n.skipped} already here, skipped)` : ""}.`,
    clearTitle: "Clear this device",
    clearBody:
      "Removes what this browser kept from before you signed in (after moving it into your account, you won't need it).",
    clearButton: "Clear device data",
    clearConfirm: {
      title: "Clear this device's guest data?",
      body: (n: {
        tools: number;
        lessons: number;
        routines: number;
        videos: number;
        playlists: number;
      }) =>
        `This removes ${n.tools} tools, ${n.lessons} lessons, ${n.routines} routines, ${n.videos} YouTube videos and ${n.playlists} playlists that this browser kept before you signed in.`,
      action: "Clear device data",
    },
    clearing: "Clearing…",
    cleared: "Cleared this device's guest data.",
  },

  danger: {
    title: "Delete",
    intro:
      "These can't be undone. Each one asks first and says exactly what goes.",
    bulkTitle: "Delete in bulk",
    bulkBody: "Clear one area and keep the rest.",
    bulk: {
      tools: {
        what: "all your tools and their saved progress",
        action: "Delete all tools",
      },
      lessons: { what: "all your lessons", action: "Delete all lessons" },
      routines: {
        what: "all your routines, practice history and calendar",
        action: "Delete all routines",
      },
    },
    confirmBulk: (what: string, guest: boolean) =>
      `This deletes ${what}${guest ? " from this browser" : " from your account on every device"}. It can't be undone. Export first if you might want it back.`,
    deleting: "Deleting…",
    deleted: (what: string) => `Deleted ${what}.`,
    accountTitle: "Delete your account",
    accountBody:
      "Removes the account and everything in it. Tools you published to the Community stay up, without your name.",
    accountButton: "Delete account…",
    accountConfirm: {
      title: "Delete your account?",
      intro: "This deletes your account and everything in it:",
      items: (n: {
        tools: number;
        lessons: number;
        routines: number;
        sessions: number;
        videos: number;
        playlists: number;
      }) => [
        `${n.tools} tools with all their versions and saved progress`,
        `${n.lessons} lessons, ${n.routines} routines and ${n.sessions} practice sessions`,
        `${n.videos} saved YouTube videos and ${n.playlists} playlists`,
        "Your settings, and the ratings and reviews you wrote in the Community",
        "Routines you shared with students (their links stop working) and the recaps sent back",
      ],
      after: [
        "Tools you published to the Community stay up, shown as by a “Former member”: your name and account are taken off them. To take a tool down, unpublish it before you delete your account.",
        "Google may ask you to sign in again first. Nothing is deleted until you do.",
        "It can't be undone. Your OpenRouter key stays in this browser until you remove it.",
        "Any unused credits you bought are refunded to the card you paid with.",
      ],
      /** The app's version: either sign-in may ask again, no OpenRouter key, and no credit or purchase wording (App Review 3.1.1). */
      afterApp: [
        "Tools you published to the Community stay up, shown as by a “Former member”: your name and account are taken off them. To take a tool down, unpublish it before you delete your account.",
        "You'll be asked to sign in again first. Nothing is deleted until you do.",
        "It can't be undone.",
      ],
      action: "Delete my account",
      typeToConfirm: "DELETE",
    },
    deletingAccount: "Deleting your account…",
    accountDeleted: "Your account was deleted.",
  },

  billingLink: {
    title: "Plan & billing",
    body: "Your plan, credits, purchases and refunds",
  },
  failed: (message: string) => `Something went wrong: ${message}`,
  /** The app's build line in About: "Build 1f1bfc49, 9 Dec 2026, 10:40". */
  appBuild: (commit: string, builtAt: string) => {
    const when = builtAt ? new Date(builtAt) : null;
    return when && !Number.isNaN(when.getTime())
      ? `Build ${commit}, ${when.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`
      : `Build ${commit}`;
  },
} as const;
