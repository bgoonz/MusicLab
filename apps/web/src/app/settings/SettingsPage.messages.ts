import { msg, t, tn, intlLocale } from "../../i18n";
import { IS_NATIVE } from "../../platform";
import { SIGN_IN_LABEL } from "../../services/sign-in/sign-in-method";
import type {
  BetaFeature,
  PREFERRED_SOUNDS,
  THEME_MODES,
} from "@practice-lab/protocol";

/** How many of each thing, "1 tool" and "2 tools" alike. */
const COUNTED = {
  tools: (n: number) => tn(n, "{count} tool", "{count} tools"),
  setups: (n: number) => tn(n, "{count} setup", "{count} setups"),
  lessons: (n: number) => tn(n, "{count} lesson", "{count} lessons"),
  routines: (n: number) => tn(n, "{count} routine", "{count} routines"),
  sessions: (n: number) =>
    tn(n, "{count} practice session", "{count} practice sessions"),
  weeks: (n: number) => tn(n, "{count} planned week", "{count} planned weeks"),
  passages: (n: number) =>
    tn(n, "{count} saved passage", "{count} saved passages"),
  videos: (n: number) =>
    tn(n, "{count} saved YouTube video", "{count} saved YouTube videos"),
  playlists: (n: number) => tn(n, "{count} playlist", "{count} playlists"),
};
const listed = (parts: string[]) =>
  new Intl.ListFormat(intlLocale()).format(parts);

/**
 * The words of Settings (SettingsPage.tsx); Plan & billing has its own in Credits.messages.ts.
 * Markup inside strings is described in rich-text.ts. Text that depends on a value is a function.
 */
