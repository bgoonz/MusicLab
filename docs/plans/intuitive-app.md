# Intuitive app: one way to do each thing

Status: **planned 17 December 2026** (Claude Fable 5.2), nothing built. Bryan said
yes to all [five decisions](#decisions-for-bryan) the same day, so nothing waits on him except seeing U4 before it is merged.

Bryan asked for an investigation of the whole app's usability, following principles like Apple's, so that it has
less friction and is "intuitive in a standardized way". This is the result and the work list.

**For the orchestrator:** hand out [the work packages](#work-packages) in the [order given](#order-and-clashes), each on the
model in [Who builds what](#who-builds-what). Each is one branch and one session.

## The finding

The app has a standard for how things look ([design system](../design-system.md)) and none for how they behave. Each
page and tool was made sensibly on its own, so a musician learns every screen again. Three examples:

- Starting and stopping works 13 different ways across 26 tools.
- The command that changes a tool is called "Customize", "Customize with AI", "Change with AI" or "Edit", by page.
- A tool runs at four kinds of address, and each puts different buttons around it.

So the main work is not a redesign. It is to write the behaviour down once, build it into the shared parts, and
move every page and tool onto them.

**What already works, and must stay:** on phones the tool comes first and Start was visible without scrolling in the
tools opened by hand; no page overflows sideways at 375 or 1280 px; no pop-up met a first-time visitor; most Start
buttons turn into Stop without moving; a wrong answer waits for Next outside timed challenges; deleted tools can be
restored for 30 days.

## Findings, ranked by how much they get in the way

**Checked** = seen on the live site or read in the code by the author. **Reported** = from a subagent's read only:
confirm it before building on it. Details: [evidence](../archive/usability-2026-12-17-evidence/README.md).

| # | What a musician meets | Principle it breaks | Trust | Package |
| --- | --- | --- | --- | --- |
| 1 | **Home sells something hidden.** It leads with "Lesson → tools → routine → calendar"; Lessons and Calendar are off by default. There is no metronome or tuner on the first screen. Decided otherwise on 11 December ([decision 3](professional-tool.md#decisions-for-bryan)), not built. | Show the main thing first; promise only what is there | Checked | U4 |
| 2 | **Start, stop and settings differ per tool.** Text Start, round Play, "Start listening", "Listen", Start that turns into Next. Extra settings are "Advanced" in 21 tools, "Settings" or "Practice options" in others, and all become "Settings" on phones. | Consistency | Partly: 6 tools seen, 21 "Advanced" counted | U3 |
| 3 | **On desktop the page competes with the tool.** "Customize" is as bright as Play. Title, three-line description, badges and a help strip put the tool 293 to 444 px down an 800 px window; Play is off-screen in Fretboard Shapes, Theory Calculator and Play It as Written. The round "?" covers the corner of Export. | One primary action; content first | Checked | U1, U2 |
| 4 | **One tool, four page layouts.** `/t/:id`, `/templates/:file`, `/practice/:slug`, `/community/:id` have different buttons. A template opened one way has Share and no Export; the other way, Export and no Share. | Same thing, same place | Reported; two layouts seen | U2 |
| 5 | **Routines have no visible home.** A saved routine is reached only from Calendar (hidden) or a lesson (hidden). Three tools in a routine takes about 15 clicks from a fresh start. | Features are findable | Links checked, count reported | U4 |
| 6 | **You can't keep a template.** A community tool is added to the library in one click. A template is kept only by changing it first. | Direct, predictable actions | Reported | U2 |
| 7 | **Nothing says "carry on".** No list of what you used last. "Practiced just now" appears on a tool you only opened, even one that failed to load. | Honest feedback; pick up where you left off | Checked | U1, U4 |
| 8 | **Removing is safe in one place and final in others.** Tools can be restored. A routine's drill goes at once and the routine saves itself. Code typed in the Workshop is lost on leaving without a warning. | Forgiveness: undo, no lost work | Checked | U5 |
| 9 | **Settings opens on unfinished features.** Beta comes first. Two model menus have 385 entries each, with prices per million tokens; 18 entries show "$-1000000". | Progressive disclosure; plain words | Checked | U1, U6 |
| 10 | **Words change by page.** Library, Your tools and "my library"; Templates, built-in, ready-made and free tools; about 8 ways each to say right and wrong; "Practise" and "practice". | One word per thing | Partly checked | U0, U3, U4, U6 |
| 11 | **Publishing has three forms.** The card menu publishes with no category or instrument; the tool page and Community ask for them. | Same thing, same way | Card and panel checked | U2 |
| 12 | **Keys differ.** Space starts, taps, records or counts a clean repeat. | Consistency | Reported | U3 |

Left out because others own them: loading, failure and not-found states (pass 3 B1, merged 17 December), touch target and text
sizes (pass 3 F1; the [measurements](../archive/usability-2026-12-17-evidence/page-measurements.md) list the worst:
Chord-Change Minute's 13 px frets and Tab Riff's 10 px text), speed, and untranslated pages
([website localization](../resume/website-localization.md)).

## The behaviour standard

U0 moves this into `docs/interaction-standard.md`, which then owns it. It is drawn from Apple's Human Interface
Guidelines (clarity, consistency, feedback, direct manipulation, forgiveness), applied to a practice tool. It
replaces the [friction review's eight rules](friction-review.md#the-rules-were-designing-to) and keeps their content.

### Every page

1. **One bright button**, and it does the thing the page is for. On a tool page that is the tool's own Start, so the
   page around it has none.
2. **The thing comes before words about it.** One line of description at most above a tool; the rest is under
   "How to practice".
3. **The same command has the same name, icon and place everywhere.** Less-used commands are in one "⋯" menu, in a
   fixed order, with Delete last and apart.
4. **Say what is true.** "Practiced" means practice was recorded; "Opened" means opened. Never promise a hidden feature.
5. **Undo, don't ask.** Removing something small happens at once with an Undo message. Ask first only when it can't be
   brought back, and name what will go.
6. **Save by itself and say so** ("Saved"). Where a person must press Save, leaving with unsaved work asks.
7. **Ask at the moment of need**: microphone, sign-in and files never before the button that needs them.
8. **Every overlay closes the same ways**: Escape, outside click or tap, and a visible Close. A dialog with unsaved
   typing doesn't close on an outside click.

### Every tool, top to bottom

| Place | Rule |
| --- | --- |
| Mode switch | First, if there is one. Segmented control; never a menu. |
| Start | One button, the only bright one, visible on arrival at 1280x800 and 375x812. **Play ▸ / Stop ■** when the app makes the music; **Start / Stop** when the musician is tested or listened to; **Record / Stop** only when a recording is kept. It becomes Stop in the same spot. It never becomes Next. |
| Next | A separate button, shown after an answer. A wrong answer waits for it. |
| Tempo | The shared tempo control, beside Start. |
| Content | Staff, fretboard, chart, pads. Nothing moves when Start is pressed. |
| Quick settings | Three at most on screen: the ones changed between two goes. |
| Settings | Everything else, in one closed section named **Settings**, the same word the phone button already uses. No "Advanced", "Options" or "Practice options". Meters and mixing live here (Bryan, 10 December). |
| Progress | One row (Score, Streak, Best), then one closed section named **Your progress**. |

- **Answers:** "Correct" and "Not quite. It's X." A finished run ends with the result, then "Again".
- **Keys:** Space is Start/Stop; Enter is Next. Tapping tools may use Space to tap while running, since the hands
  are busy; Escape then stops. Looper keeps Space as its pedal. Every tool lists its keys in the "?" overlay.
- **Microphone:** asked for by Start or by choosing the mic as input, with one shared message when refused.
- **Start works with nothing changed**: it makes sound, or asks the first question.

Tools with nothing to start (Staff Paper, Theory Calculator, Staff Writer) skip Start and keep the rest. A tool that needs
something different says why in a comment, and the test lists it as an exception.

### Words

| Say | For | Not |
| --- | --- | --- |
| Tool | Anything you practise with | drill, exercise, practice page (except for a step inside a routine: "step") |
| Your tools | Tools you made or kept | my library, your library |
| Open | Go to a tool | Use, Try, Run |
| Customize | Change a tool, with AI or by hand | Edit, Change with AI, Customize with AI (D3) |
| Add to your tools | Keep a template or community tool | Add a copy to my library |
| Share | Send a link, with or without your settings | Link with settings, Copy link |
| Publish | Put it in Community | Share to community |
| Delete / Remove | Gone / taken out of a list, still exists | either for the other |

## Work packages

Sizes: S is one sitting, M a few, L its own plan of commits. "Done" includes tests, updated feature docs and the
five languages for every new or changed string.

### U0. Write the standard down, and test it (S, start now)

- Create `docs/interaction-standard.md` from the section above; link it from the design system, `docs/README.md` and the
  SDK's `REFERENCE.md`, so **tools built by AI follow it too** (that needs a Worker deploy).
- Add a template test for what can be read from the file: the Settings name, banned labels, one transport. Start with
  today's offenders listed as exceptions; the list may only shrink, and U3 empties it.
- Done when the test passes, and adding a section called "Advanced" to a clean template fails it.

### U1. Quick fixes (S, start once B1 is live)

1. Tool page: Customize becomes a quiet button, on every page that shows it.
2. The "?" no longer covers Export at any width (give it its own space, not a float over the row).
3. `priceLabel` in `workshop/ModelGuide.tsx` shows nothing for a negative price.
4. "Practiced {when}" reads the practice record ([practice time](../features/practice-time.md)). Without one, the card
   says "Opened {when}", and only once the tool has loaded.
5. Settings order: Account, Practice, Appearance, AI, Timing, Your data, Beta features, Delete. Add Timing to the
   side list. `/settings#beta` still lands.

Files: `tool/ToolPage.tsx`, `library/PracticePage.tsx`, `workshop/ModelGuide.tsx`, `library/` cards, `app/SettingsPage.tsx`, the
"?" in `app/PageTip.tsx`. Done when each has a test and desktop and phone screenshots are in the log.

### U2. One tool page (L, after U1)

One component draws the frame around a tool for all four addresses; the address decides only which commands apply.

- **Bar, always in this order:** back, name, Settings, Reset, Full screen, Share, ⋯. Phones keep today's icon bar.
- **⋯ menu, in this order, leaving out what doesn't apply:** Customize, Add to your tools, Publish, Export, Open tuner,
  About this tool, Report, Block, Delete.
- **Share** opens one panel: the link, and a "with my settings" switch. It takes over "Link with settings".
- **Add to your tools** works on a template without changing it first.
- **Publish** is one form everywhere, the tool page's; the card menu and the Community page open it.
- Description and permission badges move under the tool, with "How to practice". Keep the text in the page: search
  engines read it. Addresses, titles and structured data stay as they are.
- Done when: the tool starts at or above y = 200 at 1280x800; one test walks all four addresses and finds the same
  bar; no scrollbar inside the tool at 1280x800 for the daily five; the search-page tests still pass.
- Watch: layout shift must stay under 0.1 ([E1](layout-shift-e1.md)). The iPhone app's "About this tool" sheet uses the
  same menu; nothing in host↔sandbox messages may be removed (1.0 (29) can't update).

### U3. Shared tool parts, then every tool (L, two stages)

**Stage A, SDK (Opus).** Add shared parts for what tools write by hand today: the Settings section (21 tools), the
mode switch (16), the progress row (7), and a Start button with words as well as the icon (10 hand-written). Extend
`lab-play-button` rather than adding a second one. Put the answer wording and Space/Enter handling in the SDK. Old
elements and names keep working: saved and published tools use them. One SDK release, then the AI builder's
reference.

**Stage B, the tools.** Opus does the daily five (Standard Metronome, Tuner and Drone, Chord Play-Along, Loop a
Passage, Looper Pedal), the three [signatures](professional-tool.md#five-rules-that-shape-the-work) (Timing Trainer, Play It
as Written, Tab Riff Trainer) and Ear Trainer, which is the pattern for quizzes. Then Sonnet subagents move the rest, about four at a time, and Opus reviews each
diff. Song Studio and Loop a Passage wait for the Song Studio 2 session.

- Ear Trainer and Sing-Back: Start and Next become two buttons. Fretboard Shapes, Theory Calculator and Play It as
  Written: Start moves into the first screen; Fretboard Shapes' twelve interval boxes go into Settings.
- Done when U0's exception list is empty but for named, explained cases; pressing Start moves nothing by more than 4 px;
  each tool's own tests pass; the listening bench hasn't changed.
- This delivers items 2.2 and 2.3 of the [professional tool plan](professional-tool.md#phase-2-finish-and-speed) and goes
  with 2.1 (the frame wave). Do not start those separately.

### U4. Home that starts practice (M)

This is item 2.6 of the professional tool plan, [home page simplification](home-page-simplification.md) and pass 3's G1,
done once. Top to bottom:

1. **Continue** (only once there is something): the last four tools practiced, newest first, one press to open.
2. **Start practicing**: the daily five as large cards. Standard Metronome is the bright one for a first visit.
3. **Your routines**, with "New routine" (D2). A step is added from a list where several tools can be ticked at once.
4. **Your tools.**
5. **Build your own**: one line and the box, with "Add a picture" and "Paste lesson notes" under it. Show lesson notes
   only where Lessons is on.

The lesson story moves to its guide; the page title changes to match. Follow the home plan's inventory so nothing is
lost. Done when a first visit reaches the metronome's Start in one press, a return visit reaches yesterday's tool in
one, and a three-tool routine takes seven presses or fewer.
Build it on its own branch and show Bryan before it is merged.

### U5. Forgiveness (M, after U2)

- One **Undo message** component (bottom of the screen, about 8 seconds, stays while focused, read out by screen
  readers). Use it for: a routine's step, a calendar slot, a marker, a review, deleting a tool (its confirm goes; Recently
  deleted stays), and clearing a loop or layer inside tools where the sound can still be brought back.
- Keep the question for: deleting an account, bulk delete, publishing, and Reset, which can't be undone.
- "Discard" after a routine asks, since it throws away a finished session.
- Workshop code and any form with a Save button warn before leaving with changes.
- Replace the last browser pop-ups (`library/files.ts:37`, `services/download.ts:61`, `audio/AudioPracticePage.tsx:401`).
- Done when a test removes and restores each item.

### U6. Plain AI settings (S to M)

- **Auto** is the choice, with the short recommended list behind "Choose a model". The full list appears only with the
  person's own key, with a search box. No prices for anyone using free builds or credits.
- The key, planner model and effort go in one closed "Your own AI key" section.
- Same picker in the Workshop's Options and the planner.

### U7. Keep it that way (S, last)

Turn the [measuring script](../archive/usability-2026-12-17-evidence/README.md) into a test: one bright button per page, Start
on the first screen, nothing moves on Start, the tool's top edge under its limit. Correct its known mistakes first (it
guesses the Start button; use the shared part from U3). Run it with the browser tests.

## Who builds what

Bryan, 17 December: build this with something cheaper than Fable. **No Fable for any package.**

| Package | Model | Why |
| --- | --- | --- |
| U0, U2, U3 stage A, U4 | Opus 5.5 | They set the pattern everything else copies: the standard, the page frame, the SDK parts saved tools depend on, the home page |
| U3 stage B, daily five, signatures and Ear Trainer | Opus 5.5 | The most used tools, with audio timing at stake |
| U3 stage B, the other tools | Sonnet 5.5 | Copies a finished pattern; U0's test can reject it |
| U1, U5, U6, U7 | Sonnet 5.5 | Small or fully described, with a test for each item |

Opus 5.5 reviews every Sonnet branch before it ships ([roles](../rules.md#starting-and-finishing)). If a Sonnet session fails the
same check twice, move that package to Opus rather than trying again.

## Order and clashes

| Step | Runs | Why |
| --- | --- | --- |
| 1 | U0 | No clash with the files claimed on 17 December |
| 2 | U3 stage A | Its new files are free; `packages/sdk/src/index.ts` is held by Song Studio 2, so agree the moment with that session |
| 3 | U1, beside U0 | B1 (load-fail-act) merged on 17 December as `0a1d433e`; check its claims on the page files are gone |
| 4 | U2 and U3 stage B side by side | Different files: the page around tools, and the tools |
| 5 | U4, U5, U6 | U5 after U2 (both touch the tool page) |
| 6 | U7 | Needs U2 and U3 |

Pass 3's F2 (one vocabulary) is covered by U0, U3 and the Words table. B1 and F1 stay as they are.

## Decisions for Bryan

**Answered 17 December: yes to all five**, as recommended.

- **D1. Names in the menu.** Today: Library, Community, Templates. Recommended: **Practice** (home), **Tools** (was
  Templates), **Community**. "Template" is a builder's word, and home is where you practice. Addresses don't change.
- **D2. Routines on the home page for everyone**, while Calendar stays in Beta. Recommended: yes. Today routines can't be
  found without turning Calendar on.
- **D3. One label for changing a tool.** Recommended: **Customize** everywhere, with or without AI.
- **D4. Deleting a tool without a question**, with Undo and 30 days in Recently deleted. Recommended: yes.
- **D5. Hide the long model list and its prices** unless someone uses their own key. Recommended: yes.

Spelling (US or UK) is still open as pass 3's D5. Until then, follow the US spelling most of the app uses.

## How we will know it worked

| Measure | Today | Target |
| --- | --- | --- |
| Presses from home to the metronome running | 3 | 2 |
| Presses to reopen yesterday's tool | No list of recent tools | 1 |
| Tool's top edge, desktop | 293 to 444 px | 200 px or less |
| Start and stop patterns | 13 | 3, plus named exceptions |
| Names for the extra settings | 4 or more | 1 |
| Presses for a three-tool routine | About 15 | 7 or fewer |

Numbers don't show whether it feels obvious. After U4, use the five players of the professional tool plan's circle
([decision 8](professional-tool.md#decisions-for-bryan)): give each five jobs with no help (start a metronome at 90, tune a
string, find yesterday's tool, make a two-step routine, change a tool) and note where they stop. Bryan runs that.

## Not checked

- Signed-in pages, the iPhone app, real phones, Safari and Firefox. Everything was seen signed out, in Chromium.
- Admin, live lessons, and lessons beyond their labels.
- No musician was watched. The ranking is a judgement from principles and measurements, not from user data.
- Whether Reset clears the account's progress or only this device's, as its message says. U5 should find out first.
- Step counts come from reading the code, not from timing people.
