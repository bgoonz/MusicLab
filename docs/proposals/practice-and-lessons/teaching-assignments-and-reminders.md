# Assignments, lesson context and reminders

Researched 29 December 2026. Nothing built. The code was read on `claude/open-questions-research` (`02684f38`),
not run. It covers rows 4, 6, 7, 12 and 22 of the [ranked list](../README.md#ranked). Student privacy law and
pricing are covered elsewhere; this file only says what each design would store and where.

Labels: **Checked** means I read the code or the source page. **Reported** means someone else says so.
**Estimate** means my own working, shown.

## Short answer

1. **Repair the loop that exists.** Teachers can already send a routine and get a recap back, but the code loses
   links, hides failures and stops at a sign-in. About a week of work, no new storage.
2. **Then make a link carry the goal, and let a student without an account send a result** through the phone's
   own share sheet, as text. Nothing is stored on our side.
3. **Then let the student attach one take to that same message.** The recording goes by text or email, not
   through us. This gives most of what a take inbox would, with no hosting, deletion or moderation work.
4. **Show the lesson beside each drill** in the routine player. Leave the AI out of the first version.
5. **Host takes on our server only if teachers ask for an inbox** after using steps 2 and 3.
6. **Do not build rosters, due dates and grading now.** The [professional tool plan](../../plans/product/professional-tool.md#what-waits)
   already parks them, and free or cheap products cover them.
7. **Do not build push or email reminders now.** Bryan did not choose a reminder on 11 December, and the plan says to
   ask again once locked-screen sound is out. That has not reached the public app yet, as far as the repo shows.

## Decisions for Bryan

| ID | Question | Recommendation | Cost and effort |
| --- | --- | --- | --- |
| TE1 | Repair today's share and recap loop before adding anything? | **Yes** | No money. M (about a week) |
| TE2 | Let students answer without an account, by sending plain text through their phone's share sheet? The text is not signed, so a student could edit it. | **Yes.** Teachers know their students; keep the signed code for signed-in students | No money. S to M |
| TE3 | Student recordings: (a) sent phone to phone through the share sheet, or (b) kept on our server? | **(a) now.** (b) only if the test in step 6 passes | (a) S to M. (b) M to L, and Cloudflare R2 needs a payment method |
| TE4 | Reminders, a **fresh question** because you did not choose them on 11 December: once iOS 1.0.2 is public, offer one daily reminder, off by default, made on the phone itself? | **Wait, then yes only if** two of your five testers ask for one | No running cost. S to M, plus a new iPhone build |

## What exists today

All **Checked** in code.

| Part | Where | State |
| --- | --- | --- |
| A tool link with settings | [SettingsLink.tsx](../../../apps/web/src/tool/settings/SettingsLink.tsx), [settings-link.ts](../../../apps/web/src/tool/settings/settings-link.ts) | Built. No account at either end. Carries settings only: no goal, minutes or note |
| A shared routine or one drill at `/shared/:id` | [SharePanel.tsx](../../../apps/web/src/practice/SharePanel.tsx), [shared-routines.ts](../../../apps/web/src/services/practice/routines/shared-routines.ts) | Built. Teacher signs in; a guest student can add and play a copy |
| Recap sent back | [PlayRoutinePage.tsx](../../../apps/web/src/practice/PlayRoutinePage.tsx), [firestore.rules](../../../firestore.rules) | Built. Student must sign in and tick a box, off by default |
| Signed completion code | [codes.ts](../../../apps/worker/src/teaching/codes.ts), [completion-codes.ts](../../../apps/web/src/services/practice/routines/completion-codes.ts) | Built; needs sign-in. The secret was set on [16 December](../../archive/completed-owner-tasks-2026-12-16.md#a9) |
| Named setups | [setups.ts](../../../apps/web/src/services/tools/setups.ts), [feature note](../../features/tools/setups.md) | Built and private. Sharing one is not built |
| Takes | [tool-takes.ts](../../../apps/web/src/services/recordings/tool-takes.ts) | On the student's device only: 10 minutes, 25 MB and 60 takes at most. Four of 26 templates ask to record |
| Routines on the Library home | [HomeSections.tsx](../../../apps/web/src/library/home/HomeSections.tsx) | Built for everyone since 17 December. Calendar and Lessons are still Beta |
| Calendar file | [calendar-ics.ts](../../../apps/web/src/services/practice/calendar/calendar-ics.ts), [AddToCalendar.tsx](../../../apps/web/src/calendar/AddToCalendar.tsx) | Built; four weeks, no alert inside, only on the Beta Calendar |
| Due dates, rosters, grades, notifications, web push | None | Not in code |

Browser tests cover one missing `/shared/` link ([b1-load-fail](../../../tests/e2e/tool-page/b1-load-fail.spec.ts)). I found none that
shares a routine, plays it as a student and reads the recap. The parts have unit tests.

## 1. What a teacher does today, and where it breaks

**The short way: one tool.** Open a tool, press **Share**, turn on **With my settings**, copy the link, and type the
goal in a separate text message. The student opens it with no account.

- **"With my settings" does not use the teacher's current settings.** It fills the form with the tool's defaults,
  unless the page itself was opened from a settings link (`shared ?? resolveSettings(list)`). A teacher who
  set 63 BPM and trusts the label sends the default tempo. This is the most harmful break for assignments.
- Nothing comes back, and nothing says what to do with the tool.

**The long way: a routine.**

1. Library › New routine, tick tools, set minutes, goal and settings for each drill.
2. Sign in. **Share with a student…**, write a note, choose the whole routine or one drill, create the link, send it.
3. The student opens `/shared/:id`, presses **Add to my routines**, lands in the *editor*, then presses **Start**.
4. The recap appears. A signed-in student may tick "Send this recap", then must press **Save and finish**.
5. The teacher must remember to open the same `/shared/:id` page. Nothing tells them a recap arrived.

| Break | Why (Checked) | Repair |
| --- | --- | --- |
| **A one-drill link gets lost.** | `shareOf` looks only for the whole routine's id. One-drill links use `<routine>--<drill>`, so after leaving the page no screen leads back to that link, its recaps or its Stop button | List every link made from this routine. **Mostly built 30 December** on `claude/teacher-links`: the panel finds each current drill's link. Still lost: the link of a drill since taken out of the routine |
| **A one-drill link can turn into the whole routine.** | After sharing one drill, the panel keeps that link as "the" link. Choosing the whole routine and pressing Update writes the routine over it | Keep the two kinds of link apart. **Built 30 December** on `claude/teacher-links` |
| **A recap can fail silently.** | `sendRecap(...).catch(() => {})`, then the page moves on. The student believes it was sent | Say "Sent" or "Not sent, try again". **"Not sent" built 30 December** on `claude/teacher-links` |
| **A guest hits a wall at the end.** | Both the recap and the code need an account | TE2: send the result as text |
| **An updated assignment does not reach anyone who already added it.** | The student has a copy. The panel says only "Update the shared copy" | Say so in the panel; adding again makes a second copy |
| **A drill can disappear.** | If a Community tool was unpublished, `importShared` skips that drill without a word | Name the missing drill |
| **A teacher's own tool must be public.** | Unpublished tools stop the share | Keep for now; test whether it matters |

The unmerged branch `claude/bug-hunt-wide-e9730c` changes how the recap is saved offline but still hides a failure.
`claude/security-accounts-mac-419cf4` adds deletion of sent recaps with the student's account. Both change the same
files, so land them first.

## 2. The smallest useful assignment loop

Assumptions for the money, all **Estimate**: one two-minute take a week, recorded at 96 kbit/s, is about 1.44 MB.
Kept 30 days, that is about 4.3 takes or 6.2 MB per student at any moment. A 5 MB cap makes the worst case 21.5 MB.

| | (a) Link, goal and result | (b) Plus one take and a note | (c) Rosters, due dates, grades |
| --- | --- | --- | --- |
| **Exists** | Most of it; see section 1 | Takes on the device; no upload | Nothing |
| **Student account** | Not needed after TE2 | Not needed | Needed, or a class code that acts like one |
| **Stored on our side** | Shared routine and signed-in recaps in Firestore, as now. Guest results: nothing | **Share-sheet form: nothing.** Hosted form: audio in R2 (Cloudflare's file storage); note, sizes and dates in D1 (our database) | Names, classes, work, grades and history, for a school year |
| **Storage cost per student a month** | $0 within free limits | Share sheet: $0. Hosted: $0.0001, worst case $0.0004 | About 52 MB for 36 kept takes: $0.001. The people-time costs far more |
| **Other bills** | None | Hosted: 10 GB is free, about 1,600 students at 6.2 MB. Uploads and plays are far below $0.001 | Probably Workers Paid ($5 a month) and a paid email plan ($20 a month) for notices |
| **Abuse** | Rude text in a note; faked scores | Hosted: strangers using us as file storage, unwanted recordings, copyrighted audio | All of that, plus wrong student in a class and disputes |
| **Deletion** | Stop sharing removes recaps | Share sheet: each person's own messages. Hosted: automatic after 30 days, plus both people can delete | Export, leavers, teacher changes, account closure |
| **Moderation** | Little; plain text, no public listing | Share sheet: none by us. Hosted: report, close link, staff process | A standing duty |
| **Effort** | S to M | Share sheet S to M; hosted M to L | L, and upkeep for good |

Prices, **Checked** 29 December 2026: R2 storage is $0.015 per GB a month and **rises to $0.0185** on 1 January 2027 for
new subscriptions, 15 March for existing ones. The table uses the new price. Downloads and deletes are free, and
10 GB is free each month ([R2 pricing](https://developers.cloudflare.com/r2/pricing/)). Firebase file storage is not set
up and would need the paid plan ([spend](../../spend.md)), so R2 fits better. I did not check whether R2 is on for the account.

### Recommendation: (a), then (b) through the share sheet

**What the link carries.** The existing settings, plus an optional goal (140 characters), minutes and a short note. Put
the text after `#` in the address, so browsers do not send it to the server. Show it as plain text under "From whoever sent
you this link". Do not make web addresses in it clickable: anyone can write such a link, so it must not look like
a message from Practice Lab.

**What comes back.** One button, **Send to my teacher**, opens the share sheet with text such as:

> Silent bars, 80 BPM. Goal: come back in time twice. 6 min today. 5 of 8 returns on time. My note: I rush in bar 2.

Only results the tool reports are included. Copy is the fallback. Nothing is uploaded or stored.

**With a take.** The browser's share function can pass audio files, but support varies, so test with `canShare()` and offer
a download otherwise ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share)). The iPhone app already has
a file share sheet ([save-file.ts](../../../apps/web/src/native/save-file.ts)). A take is WebM or MP4 depending on the browser;
whether a teacher's phone plays a WebM file inside a text message must be tried.

### The hosted version, if it is ever needed

- A signed-in teacher makes a one-use upload link per student and assignment. The student needs no account.
- One take per link; a new one replaces it. At most 3 minutes, 5 MB, and a 500-character note.
- Private bucket. Audio plays only through our Worker for that teacher; no public address and no listing.
- D1 holds the link's hash, the teacher's account id, note, size, dates and status. Ask for initials, not a name. The
  student's browser keeps a private delete key.
- R2 deletes files by age, usually within a day of the due time
  ([lifecycle rules](https://developers.cloudflare.com/r2/buckets/object-lifecycles/)). Block access at day 30
  in the Worker and do not rely on the clean-up for that.
- Caps: 40 open links per teacher and 8 GB in total, both checked before an upload. Also a report button, a "close this link"
  button and a staff off switch. Apple asks apps with user content for filtering, reporting, blocking and
  contact details ([guideline 1.2](https://developer.apple.com/app-store/review/guidelines/)), so start on the website only.

### Why not (c)

It competes on office work. Google Classroom is free, and My Music Staff charges $16.95 a month for unlimited students, with
assignments. What Practice Lab adds is an exercise set up for this student, and a link carries that into any of them.

## 3. How teachers do it now

| Product or habit | Praise | Complaints | Source and date |
| --- | --- | --- | --- |
| **Paper, sticky notes, text, email** | Seen on the music itself; keeps parents informed; easy to look up in the week | Apps are called a "hassle or distraction" for students without a charged device | [Musicnotes](https://www.musicnotes.com/blog/6-ways-piano-teachers-can-give-assignments-to-students), 17 Oct 2022 |
| **Tonara** (closed; Wikipedia says 8 Dec 2023) | Messages with student recordings; assignment delivery valued above time tracking | Forced a time on every assignment; stopped counting when the student switched apps; "Most of my students don't use Tonara at home" | [Leila Viss](https://www.leilaviss.com/blog/transition-from-tonara-to-practice-space), Sept–Oct 2023; [Piano Pantry 85](https://pianopantry.com/podcast/episode085/), about Sept 2023 |
| **Practice Space** | Assignments moved over; saved library; notes; works on any device | At the time: extra steps, slow video, no audio-only message. App Store: video failing, "streak freeze also doesn't work" | Leila Viss, as above; [App Store](https://apps.apple.com/us/app/practice-space/id1451645821), read 29 Dec 2026, 4.0 from 188 ratings |
| **Vivid Practice** | Few clicks during a lesson; no points or distractions | No laptop access for students then; audio recording "clunky" | [Piano Pantry 132](https://pianopantry.com/podcast/episode132/), undated, about autumn 2024 |
| **Google Classroom** | Free, easy to reach, links to other tools | None given | Piano Pantry 132, one teacher |
| **My Music Staff** | Scheduling and payroll; about half of one teacher's students began logging unasked | Hard move for auto-pay and the parent portal | Piano Pantry 85 and 132; [price](https://www.mymusicstaff.com/pricing/) read 29 Dec 2026 |
| **SmartMusic, now MakeMusic Cloud** | Saves listening time, says its maker | Forum posts, some old, report right notes marked wrong and harsh scores. I saw these only as search extracts | [Price](https://www.makemusic.com/pricing/): $39.99 a teacher, $13.99 a student a year, read 29 Dec 2026 |
| **Soundslice** | Students upload a performance; teacher comments; direct browser recording since 19 Aug 2025 | Each student needs an account and email | [Teacher plan](https://www.soundslice.com/teachers/), $20 a month for 100 students; [recording](https://www.soundslice.com/blog/293/introducing-private-performances-and-direct-audio-recording/) |

These are a few volunteers, mostly piano teachers, some on sites linked to a product. They show friction, not how common it
is. What to take from it: few clicks in the lesson; no new system for families; the message and recording matter more than
a minutes counter; report what the tool heard and let the teacher judge.

## 4. Lesson context inside a routine

The [6 December plan](../../plans/product/routine-editor-and-lesson-context.md) is right about the main gap and is still **not
started**. A drill does not know its lesson item, and the player shows only a goal cut to 300 characters. Corrections:

| The plan says | The code today | Change to the plan |
| --- | --- | --- |
| Store `lessonItemId`; keep a copy for deleted lessons | "Redo with AI" gives unfinished items **new ids** (`applyDigest` in [lessons.ts](../../../apps/web/src/services/lessons/lessons.ts)) | Always show the copy kept on the drill. Use the id only for a link back |
| Shared copies leave lesson context out unless ticked | `goal` already holds the item's title and first details, and **is shared**. New fields would stay out, because `toSharedDrills` copies named fields only | Show the teacher exactly what goes out. Do not promise that no lesson text is shared |
| Ask the AI for a 400-character passage per item | Not in the protocol, prompt or `PlanItem` | Leave out of version one. Details can already be 1,000 characters. If added later, drop any passage that is not found word for word in the notes |
| Link to the closest heading in the notes | [Notes.tsx](../../../apps/web/src/lessons/Notes.tsx) gives headings no address | Link to the lesson page |
| Editor clean-up, section 1 | Mostly still needed. Since then, removing a drill has Undo and adding uses a step picker | Keep it as a separate job. Remove no longer needs a menu for safety |
| (missing) | [Practice improvements, row 9](../../plans/product/practice-improvements.md#priorities-and-follow-ups) also asks to open the drill's score. Lesson scores live on one device | Later; show the link only where the score exists |
| (missing) | The wait was for routines to be easy to find. They now are, on Library; Lessons is still Beta | Row 4 can start, for Beta users first |

**Version one:** add an optional `lesson` object to a drill: lesson id, item id, lesson title, date, item title and details.
Fill it in `routineFromLesson`. Show a folding "From your lesson" panel in the player, and a Lesson button in full screen.
Old routines show the goal as before. No Worker or database-rule change: the routine rule checks the drill list and its
length, not each field, and 30 copies of about 1,200 characters fit easily.

## 5. Reminders

### Decisions already made

- 11 December: one daily reminder was recommended for the phone app. Bryan chose **locked-screen sound only**
  ([decision 6](../../plans/product/professional-tool.md#decisions-for-bryan)). The plan says "ask again once 3.5 is out".
- Locked-screen sound passed on TestFlight on 16 December (C17). The website's version file lists 1.0 as the latest public app,
  and 1.0.2 was still in review on 21 December. So the time to ask has not come.
- Streaks wait until the practice log has run for two weeks, and stay off unless Bryan wants them (task 3.6).
- The welcome email promises no more email "unless you ask". `docs/human-tasks.md` adds nothing else on practice reminders.

### Ways to do it

| Way | Needs | Money | Verdict |
| --- | --- | --- | --- |
| **On the phone (Capacitor local notifications)** | The plugin and a new app build. No server, no account, works offline | $0 | **First choice, if TE4 is yes** |
| **Calendar file** | Nothing new | $0 | Exists. Try adding an alert; calendars differ in what they honour |
| **Web push** | Service worker or the newer declarative form, keys, stored addresses, a schedule per time zone. Android and computers work in the browser | $0 at first. The free Worker allows 50 outgoing calls per run, so 50 reminders at a time | No. Weakest on iPhone |
| **Email (Resend, already used)** | Opt-in, unsubscribe link, stored time and zone, a more frequent schedule than today's once a day | Free limit is 100 a day and 3,000 a month, shared with welcome email: at most about 138 people at five a week, fewer if they share the same days. Then $20 a month | No for daily. A weekly summary may be worth a later test |

**iPhone web push.** WebKit's documentation offers push to web apps **added to the Home Screen**, and only after the person taps
something ([WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)). I searched Apple's
Safari 27.0 to 27.3 notes and found no change to that. Those are absent mentions, not a promise.

**When to ask on a phone.** iOS shows its question once. Apple says to ask in context, for instance after a person
schedules a first task, not on first launch
([Apple](https://developer.apple.com/documentation/usernotifications/asking-permission-to-use-notifications)). So: Settings ›
Practice reminder › pick a time and days › **Turn on** › the iOS question. If refused, keep the switch off and say where to
change it. Set `on` with weekday, hour and minute: seven weekly entries at most, far below iOS's 64
([Reported](https://developer.apple.com/forums/thread/811171)). Do not call `schedule()` early:
the plugin now asks for permission by itself ([Capacitor](https://capacitorjs.com/docs/apis/local-notifications)).

**A local reminder cannot see practice done on the website.** It might say "time to practice" to someone who already did.
Keep the words neutral ("Your practice time") and never mention a missed day.

### Do reminders and streaks help?

- **They can raise use.** In Peru, 60,000 pupils were assigned at random. Personalised reminders raised the share who
  used a maths site at least once by 3.8 percentage points, and streak messages by 2.8. Streaks raised weekly use more
  (9.4 against 6.9 points among those who connected). It lasted six weeks. Only streaks beat the control on a test,
  taken by about 1,500, and they did not beat the other messages
  ([Aulagnon and others, 2025](https://www.nber.org/papers/w34173); figures from the
  [2026 version](https://www.ipr.northwestern.edu/our-work/working-papers/2026/wp-26-05.html)). Children, maths, not music.
- **Generic reminders did least** there, but they also went out half as often, so wording is not proved to be the cause. The
  study saw no discouragement from streak messages.
- **Reminders may not build the habit.** A four-week study (CHI 2015) reported that reminders helped people repeat an action but hindered it
  becoming automatic, while tying it to an existing event helped
  ([Stawarz and others](https://discovery.ucl.ac.uk/id/eprint/1468224/), read as a search extract). "After dinner" beats 18:00.
- **A broken streak hurts.** Seven studies found that people shown a broken streak carried on less than those shown an
  unbroken one; being able to repair it softened that
  ([Silverman and Barasch, 2023](https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions)).

I found no controlled trial of reminders or streaks for music practice. So: "practiced 4 of the last 7 days" is a safer
display than a chain, and row 22 stays where the plan put it.

## Build plan

One order, a cheap test before each larger step. The teacher tests use the circle of five
([F15](../../human-tasks.md)), once Bryan has invited it. The wider teacher pilot stays deferred until he reopens it.

| Step | Work and files | Checks | Effort | Go or stop first |
| --- | --- | --- | --- | --- |
| **1. Honest settings link** | `tool/settings/SettingsLink.tsx`: rename the switch "Choose settings for the link" and say they start from the defaults. Filling in the teacher's current values needs a message from the tool; do not guess it from saved data | Unit test; `page-share.spec.ts` | S | None; it is a fault |
| **2. Repair sharing** | `SharePanel.tsx`, `shared-routines.ts`, `PlayRoutinePage.tsx`, `SharedRoutinePage.tsx`: the table in section 1. A new browser test shares, imports, plays and reads the recap on the emulators | Unit and new browser test | M | Land the two branches named above first |
| **3. Goal in the link, result by text** | New `tool/assignment-link.ts`; the three tool pages; a **Send to my teacher** button in the tool page and recap | Hostile text, long text, no share sheet, 375 px | S to M | **By hand first:** one or two teachers send today's link with the goal typed in a text. Go if at least one student replies and the teacher would do it again |
| **4. Attach a take** | A host-side recorder on the assignment page, since most templates cannot record; `services/sound/record-input.ts`, `download.ts`, `native/save-file.ts` | Unit test; two real phones | S to M | **By hand first:** a student sends a Voice Memo. Go if the teacher says hearing it changed the next task |
| **5. Lesson beside the drill** | `routines.ts`, `PlayRoutinePage.tsx`, `PlayRoutinePage.module.css`, `tool-bar.tsx` | The plan's tests, plus Redo with AI, a deleted lesson and two drills on one tool | S to M | **Paper test:** show one tester the goal alone, then goal and details. Go if they use the details |
| **6. Hosted takes** | New Worker module, D1 migration, R2 bucket, upload and listening pages, privacy text, staff controls | Worker tests for size, expiry, wrong teacher, replay, deletion | M to L | Go only if **three teachers** use step 4 for two weeks and say finding files in messages is the problem |
| **7. Phone reminder** | `apps/mobile` plugin, a `native/` module, Settings | Refuse, allow, time-zone change, restart, turn off | S to M | TE4, after 1.0.2 is public. **By hand first:** testers set a phone alarm for two weeks. Stop if fewer than two keep it on |

Step 5 does not depend on 3 or 4 and can move up. The hosted plan's limits in section 2 are the scope of step 6.

**Only Bryan can do:** answer TE1 to TE4; invite the teachers; try steps 4 and 7 on a real iPhone; turn on R2 and accept its
payment terms for step 6; approve privacy wording; release the app.

## Costs and risks

- **Money:** steps 1 to 5 and 7 add no vendor bill. R2 has no spending stop in what I read, so step 6 needs our own total cap
  ahead of the free 10 GB. Firestore is on the free plan and has shown "Quota exceeded" ([D6](../../human-tasks.md)).
- **Privacy:** the share sheet hands the text or file to whichever app the student picks. Say so in one line. A hosted
  take is the first student audio on our servers; get the student-data research answered before it.
- **False confidence:** a signed code proves time with the page open, not practice. Keep today's careful wording.
- **Store rules:** notifications may not be required or used for marketing without a clear opt-in and a way out
  ([guideline 4.5.4](https://developer.apple.com/app-store/review/guidelines/)).
- **Upkeep:** steps 1 to 5 add little. Step 6 adds reports, deletion requests and storage watching. Rosters would add support for good.

## Still not known

| Question | Smallest test | What it decides |
| --- | --- | --- |
| Will any teacher assign a Practice Lab link twice? | Step 3's hand test with one or two known teachers, two lessons, $0 | No second assignment: stop at step 2 |
| Does a take arrive and play? | Send one from iPhone Safari, the app and Android Chrome to the other kind of phone by text and email. 30 minutes, $0 | A file that will not play means converting it or showing Download |
| Do calendars keep an alert inside the file? | Import one file with an alert on iPhone, Google and Outlook. 20 minutes | Works on iPhone and Google: add it (S). Otherwise leave the file alone |
| Does the lost one-drill link behave as I read it? | On the emulators: share one drill, reload, reopen the panel; then share it again and choose the whole routine | Confirms the first two repairs before writing them |
| Do reminders help our musicians? | Step 7's two-week alarm test. Five people show annoyance, not effect | Keep or drop TE4 |

## Sources

All read 29 December 2026; pages linked above are not repeated. Vendor limits:
[Workers](https://developers.cloudflare.com/workers/platform/limits/), [Resend](https://resend.com/pricing),
[Firebase](https://firebase.google.com/pricing). Push:
[declarative web push](https://webkit.org/blog/16535/meet-declarative-web-push/),
[Safari 27.3 notes](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes).
Seen only as search extracts, so weaker: [Tonara's closing date](https://en.wikipedia.org/wiki/Tonara_(company)),
the [MakeMusic complaint](https://help.makemusic.com/hc/en-us/community/posts/360038587234-Smartmusic-grading-is-awful),
the 64-notification limit and the CHI 2015 paper. The streak paper was read in part; Silverman and Barasch through the
university's summary. Repo: [investigation 02](../../investigations/02-teacher-assignment.md),
[teaching](teaching-and-lessons.md), [planning](practice-planning-and-progress.md),
[first practice](../../archive/plans/reaching-musicians/first-practice-and-retention.md), [exposure plan](../../archive/plans/reaching-musicians/exposure-plan.md),
[practice time](../../features/app/practice-time.md), [live lessons](../../features/app/live-lessons.md).