export const SETTINGS = {
  meta: {
    title: msg("Settings | Practice Lab"),
    description: msg("Your Practice Lab preferences."),
  },
  title: msg("Settings"),
  savedGuest: msg("Saved in this browser."),
  /** The iOS and Android app. */
  savedGuestApp: msg("Saved on this device."),
  savedAccount: msg("Saved to your account, so they follow you to any device."),
  savesAsYouGo: msg("Changes save as you make them."),
  backToSettings: msg("← All settings"),
  feedback: msg("Want something else here? [Send feedback](/feedback)."),

  nav: {
    label: msg("Settings sections"),
    sections: {
      account: msg("Account"),
      practice: msg("Practice"),
      appearance: msg("Appearance"),
      ai: msg("AI"),
      sounds: msg("Instrument sounds"),
      timing: msg("Timing"),
      data: msg("Your data"),
      beta: msg("Beta features"),
      danger: msg("Delete"),
    },
    billing: msg("Plan & billing"),
  },

  blocked: {
    title: msg("Blocked in the Community"),
    intro: msg(
      "You don't see their tools, posts, ratings, reviews or comments. They aren't told.",
    ),
    unblock: msg("Unblock"),
  },

  beta: {
    title: msg("Beta features"),
    intro: msg(
      "Pages that are still being finished. Turn one on and it appears in the sidebar under More.",
    ),
    /** The iOS and Android app, whose phone layout has tabs and no sidebar: the pages open from here. */
    introApp: msg(
      "Pages that are still being finished. Turn one on, then open it from here.",
    ),
    open: (page: string) => t("Open {page}", { page }),
    features: {
      lessons: {
        label: msg("Lessons"),
        body: msg("Notes and a practice plan from a lesson transcript."),
      },
      live: {
        label: msg("Live lessons"),
        body: msg(
          "Teach or take a lesson live, with video and a shared metronome.",
        ),
      },
      videos: {
        label: msg("YouTube library"),
        body: msg(
          "Save YouTube videos to loop, slow down and attach to lessons.",
        ),
      },
      calendar: {
        label: msg("Calendar"),
        body: msg("Plan practice by the day and see what's due."),
      },
    } satisfies Record<BetaFeature, { label: string; body: string }>,
  },

  account: {
    title: msg("Account"),
    guestBefore: msg("You're using Practice Lab without an account."),
    signIn: SIGN_IN_LABEL,
    guestAfter: msg(
      "to keep your tools, lessons, routines and settings in your account and publish to the community.",
    ),
    noAccounts: msg(
      "Accounts aren't set up on this copy of Practice Lab, so everything stays in this browser.",
    ),
    profileNote: IS_NATIVE
      ? msg(
          "Your name and photo come from Apple or Google. Practice Lab doesn't keep a separate profile.",
        )
      : msg(
          "Your name and photo come from Google. Practice Lab doesn't keep a separate profile.",
        ),
    signOut: msg("Sign out"),
    deleteLink: msg("Delete your account…"),
  },

  practice: {
    title: msg("Practice"),
    applies: msg(
      "Applies the next time a tool opens (reload a tool that's already open). A routine's own presets take precedence.",
    ),
    toolsOwn: msg("Each tool's own"),
    tempo: msg("Usual tempo"),
    tempoCustom: msg("Start at…"),
    tempoBpm: msg("Tempo in BPM"),
    clef: msg("Clef"),
    clefs: { treble: msg("Treble"), bass: msg("Bass") },
    sound: msg("Sound"),
    sounds: {
      piano: msg("Piano"),
      "electric-piano": msg("Electric piano"),
      organ: msg("Organ"),
      "nylon-guitar": msg("Nylon guitar"),
      strings: msg("Strings"),
      violin: msg("Violin"),
      flute: msg("Flute"),
      "alto-sax": msg("Alto sax"),
    } satisfies Record<(typeof PREFERRED_SOUNDS)[number], string>,
    timer: msg("Routine timer"),
    timerModes: {
      "count-down": msg("Counts down to zero"),
      "count-up": msg("Counts up"),
    },
  },

  ai: {
    title: msg("AI"),
    noAi: msg(
      "**No AI.** Hide every AI feature: building and changing tools with AI, lesson cleanup and the practice planner. Templates, your tools, routines, the calendar, lessons and the community all keep working, and you can still edit a tool's code by hand. Nothing is sent to an AI provider while this is on.",
    ),
    applies: msg(
      "Applies to your next build, change or AI request. Nothing already built changes.",
    ),
    freeModels: msg(
      "Free AI is once per account and uses its own models. It does not reset each month: once it is used up, your credits are used if you have any. The model, planner model and effort below apply when your key or credits pay.",
    ),
    instrument: msg("Your instrument"),
    instrumentPlaceholder: msg("e.g. guitar, alto sax, voice"),
    model: msg("Model"),
    plannerModel: msg("Planner model"),
    effort: msg("Effort"),
    aboutYou: msg("Tell the AI about yourself"),
    aboutYouPlaceholder: msg(
      "e.g. Intermediate player working on jazz standards. I read treble clef and prefer tab for guitar parts.",
    ),
    aboutYouNote: (left: number) =>
      t(
        "Added to every tool you build and every lesson you clean up. {left} characters left.",
        { left },
      ),
    key: msg("OpenRouter key"),
    ownKey: msg("Your own AI key"),
  },

  appearance: {
    title: msg("Appearance"),
    language: msg("Language"),
    /** "Automatic": the first of the browser's or phone's languages the app has, named in itself. */
    languageAuto: (language: string) =>
      t("Same as my device ({language})", { language }),
    theme: msg("Theme"),
    themes: {
      light: msg("Light"),
      dark: msg("Dark"),
      system: msg("Same as my device"),
    } satisfies Record<(typeof THEME_MODES)[number], string>,
    compact: msg("Compact templates (a list instead of cards)"),
    pageTips: msg(
      "Page tips (the ? in the page's corner: what the page is for and what it works with)",
    ),
    showHidden: (count: number) =>
      t("Show the {count} you hid again", { count }),
    guides: msg("[How Practice Lab fits together](/guides)"),
  },

  sounds: {
    title: msg("Instrument sounds"),
    intro: msg(
      "Which recording each instrument plays in every tool. Only the one you pick is downloaded, the first time a tool plays that instrument.",
    ),
    show: msg("Choose the sounds"),
    loading: msg("Loading the sounds…"),
    failed: msg(
      "The list of sounds couldn't be loaded. Check your connection, then close and open this list again.",
    ),
    byDefault: (label: string) => t("{label} (default)", { label }),
    hear: (name: string) => t("Hear the {name}", { name }),
  },

  timing: {
    title: msg("Timing measurements"),
    intro: msg(
      "How late each of your speakers and headphones plays. Practice Lab measures it by itself, with a few chirps. Kept on this device only.",
    ),
    empty: msg(
      "Nothing measured yet. It happens the first time a rhythm tool listens to you on headphones.",
    ),
    forget: msg("Forget"),
    forgetLabel: (name: string) => t("Forget the timing for {name}", { name }),
    reportIntro: msg(
      "If a Looper recording or its count-in sounds wrong, copy this report and send it to us. It has timings and which microphone was used, never sound or names.",
    ),
    reportCopy: msg("Copy the Looper sound report"),
    reportCopied: msg("Report copied. Paste it into a message."),
    reportFailed: msg("The report couldn't be copied. Try again."),
  },

  data: {
    title: msg("Your data"),
    myFilesTitle: msg("My files"),
    myFilesBodyApp: msg(
      "Everything you save, sorted into folders: takes, tool files, MIDI and score files, and backups. They're also in the Files app.",
    ),
    myFilesBody: msg(
      "Choose a folder on this device, and everything you save goes into it, sorted into folders: takes, tool files, MIDI and score files, and backups.",
    ),
    myFilesButton: msg("Open My files"),
    exportTitle: msg("Export everything"),
    exportBody: msg(
      "One JSON file with every tool and version, saved progress, lessons and their scores, YouTube videos and playlists, routines, practice history and settings.",
    ),
    exportButton: msg("Export"),
    exporting: msg("Exporting…"),
    exported: msg("Your export is downloading."),
    exportedToFiles: msg("Your export is in My files, in Backups."),
    exportedTooBig: (why: string) =>
      t(
        "The export is saved, but Import wouldn't take it back, so don't delete anything because of it. {why}",
        { why },
      ),
    filesTitle: msg("Download your files"),
    filesBody: (count: number, size: string) =>
      tn(
        count,
        "The file Practice Lab keeps in this browser, which the export can't hold ({size}): files tools kept, takes and lesson recordings, as one zip. Import doesn't read the zip back; keep it as a copy.",
        "The {count} files Practice Lab keeps in this browser, which the export can't hold ({size}): files tools kept, takes and lesson recordings, as one zip. Import doesn't read the zip back; keep it as a copy.",
        { size },
      ),
    filesButton: msg("Download files (.zip)"),
    zipping: msg("Gathering your files…"),
    zipped: msg("Your files are downloading."),
    zippedToFiles: msg("Your files are in My files, in Backups."),
    importTitle: msg("Import an export"),
    importBody: msg(
      "Adds what's in the file, except its settings. Tools whose id you already use come in as copies; lessons and routines you already have are skipped.",
    ),
    importButton: msg("Import file"),
    reading: msg("Reading the file…"),
    imported: (n: {
      tools: number;
      lessons: number;
      routines: number;
      sessions: number;
      weeks: number;
      videos: number;
      playlists: number;
      setups: number;
      skipped: number;
    }) =>
      t(
        n.skipped
          ? "Imported {list} ({skipped} already here, skipped)."
          : "Imported {list}.",
        {
          skipped: n.skipped,
          list: listed([
            COUNTED.tools(n.tools),
            COUNTED.lessons(n.lessons),
            COUNTED.routines(n.routines),
            COUNTED.sessions(n.sessions),
            COUNTED.weeks(n.weeks),
            COUNTED.videos(n.videos),
            COUNTED.playlists(n.playlists),
            COUNTED.setups(n.setups),
          ]),
        },
      ),
    clearTitle: msg("Clear this device"),
    clearBody: msg(
      "Removes what this browser kept from before you signed in (after moving it into your account, you won't need it), and the songs you separated in Song Studio.",
    ),
    clearButton: msg("Clear device data"),
    clearConfirm: {
      title: msg("Clear this device?"),
      body: (n: {
        tools: number;
        lessons: number;
        routines: number;
        videos: number;
        playlists: number;
        passages: number;
      }) =>
        t(
          "This removes {list}, kept by this browser from before you signed in. The practice history, calendar, saved scores, and your tools' setups and progress from then go too. It can't be undone.",
          {
            list: listed([
              COUNTED.tools(n.tools),
              COUNTED.lessons(n.lessons),
              COUNTED.routines(n.routines),
              COUNTED.passages(n.passages),
              COUNTED.videos(n.videos),
              COUNTED.playlists(n.playlists),
            ]),
          },
        ),
      action: msg("Clear device data"),
    },
    /** Beside it: the separated songs that go, and those whose result still waits, which stay. */
    clearSongs: (going: number, waiting: number, size: string) => [
      ...(going
        ? [
            tn(
              going,
              "{count} separated song ({size}) goes too, whenever you separated it. To hear its parts again, it has to be separated again.",
              "{count} separated songs ({size}) go too, whenever you separated them. To hear their parts again, they have to be separated again.",
              { size },
            ),
          ]
        : []),
      ...(waiting
        ? [
            tn(
              waiting,
              "{count} separated song stays: its result is waiting for you.",
              "{count} separated songs stay: their results are waiting for you.",
            ),
          ]
        : []),
    ],
    clearing: msg("Clearing…"),
    cleared: msg("Cleared this device."),
  },

  danger: {
    title: msg("Delete"),
    intro: msg(
      "These can't be undone. Each one asks first and says exactly what goes.",
    ),
    bulkTitle: msg("Delete in bulk"),
    bulkBody: msg("Clear one area and keep the rest."),
    bulk: {
      tools: {
        what: msg(
          "all your tools and setups, and what every tool saved or kept for you (built-in tools too)",
        ),
        published: msg("Any tools you published leave the Community too."),
        files: msg(
          "The export doesn't hold the files tools kept: “Download your files” does.",
        ),
        action: msg("Delete all tools"),
      },
      lessons: {
        what: msg("all your lessons and their scores"),
        action: msg("Delete all lessons"),
      },
      routines: {
        what: msg("all your routines, practice history and calendar"),
        shared: msg(
          "Links you shared with students stop working, and the recaps sent back are deleted.",
        ),
        action: msg("Delete all routines"),
      },
    },
    confirmBulk: (what: string, guest: boolean) =>
      guest
        ? t(
            "This deletes {what} from this browser. It can't be undone. Export first if you might want it back.",
            { what },
          )
        : t(
            "This deletes {what} from your account on every device. It can't be undone. Export first if you might want it back.",
            { what },
          ),
    deleting: msg("Deleting…"),
    deleted: (what: string) => t("Deleted {what}.", { what }),
    accountTitle: msg("Delete your account"),
    accountBody: msg(
      "Removes the account and everything in it. Tools you published to the Community stay up, without your name.",
    ),
    accountButton: msg("Delete account…"),
    accountConfirm: {
      title: msg("Delete your account?"),
      intro: msg("This deletes your account and everything in it:"),
      items: (n: {
        tools: number;
        lessons: number;
        routines: number;
        sessions: number;
        videos: number;
        playlists: number;
      }) => [
        tn(
          n.tools,
          "{count} tool with all its versions and saved progress",
          "{count} tools with all their versions and saved progress",
        ),
        listed([
          COUNTED.lessons(n.lessons),
          COUNTED.routines(n.routines),
          COUNTED.sessions(n.sessions),
        ]),
        listed([COUNTED.videos(n.videos), COUNTED.playlists(n.playlists)]),
        t(
          "Your settings, and the ratings and reviews you wrote in the Community",
        ),
        t(
          "Routines you shared with students (their links stop working) and the recaps sent back",
        ),
        t("Recaps you sent to a teacher, and live lessons you hosted"),
        t("Your public profile and posts, with the comments on them"),
      ],
      after: [
        msg(
          "Tools you published to the Community stay up, shown as by a “Former member”: your name and account are taken off them. To take a tool down, unpublish it before you delete your account.",
        ),
        msg(
          "Comments you wrote on other people's posts stay, shown as by a “Deleted user”.",
        ),
        msg(
          "Google may ask you to sign in again first. Nothing is deleted until you do.",
        ),
        msg(
          "It can't be undone. Your OpenRouter key stays in this browser until you remove it.",
        ),
        msg(
          "Any unused credits you bought are refunded to the card you paid with.",
        ),
      ],
      /** The app's version: either sign-in may ask again, no OpenRouter key, and no credit or purchase wording (App Review 3.1.1). */
      afterApp: [
        msg(
          "Tools you published to the Community stay up, shown as by a “Former member”: your name and account are taken off them. To take a tool down, unpublish it before you delete your account.",
        ),
        msg(
          "Comments you wrote on other people's posts stay, shown as by a “Deleted user”.",
        ),
        msg(
          "You'll be asked to sign in again first. Nothing is deleted until you do.",
        ),
        msg("It can't be undone."),
      ],
      /** Only when there are some. */
      songsStay: msg(
        "The songs you separated in Song Studio stay on this device. To delete them, use Separated songs in Settings, before or after.",
      ),
      action: msg("Delete my account"),
      typeToConfirm: msg("DELETE"),
    },
    deletingAccount: msg("Deleting your account…"),
    accountDeleted: msg("Your account was deleted."),
  },

  billingLink: {
    title: msg("Plan & billing"),
    body: msg("Your plan, credits, purchases and refunds"),
  },
  failed: (message: string) =>
    t("Something went wrong: {message}", { message }),
  /** The app's build line in About: "Build 1f1bfc49, 9 Dec 2026, 10:40". */
  appBuild: (commit: string, builtAt: string) => {
    const when = builtAt ? new Date(builtAt) : null;
    return when && !Number.isNaN(when.getTime())
      ? t("Build {commit}, {date}", {
          commit,
          date: when.toLocaleString(intlLocale(), {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
        })
      : t("Build {commit}", { commit });
  },
} as const;
