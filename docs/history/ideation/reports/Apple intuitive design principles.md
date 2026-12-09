# Make trying safe and nobody needs instructions

Apple's products rarely need explaining. That isn't because they are minimal. They do three things together. They reuse skills people already have. They show at every moment what you can do and what just happened. And they make mistakes cheap, so people learn by trying instead of reading. Around that core sit a few steady habits:

- Apple picks defaults for people.
- It asks for sign-in and permissions only once the reason is obvious.
- It teaches with one small tip at the moment of use, not with a tour.
- In music it limits beginners' choices so their first attempt already sounds good (GarageBand's chord strips, Drummer's two-way pad, Logic's Session Players).

Behind the polish are organisational habits: cutting good ideas for focus, starting from the experience, judging competing working demos by taste, and narrowing many options down to one. Apple's well-known failures show that minimalism is not simplicity. Shake to undo is used by only about a third of people. Legibility suffered in iOS 7 and Liquid Glass. iPad multitasking piled up overlapping modes. Apple's own later fixes (Button Shapes, TipKit, the Tinted glass option) concede the point.

For Practice Lab, the observed friction is concentrated in a newcomer's first few minutes. The first example prompt sends people to the AI builder for a tool that already exists. Build opens an API-key tutorial. The empty Calendar leads with zeros. The routine timer starts before the music does.

This report proposes eight cheap fixes to do first, then six larger bets:

- tips triggered by what the person has done, instead of tips shown on every page;
- safe defaults plus a few musical knobs for every tool, built on the settings system the code already has;
- a looper modelled on GarageBand's Learn to Play;
- forgiving streaks;
- a "10 → 3 → 1" demo habit that AI makes cheap;
- undo and pick-up-where-you-left-off everywhere.

It also lists what not to copy: hidden gestures, looks chosen over legibility, and parallel ways of doing the same job.

---

# Part 1. What Apple does and why

## "Intuitive" means familiar, visible and safe to try

The most useful definition comes from Jef Raskin, who started the Macintosh project. In 1994 he argued that "intuitive" in interface design means almost exactly "familiar". His example was a computer-literate teacher seeing a mouse for the first time: she lifted it and spun its ball in the air. Once shown that it slides on the desk, she used it straight away, because the cursor moved the way her pencils and joysticks did. His working definition: an interface is intuitive when it lets people use skills they already have and can carry over. ([Raskin, "Intuitive Equals Familiar", CACM 1994](https://asktog.com/papers/raskinintuit.html))

Apple teaches the same idea to developers. A 2017 WWDC talk says people call a system intuitive when it matches their mental model, and unintuitive when it doesn't. It also warns that changing the model people already have for a long-lived product is risky ([WWDC17 session 802](https://developer.apple.com/videos/play/wwdc2017/802/)). The Familiarity principle in the June 2026 guidelines says the same: draw on what people know from the world and from other software ([Apple HIG, Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles)).

Don Norman, a former Apple vice-president, adds what familiarity alone can't cover. Every interface has to close two gaps:

- **the gulf of execution:** how do I do this?
- **the gulf of evaluation:** what just happened, and what state is it in now?

([NN/g on the two gulfs](https://www.nngroup.com/articles/two-ux-gulfs-evaluation-execution/)). In his 2013 revision Norman called **signifiers**, the visible cues that show what can be done, more important to designers than the abstract possibilities themselves ([Norman, revised-edition preface](https://jnd.org/preface-design-of-everyday-things-revised-edition/)).

Put together, "needs no explanation" has three working parts:

- **Familiar parts:** controls people already know.
- **Self-revealing state:** you can see what to press and what changed.
- **Safe exploration:** trying something costs nothing.

The 1992 _Macintosh Human Interface Guidelines_ already said reversibility lets people try things without damaging anything ([Macintosh HIG: Forgiveness](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-24.html?html=true)). That gives the main insight of Part 1: **Apple's interfaces explain themselves mostly because experimenting is cheap, not because there is little on screen.**

Bruce Tognazzini, an early Apple interface designer, adds a distinction that matters for Practice Lab:

- **Products used once** should favour being easy to learn.
- **Products used every day** should favour speed for returning users.

([Tognazzini, First Principles](https://asktog.com/atc/principles-of-interaction-design/)). A practice app is both. It is a first-visit product for a newcomer and a daily habit for everyone who stays.

## Seven principles carry Apple's no-explanation experiences

The table maps each principle to the techniques Apple ships. The sections below give the evidence.

| Principle                                  | What it means in practice                                             | Apple techniques                                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1. Borrow what people know                 | Reuse familiar controls and use them the same way everywhere          | System icons for shared actions, one setup gesture reused across products, instruments that look like instruments |
| 2. Show what can be done and what happened | Visible cues, immediate feedback, honest status                       | Rubber-band scrolling, status beside the item, Live Activities, determinate progress, the mic indicator           |
| 3. Make mistakes cheap                     | Prefer undo to "are you sure?"                                        | Undo Send, Recently Deleted, labelled undo, few modal screens that are easy to leave                              |
| 4. Decide for people, ask late             | Good defaults, sign-in and permissions only when needed               | AirPods' one-card setup, Handoff on by default, App Clips, permission prompts at first use                        |
| 5. Teach at the moment of use              | Contextual tips, not tours, and empty screens that show the next step | TipKit's eligibility rules and frequency caps, guidance in empty states, tips during loading                      |
| 6. Constrain beginners so they succeed     | Wrong notes impossible at first, a few big knobs                      | GarageBand chord strips, Smart Guitar scale bars, the Drummer pad, Session Players, forgiving Activity rings      |
| 7. Plain verbs, no jargon                  | Buttons say what happens, and errors say how to fix them              | HIG Writing rules, specific progress text, purpose sentences for permissions                                      |

### 1. Borrow what people already know, and use it the same way everywhere

The 1992 guidelines made consistency the way people carry skills from one app to the next. They named matching what people expect as the hardest kind to achieve ([Macintosh HIG: Consistency](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-20.html?html=true)). The modern guidelines put this into concrete rules:

- **Use the same system icons** for Copy, Share and Delete wherever they appear.
- **Offer context menus everywhere or nowhere.** Otherwise people decide something is broken.
- **Make every context-menu command also reachable in the main interface.**

([HIG Context menus](https://developer.apple.com/design/human-interface-guidelines/context-menus))

Apple reuses whole gestures across products. _Hold it near the phone, then scan the animation_ sets up a new iPhone, a child's device and an Apple Watch, so people learn it once ([Apple Support 102659](https://support.apple.com/en-us/102659); [Apple Support 109015](https://support.apple.com/en-us/109015)).

The same approach shows in music. In GarageBand people play keyboards, guitars and drums by touching pictures of the real instruments ([GarageBand for iPad guide](https://support.apple.com/guide/garageband-ipad/get-started-chsff8c943/ipados)). When Logic Pro added AI accompaniment in 2024, Apple presented it as "Session Players", an extension of the existing Drummer idea, not as a new prompt box ([Apple Newsroom, May 2024](https://apple.com/newsroom/2024/05/logic-pro-takes-music-making-to-the-next-level-with-new-ai-features)).

### 2. Show what can be done and what just happened

Apple matches how loud the feedback is to how much the information matters ([HIG Feedback](https://developer.apple.com/design/human-interface-guidelines/feedback)):

- **Routine status is quiet and sits next to what it describes.** Mail shows its unread count in the toolbar.
- **Confirmations are kept for moments that matter.** An Apple Pay payment gets one.
- **Interrupting alerts are kept for unexpected, irreversible loss.**

Long-running activities get a persistent surface you can glance at. Live Activities and the Dynamic Island show a timer or a delivery at a glance, and a tap opens the full app ([HIG Live Activities](https://developer.apple.com/design/human-interface-guidelines/live-activities)). Progress bars should show real progress and move at an even pace. A bar that rushes to 90% and then stalls feels deceptive, and labels should say more than "loading" ([HIG Progress indicators](https://developer.apple.com/design/human-interface-guidelines/progress-indicators)).

Even boundaries carry meaning. Bas Ording added the bounce at the end of an iPhone list because a list that simply stopped made the phone look frozen ([Cult of Mac](https://www.cultofmac.com/news/bas-ording-rubber-band-effect-iphone)). A screenless AirTag uses a fifth sound that differs from the first four to mean "ready" ([Apple Support 102577](https://support.apple.com/en-us/102577)). An orange dot appears whenever the microphone is in use ([Apple Support 108331](https://support.apple.com/en-us/108331)).

Speed is part of feedback. Apple's 2018 talk on fluid interfaces says people are extremely sensitive to delay, and that the feel of an interface collapses with even small lags ([WWDC18 session 803](https://developer.apple.com/videos/play/wwdc2018/803/)). That matters most for timing tools.

### 3. Make mistakes cheap instead of asking "are you sure?"

Apple prefers being able to undo over asking for confirmation. The guidelines say not to show alerts for common actions that can be undone, even destructive ones. Finder doesn't warn every time you move a file to the Trash ([HIG Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)). As early as 1992 Apple called frequent alert boxes a sign of a design problem ([Macintosh HIG: Forgiveness](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-24.html?html=true)).

The shipped examples are cheap to build:

- **Mail's Undo Send** gives you **10 seconds** by waiting before it sends, rather than recalling the message ([Apple Support, Undo Send](https://support.apple.com/guide/iphone/unsend-email-with-undo-send-iph0e7288015/ios)).
- **Photos** keeps deleted items for **30 days** in Recently Deleted ([Apple Support 124460](https://support.apple.com/en-us/124460)).
- **Undo is labelled with what it will undo** ("Undo Typing"), allows several steps, and scrolls to show what changed ([HIG Undo and redo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo)).

The same principle governs flows and pop-up windows ("modal" screens that block the rest of the app).

- **Guided flows** should be easy to skip or leave. The 2026 Agency principle says so ([Apple HIG, Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles)).
- **Modal screens** should appear only when they clearly help. They should have a title that names the task, a single path, an obvious close control, and never feel like a separate app inside the app ([HIG Modality](https://developer.apple.com/design/human-interface-guidelines/modality)).
- **Modes** need a clear indicator next to the thing they affect, and must be easy to get into and out of. The 1992 guidelines said this, and they also said the user, not the computer, should start and control actions ([Macintosh HIG: Modelessness](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-27.html?html=true); [Macintosh HIG: User Control](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-22.html?html=true)).

### 4. Decide for people, and ask only when the need is obvious

On defaults and settings, the guidelines say ([HIG Settings](https://developer.apple.com/design/human-interface-guidelines/settings)):

- Pick defaults that work best for the most people.
- Keep the number of settings small.
- Never ask for something the app can detect itself.
- Put options that belong to a task on the screen they affect, not in a settings page.

Tognazzini adds two refinements ([Tognazzini](https://asktog.com/atc/principles-of-interaction-design/)):

- Use a default only when one choice is clearly the best.
- Don't label it "default". Say what will actually happen.

On commitment, Apple's account guidance is to delay sign-in as long as possible and say briefly why an account is needed. People abandon apps that demand an account before they've done anything useful ([HIG Managing accounts](https://developer.apple.com/design/human-interface-guidelines/managing-accounts)). For permissions, ask when the person first uses the feature that needs it. Give one plain, specific reason: say what the microphone will be used for, not that it improves the experience. Any explainer screen before the system prompt has one button, labelled Continue, never Allow ([HIG Privacy](https://developer.apple.com/design/human-interface-guidelines/privacy)).

The hardware shows how far Apple takes this:

- **AirPods setup:** opening the case next to the phone _is_ the request. One card appears with one button. If the animation doesn't appear, a documented manual route is always there ([Apple Support 104989](https://support.apple.com/en-us/104989)).
- **iPhone Quick Start:** Apple says up front that it ties up both devices for a while. The iCloud route then loads apps in the background so the new phone is usable right away ([Apple Support 102659](https://support.apple.com/en-us/102659)).
- **App Clips:** a small piece of an app that opens in seconds to do one task before asking for any commitment ([Apple Newsroom, iOS 14](https://www.apple.com/newsroom/2020/06/apple-reimagines-the-iphone-experience-with-ios-14/)).
- **Handoff:** on by default ([Apple Support 102426](https://support.apple.com/en-us/102426)).

### 5. Teach at the moment of use, never with a tour

Apple's onboarding guidance says ideally people understand an app just by using it. Any onboarding should be **fast, fun and optional** ([HIG Onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding)):

- Teach by letting people safely try the action, not by showing them material to watch.
- Prefer a set of context-specific tips to one onboarding flow.
- Never show a skipped tutorial again (but keep it findable in help).

TipKit, Apple's tips framework since iOS 17, turns this into rules ([HIG Offering help](https://developer.apple.com/design/human-interface-guidelines/offering-help); [TipKit](https://developer.apple.com/documentation/tipkit)):

- **Eligibility:** a tip appears only when the person would benefit.
- **Invalidation:** it disappears for good once they've used the feature.
- **Frequency cap:** with several tips, one at most every 24 hours.
- **Size:** one or two sentences, for features that take three actions or fewer.
- **A button:** the tip can include a button that goes straight to the feature.
- **Not for guided tours or promotion.**

Apple's documentation prefers tips shown inline over pop-ups covering other controls ([TipKit docs](https://developer.apple.com/documentation/tipkit/highlightingappfeatureswithtipkit)). Empty screens should always show a clear next step ([HIG Writing](https://developer.apple.com/design/human-interface-guidelines/writing)). Unavoidable waits are a good moment to show a tip ([HIG Loading](https://developer.apple.com/design/human-interface-guidelines/loading)). Tognazzini calls this "active discovery": mentioning a feature at spaced intervals until people adopt it ([Tognazzini](https://asktog.com/atc/principles-of-interaction-design/)).

### 6. Constrain beginners so their first attempt already sounds right

This is the principle most relevant to a music product, and Apple's music apps are its clearest examples.

**GarageBand makes wrong notes hard to play:**

- **Smart Keyboard chord strips:** tapping a strip plays a chord and its bass note. An Autoplay knob turns the tap into an accompaniment pattern ([GarageBand for iPad guide, PDF](https://help.apple.com/pdf/garagebandipad/en_US/garageband-ipad-user-guide.pdf)).
- **Smart Guitar scale mode:** the fretboard becomes note bars that only play notes from the chosen scale ([Apple Support, Smart Guitar](https://support.apple.com/guide/garageband-iphone/chs39282a88/ios)). A Chords/Notes switch leads on to the real fretboard when the player is ready ([Mac Life via PressReader](https://www.pressreader.com/australia/techlife-australia/20200113/283510797876251)).
- **Smart Drums:** a grid where moving a drum right makes its part busier and moving it up makes it louder. A Dice button makes up a groove for you ([GarageBand for iPhone guide, PDF](https://help.apple.com/pdf/garagebandiphone/en_US/garageband-iphone-user-guide.pdf)).
- **Live Loops:** only one cell per row plays at a time and everything stays in sync, so nothing a beginner taps can land out of time ([Apple, Live Loops](https://support.apple.com/guide/garageband-ipad/live-loops-overview-chsca7ff9ced/ipados)).

**Logic Pro uses the same pattern for AI:**

- **Drummer:** a single pad where one direction means simpler-to-busier and the other means quieter-to-louder ([Apple, Drummer Editor](https://support.apple.com/guide/garageband/gbnd0fd51168/mac)).
- **Session Players (2024):** a bass and a keyboard player, each with complexity and intensity controls, both following a shared chord track ([Apple Newsroom](https://apple.com/newsroom/2024/05/logic-pro-takes-music-making-to-the-next-level-with-new-ai-features)).
- **Mastering Assistant:** analyses the song, lands on a sensible starting point, then offers one Loudness knob ([Apple Support 108294](https://support.apple.com/en-gb/108294)).
- **Apple Music Sing:** one slider fades the original vocals down so you can take the lead ([Apple Newsroom, Dec 2022](https://www.apple.com/uk/newsroom/2022/12/apple-introduces-apple-music-sing/)).

**The AI never shows up as a chat window. It shows up as a named player with a few musical knobs.**

**GarageBand's Learn to Play lessons (from 2009)** put three things on one screen, all in sync:

- video of the teacher's hands;
- notation;
- an on-screen keyboard or fretboard.

The lessons let you loop named sections, slow them down and mix the teacher, band and your own instrument ([MusicRadar, 2009](https://www.musicradar.com/news/tech/first-test-garageband-09-artist-lessons-194819)). A "How Did I Play" view marked right and wrong notes. It also let you hide errors while practising and showed a graph of progress across attempts ([Apple, Measure your progress](https://support.apple.com/guide/garageband/gbnd50355d19/mac)).

**Apple Watch applies the same forgiveness to habits:**

- **One visual:** Apple boiled fitness down to three rings. Its fitness lead said the whole design was built around that visual ([Outside](https://www.outsideonline.com/2006026/apples-fitness-guru-opens-about-watch?scope=anon)).
- **A low bar works:** the easy Stand ring proved the stickiest ([AppleInsider, 2015](https://appleinsider.com/articles/15/08/07/apples-jay-blahnik-outlines-apple-watch-health-and-fitness-strategy-future-device-features-in-interview)).
- **Pauses without penalty:** watchOS 11 (2024) lets people pause their rings for up to **90 days** without losing their streaks, and set **different goals for each day of the week** ([Apple Newsroom, June 2024](https://www.apple.com/newsroom/2024/06/watchos-11-brings-powerful-health-and-fitness-insights/); [Apple Watch User Guide](https://support.apple.com/en-md/guide/watch/apd29b30023c/11/watchos)).
- **Workload warnings:** a Training Load view compares the last 7 days with the last 28 ([Apple Newsroom, June 2024](https://www.apple.com/newsroom/2024/06/watchos-11-brings-powerful-health-and-fitness-insights/)).
- **Bounded competitions:** they last seven days, with points capped per day ([MacRumors](https://macrumors.com/how-to/start-an-activity-competition-in-watchos-5)).

Apple gave only a general reason for the rest-day feature. The argument that a broken streak often ends the habit comes from press commentary, not from Apple ([9to5Mac](https://9to5mac.com/2024/07/16/close-your-ringsbut-in-watchos-11-its-okay-if-you-dont/)).

### 7. Write buttons as verbs and drop the jargon

Apple's writing rules are short ([HIG Writing](https://developer.apple.com/design/human-interface-guidelines/writing)):

- **Buttons:** almost always a verb. A plain "Send" beats a cute phrase.
- **Language:** plain, no jargon, most important information first.
- **Errors:** next to the problem, without blame, saying how to fix it.
- **Settings:** to send someone to one, give a direct link or button rather than describing where it is.
- **Vocabulary:** keep a list of the product's terms and use them consistently.

Apple's 2022 writing talk adds that every screen needs a purpose, and that it's fine simply to tell people what that purpose is ([WWDC22 session 10037](https://developer.apple.com/videos/play/wwdc2022/10037/)).

## Saying no, working demos and wide-then-narrow choices produce the polish

The principles above don't apply themselves. Apple's working habits decide which ideas reach a screen.

**Focus by cutting good things.** At WWDC 1997 Steve Jobs defended cancelling OpenDoc and other projects by saying focus means saying no. He apologised to developers whose work was cut, and said a product should start from the customer experience and work back to the technology ([WWDC 1997 transcript](https://allaboutstevejobs.com/videos/misc/wwdc_1997_closing_chat)). Jony Ive described simplicity as more than the absence of clutter. He also said it means working on something until the answer seems obvious ([Bloomberg via BloombergQuint](https://www.bloombergquint.com/view/jony-ive-leaving-apple-the-design-guru-kept-it-simple)).

**Working demos, not specifications.** Ken Kocienda's _Creative Selection_ describes Apple software being built from a chain of small working demos. Each was shown to teammates, then a manager, then Jobs, and the reactions decided what survived ([Swanson review](https://mdswanson.com/blog/2018/11/26/creative-selection.html)). The iPhone keyboard came out of a "keyboard derby": several engineers built competing prototypes ([9to5Mac excerpt](https://9to5mac.com/2018/08/08/excerpt-iphone-software-keyboard-design/)). Autocorrect then made the tiny keyboard usable ([Cult of Mac](https://www.cultofmac.com/news/why-you-couldnt-type-the-f-word-on-iphone-and-other-fascinating-facts-from-apple-book)). Kocienda also describes choosing by trained taste and committing quickly. In one case a colour was picked from taste and accessibility knowledge rather than tested in many shades. In another, one engineer made more progress in two days than a team had in six weeks, by cutting scope hard and evaluating options fast ([Swanson review](https://mdswanson.com/blog/2018/11/26/creative-selection.html)).

**Explore wide, then narrow.** The most quoted account of Apple's design process comes from engineering manager Michael Lopp's 2008 SXSW talk ([MacRumors](https://www.macrumors.com/2008/03/13/insight-into-apples-design-process/)):

- **"10 to 3 to 1":** make ten distinct mockups, keep three, choose one.
- **Pixel-perfect mockups** that remove ambiguity before anything is built.
- **Paired meetings:** brainstorm meetings free of technical limits, alongside separate production meetings.

Treat this as a reported rule of thumb, not documented policy. It is second-hand, from one talk, and at least one commenter called "10 to 3 to 1" more of a joke than a rule ([Intense Minimalism](https://intenseminimalism.com/2011/apple-design-myths-a-summary/)).

**Care about the parts nobody looks at.** Jobs told the story of his father finishing the backs of cabinets as carefully as the fronts ([The Next Web, summarising Isaacson](https://thenextweb.com/apple/2011/10/24/steve-jobs-obsession-with-the-quality-of-the-things-unseen/)). There is a warning in the record too. A Macintosh circuit board redesigned to look beautiful didn't work, and the team went back to the old layout ([Mactrast](https://www.mactrast.com/2012/07/amazing-apple-anecdote-pc-board-esthetics/)). For a web app, the "parts you can't see" are the states nobody visits on purpose but everyone feels:

- empty screens;
- loading;
- errors;
- signed-out use;
- stale help text;
- audio delay.

The 2026 guidelines end the same way. Prototype early and throw away what doesn't work, test in real settings, and treat shipping as a step, not the finish ([Apple HIG, Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles)). From 1992 to 2026 Apple has presented its principles as tools for weighing trade-offs, not as rules to obey ([Macintosh HIG, principles intro](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-16.html?html=true)). The 1992 edition also told teams to study real users with step-by-step scenarios and to test prototypes on representative people ([Macintosh HIG: Knowledge of Your Audience](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-29.html?html=true)).

## Apple's own fixes prove minimalism is not simplicity

Apple's failures come from one source: treating a clean look as if it were simplicity.

**Raskin's warning.** Raskin himself warned that demanding "intuitive" design protects the status quo, because any substantially better interface must be unfamiliar ([Raskin 1994](https://asktog.com/papers/raskinintuit.html)). That warning applies directly to a product that generates new tools on demand.

**Norman and Tognazzini's 2015 critique.** In 2015 the two former Apple insiders argued that Apple had traded four basics for visual minimalism ([The Register](https://www.theregister.com/2015/11/18/tog_norman_apple_design_fails); [jnd.org](https://jnd.org/how-apple-is-giving-design-a-bad-name/)):

- **discoverability:** can I see what I can do?
- **feedback:** did my action visibly or audibly respond?
- **recovery:** can I undo it?
- **a sense of understanding and control:** do I know what state I'm in?

They pointed to low contrast, thin fonts, and text you can't tell apart from buttons. They said the industry copied it and support costs rose. Fortune thought the piece too harsh but agreed the problems were real ([Fortune](https://fortune.com/2015/11/16/apple-design-fail/)).

**iOS 7 lost visible buttons.** iOS 7 (2013) removed the shapes around buttons. Apple then added Button Shapes in 7.1, as an accessibility setting that is off by default ([iMore](https://www.imore.com/how-make-navigation-buttons-easier-see-ios-71-button-shapes)).

**Liquid Glass lost legibility.** The translucent design in iOS 26 (2025) drew readability complaints. Apple reduced the transparency during the beta ([TechRepublic](https://www.techrepublic.com/article/news-apple-ios-26-beta-3-liquid-glass/)), then added a more opaque "Tinted" option in iOS 26.1 ([MacRumors](https://www.macrumors.com/2025/10/20/ios-26-1-liquid-glass-toggle/)). The evidence on Liquid Glass is mostly forum and press reports, not measured studies ([Notebookcheck](https://www.notebookcheck.net/Steve-Jobs-would-ve-fired-everyone-iOS-26-Liquid-Glass-UI-comes-under-fire-for-poor-readability.1033787.0.html)).

**Hidden gestures fail.** Shake to undo is the standard example. John Gruber called it impossible to discover from anything on screen, and bad for accessibility ([Daring Fireball](https://daringfireball.net/2018/08/shake_to_undo)). In his reader poll only **35%** had ever used it, and **85%** wanted a visible Undo button ([Michael Tsai](https://mjtsai.com/blog/2018/08/24/on-shake-to-undo)). Nielsen Norman Group's research says gestures carry no visible cue and flat buttons slowly reduce people's efficiency. Its remedy is to add back clear visual signals ([NN/g, 3D Touch](https://www.nngroup.com/articles/3d-touch/); [NN/g, Flat design](https://www.nngroup.com/articles/flat-design/)). A 2026 study found that AI agents also struggle to find hidden long-press and swipe actions ([GhostUI, arXiv](https://arxiv.org/html/2601.19258)). That matters for a team that tests with AI assistants.

**Stacked modes confuse.** The iPad ended up with full-screen, Split View, Slide Over and Stage Manager, four overlapping systems for one job. Critics called Stage Manager over-designed and poorly tested ([MacRumors](https://www.macrumors.com/2022/10/25/stage-manager-criticized-as-ipados-16-released/)). Apple rebuilt windowing from scratch in iPadOS 26 ([MacStories](https://www.macstories.net/stories/ios-and-ipados-26-the-macstories-review/9/)).

**Smaller cases.** A default-on sharing setting tied to Journal drew privacy criticism ([Yahoo Tech](https://tech.yahoo.com/general/articles/apple-turns-creepy-sounding-setting-202302832.html)). GarageBand's paid artist lessons stopped being meaningfully updated and were made free in 2018 ([Macworld](https://www.macworld.com/article/3283243/garageband-10-3-update-makes-artist-lessons-free-and-adds-1-000-new-loops.html)). That suggests a content catalogue tied to famous artists was hard to sustain.

**Apple's fixes concede the point.** Read together, Button Shapes, Reduce Motion, TipKit (WWDC23, built to teach hidden and new features) and the Tinted glass option confirm the critics: minimal visuals and hidden features need scaffolding ([Apple WWDC23, TipKit](https://developer.apple.com/videos/play/wwdc2023/10229/)). Apple never linked these fixes to the critique. The connection is inferred.

Tognazzini's summary is the best rule for a small team: **"If the user cannot find it, it does not exist."** ([Tognazzini](https://asktog.com/atc/principles-of-interaction-design/))

---

# Part 2. Applying it to Practice Lab

## Practice Lab's friction clusters in the first three minutes

What a signed-out first visit shows is not a cluttered product. It is a product that sends newcomers through its most technical layer (AI, API keys, model names, empty statistics) before its most musical one (a tool you can play). Apple's order is the reverse: **give value first, explain briefly, ask for commitment last.**

| What the walkthrough found                                                                                                                        | Principle broken                                                     | What Apple does instead                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The first example prompt describes Gap Click Ramp, an existing template, yet Build sends you to the AI builder                                    | 4. Decide for people (anticipate)                                    | App Clips do the one task before asking for anything; Tognazzini: bring people what they need at each step                                                                         |
| Build, when signed out, opens "OpenRouter API key" with four account-and-credits steps; free sign-in builds get one line; Escape doesn't close it | 4. Ask late; 3. Modal screens should be short and easy to leave      | AirPods: one card, one verb, manual route kept out of the way; modal screens need an obvious way out                                                                               |
| Workshop shows "Claude Opus 5.5, medium effort · $4 in · $20 out per M tokens"; the planner header shows "anthropic/claude-haiku-5.5"             | 7. Plain words; 4. Few settings                                      | Mastering Assistant: one Loudness knob, not codec parameters                                                                                                                       |
| The empty Calendar leads with three zero tiles; the one-tap warm-up is at the bottom; the instructions assume dragging                            | 5. Empty screens show the next step; 2. Status as loud as it matters | HIG: clear next steps on blank screens; every drag needs a non-drag alternative ([HIG Drag and drop](https://developer.apple.com/design/human-interface-guidelines/drag-and-drop)) |
| The routine's drill timer runs before the tool inside has been started                                                                            | 3. User control; 2. Gulf of evaluation                               | 1992 HIG: the user, not the computer, starts actions; mode indicator next to the thing it affects                                                                                  |
| Guides says Sign in is "top right" (it's bottom-left); the Library tip says tools are "beside the box" (they're below)                            | 1. Consistency; craft                                                | "Parts you can't see"; a project vocabulary list                                                                                                                                   |
| /templates returns HTTP 404 with a "Not found" title before the app loads                                                                         | Craft                                                                | The same; it also hurts search ranking                                                                                                                                             |
| Repeated "Sign in to keep…" notes                                                                                                                 | 2. Feedback proportional to importance                               | Mail's single quiet status line; Handoff and iCloud just carry your data over                                                                                                      |
| Mic tools show a timing-calibration bar above every tool                                                                                          | 4. Don't ask for what you can detect; 5. Tips only when eligible     | Settings guidance; TipKit's eligibility rules                                                                                                                                      |

All of these come from the Practice Lab walkthrough, 2 Dec 2026.

The walkthrough also shows how much is already Apple-like, and the fixes should build on it:

- **Template tool pages (/practice/…)** are close to App Clips: a playable tool on the page, "No sign-up needed", a short "What it trains / Try this", and related tools.
- **Guest work** is saved on the device and can be moved into an account later. That is the "delay sign-in" principle done properly.
- **The planner** proposes changes that are accepted card by card, which leaves the person in control.
- **Credits are never shown as money.**
- **The page tips are already being reworked.** The most recent commit (`e10073f`, 2 Dec) replaces the full-width tip bar with a "?" in the corner. The live site still runs `4de34d2`, so the walkthrough saw the older bar.

(Practice Lab walkthrough, 2 Dec 2026; `docs/session-handoff.md`)

## Do first: eight fixes that take days, not months

These fixes are ordered by impact against effort. Each keeps signed-out use working and adds no money values to the interface. None of them gives tool code more trust.

| #   | Change: what the screen or flow does                                                                                                                                                                                                                                                                                                                                                                                                                                  | Fixes                                     | Borrowed from                                                                                                                                                                            | Effort                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| 1   | **Make sign-in the way in for building.** Signed out, Build opens a short card titled "Build your first tool". One sentence says sign-in gives free builds and that work already on this device comes along. One primary button: Sign in. "Use my own OpenRouter key" becomes a small text link that opens today's four-step guide. Escape, a visible ✕ and a click outside all close the card, and nothing typed is lost.                                            | API-key modal                             | Delay sign-in and say why (HIG Managing accounts). Modal screens: titled, single path, obvious dismiss (HIG Modality). AirPods: one card, one verb, manual route kept but out of the way | Small                          |
| 2   | **Send prompts that match a template to the template.** Replace the first example prompt with ones no template covers. As someone types, run a cheap local keyword match against the 18 template names and descriptions (no AI cost). On a match, show a card above Build: "Gap Click Ramp already does this. Open it (free, no sign-in)". Keep "Build my own anyway" as the second choice.                                                                           | Example prompt that duplicates a template | Anticipation (Tognazzini). App Clips: deliver the task before any commitment. Stay out of the way (HIG 2026 Agency)                                                                      | Small                          |
| 3   | **Fix stale help text and the /templates 404.** Guides: "Sign in (bottom of the sidebar)". Library tip: "listed below the box". Add /templates to the pre-render list so it returns 200 with the right title. Keep a short glossary of Practice Lab terms (tool, template, routine, drill, session), and add an end-to-end check that the Guides wording matches the sidebar.                                                                                         | Stale copy; /templates 404                | Consistency; "parts you can't see"; HIG Writing's vocabulary list; shipping isn't the finish line (HIG 2026 Craft)                                                                       | Small                          |
| 4   | **Use musicians' words for AI choices.** Workshop's "Advanced" line becomes "Quality: Standard / Best (uses more credits)", with no model names and no dollars-per-token. The planner header says "Practice planner". Model names and effort levels move to Settings › AI, shown only to people who bring their own key. This also enforces the existing no-money-values rule, which the per-token prices bend.                                                       | Model names and per-token prices          | Plain language, no jargon (HIG Writing). Few settings, put where they belong (HIG Settings). Mastering Assistant's one-knob model                                                        | Small                          |
| 5   | **Rebuild the empty Calendar around one button.** A newcomer sees "Today", then a large **Start the 10-minute warm-up** button at the top, then a short "Plan this week" row: tap a routine, then tap a day (dragging still works for people who know it). Hide the three stat tiles until the first logged session; after that, show one line ("Practised 1 of the last 7 days").                                                                                    | Empty Calendar                            | Empty screens give the next step (HIG Writing). Feedback as loud as it matters (HIG Feedback). Every drag needs a non-drag alternative (HIG Drag and drop)                               | Medium                         |
| 6   | **Start the drill clock when the music starts.** In routine Play, the drill shows "Ready · 2:00" and waits. The SDK sends the host a small "started" message the first time a tool's clock, playback or mic starts. The host starts the drill timer then and pauses it when the tool reports stopping. For tools that never send it, one large **Start drill** button starts the timer and tells the tool to start.                                                   | Timer starts before the tool              | User control (1992 HIG). Mode indicator next to what it affects (1992 Modelessness). Accurate status (Tognazzini)                                                                        | Medium (protocol + SDK + host) |
| 7   | **One quiet "saved on this device" status instead of repeated notes.** Remove the repeated "Sign in to keep…" notes. Show one line beside Sign in in the sidebar, "Saved on this device". Prompt once, at a moment of value (the first saved tool or the first finished routine): "Keep this on all your devices: Sign in".                                                                                                                                           | Repeated sign-in notes                    | Status beside the item, as quiet as it is important (Mail). iCloud and Handoff carry data over without ceremony. Delay sign-in                                                           | Small                          |
| 8   | **Ask for the mic and calibrate only when it matters.** No calibration bar by default. On the first Start in a mic tool, the browser permission prompt comes with one sentence of purpose ("The tuner listens to show your pitch."). Calibration appears as a one-time inline tip ("Clicks feel late? Calibrate in 10 seconds") only in timing-sensitive tools, or once the SDK's latency reading suggests it. Show a small "Listening" dot whenever the mic is open. | Calibration bar on every mic tool         | Ask for permission at first use, with a specific reason (HIG Privacy). Don't ask for what you can detect (HIG Settings). TipKit eligibility. The orange mic indicator                    | Medium                         |

Two of these need more detail.

**Fix 2: matching prompts to templates.** The match doesn't need to be clever. Template names and their "What it trains" text, plus a few synonyms ("metronome", "click", "drops out", "silent bars"), will catch the cases that matter. A wrong match costs one click, because "Build my own anyway" stays right there. Of all the fixes it protects the free-build allowance most, since it stops people spending a build on something that already exists.

**Fix 6: the drill timer.** The message protocol (`packages/protocol/src/messages.ts`) already carries input and audio state from tool to host. A "started/stopped" message sent by the SDK's own clock and mic code is a small addition. Untrusted tools can only report it, not change anything with it, so the security model doesn't change.

## Six larger bets turn every tool into a self-explaining instrument

### Bet 1: Tips triggered by what people do replace always-on page tips

**Principle:** teach at the moment of use (TipKit; Tognazzini's active discovery).

**Problem:** every page carries a "Tip for this page" explanation (Practice Lab walkthrough, 2 Dec 2026). The new "?" corner in `e10073f` quietens it but still teaches by page, not by moment.

**Change:** build a small tip registry in the host. Each tip has five parts:

- **an eligibility rule.** Examples: "opened three template tools and never added one to a routine"; "finished a routine twice but never planned a day"; "used the looper without setting a loop".
- **an invalidation event.** The tip disappears for good once the person does the thing.
- **one or two sentences.**
- **a "Show me" button** that performs or highlights the action.
- **an inline placement** that doesn't cover controls.

Two caps keep it calm: no more than **one tip per day across the app**, and never a tip about something the person has already done. AI builds that take time show a relevant tip while they run (HIG Loading). "How to use this page" stays behind the "?" for people who want it, as Apple keeps skipped tutorials findable in help.

**Constraints:** signed-out tip state lives in local storage, like other guest data. The host can't see inside the sandbox, so rules use host-side events (opened, added, finished, settings changed). That is enough.

### Bet 2: Safe defaults and a few big knobs for every tool, built-in and AI-made

**Principle:** constrain to succeed, then unlock (GarageBand chord strips and scale bars, the Chords/Notes switch). Present AI as a player with a few knobs, not a chat (Session Players, Drummer's pad, Mastering Assistant).

**Problem:** every AI-made tool is a new interface to learn. Raskin's warning applies directly: generated novelty works against familiarity. Changing a generated tool today means re-prompting, which costs credits and time.

**Change:** the manifest already lets a tool declare up to 16 typed settings (number, select, text, true/false). The host already shows them as a form and saves values into routines (`packages/protocol/src/settings.ts`). Extend that in three steps:

1. **Main knobs on the page.** Let a tool mark two or three settings as main knobs: typically _difficulty_, _tempo_ and _busy ↔ sparse_. The host draws them in a consistent strip beside every tool, outside the sandbox, so every tool in Practice Lab adjusts the same way, the way every iOS app shares system sliders. Changing a knob costs nothing and needs no prompt. It needs either a live "settings changed" message or a quick reload with the new values. Today settings are only passed when the tool opens.
2. **A safe start in every generated tool.** Change the generator prompt (`packages/generator/src/prompt.ts`) so every generated tool opens already playable, in a forgiving beginner setup: slow tempo, click on, only in-key or target notes active. It should also declare a "Guided ↔ Free" choice, the Chords/Notes switch in Practice Lab form.
3. **A New exercise button.** Add GarageBand's Dice to every drill tool as "New exercise", for people facing a blank page.

**Later:** a shared song or key context on a routine, read by every tool in it, works like Logic's Chord Track. The chord play-along, fretboard finder, ear trainer and groove pads would then all follow one chart.

**Constraints:** the knobs are plain values passed through the existing settings channel. Tools gain no new trust.

### Bet 3: A Learn-to-Play looper around the YouTube practice tool

**Principle:** show everything in sync, loop a section in one tap, slow it down, and keep practising separate from scoring (GarageBand Learn to Play, How Did I Play, Music Sing's single slider).

**Problem:** looping a passage is the most common practice task, and today it's one tool among many.

**Change:** give the YouTube practice looper six things:

- named section markers on a timeline (Intro, Verse, Solo), set by tapping while the video plays;
- one-tap looping of any section;
- a speed slider;
- an optional count-in before each repeat;
- a big Start/Stop that the drill timer can follow (Fix 6);
- "Add this section to a routine", which saves the loop points and speed as preset settings.

For tools that can hear the player (tuner, ear and rhythm trainers), use the session results that tools can already report (the same settings file). They feed a per-tool progress graph and a "hide misses while practising" switch, the How Did I Play pattern.

**Constraints:** stem separation and chord detection (Apple's Stem Splitter and Chord ID) are out of scope for a web sandbox and raise licensing questions. Leave them out. Apple's own paid lesson catalogue stalled. Practice Lab avoids that cost by letting musicians bring their own videos and transcripts.

### Bet 4: Forgiving streaks with rest days, pauses and a low daily bar

**Principle:** one glanceable visual with forgiveness built in (Activity rings, watchOS 11 pauses and per-day goals, Training Load).

**Problem:** the Calendar's first message to a newcomer is "0 of 7" and "0 of 30" (Practice Lab walkthrough, 2 Dec 2026). Streaks without rest days punish exactly the musicians who need recovery.

**Change:**

- **Two rings instead of three tiles.** One ring has a deliberately low bar: "picked up the instrument" (any 2 minutes), the Stand-ring lesson. The other is minutes against today's target.
- **Per-weekday targets** that the AI planner can propose ("10 min Tuesday, 30 Saturday, Sunday rest"). A planned rest day keeps the streak alive.
- **Pause streak:** today, this week, or a custom period with a cap.
- **A workload warning.** If the planner sees this week well above the musician's usual 4-week average, it suggests a lighter day. This is Training Load adapted for tendinitis and vocal strain.
- **Capped community challenges.** If Community runs challenges later, copy the seven-day limit and daily points cap so nobody wins by overdoing one day.

**Constraints:** everything computes locally for guests. Be honest in the copy. Apple never said rest days exist to reduce guilt. Practice Lab can say so, because it's true for practice.

### Bet 5: A demo-driven "10 → 3 → 1" habit that AI makes cheap

**Principle:** working demos judged by taste, wide exploration before committing, separate brainstorm and production sessions (Kocienda's keyboard derby; Lopp's reported 10 → 3 → 1).

**Problem:** one developer working with AI assistants can generate code faster than anyone can judge it. The bottleneck moves from building to choosing.

**Change to the process:**

1. For any new screen or flow, ask the assistant for many rough variants behind a toggle or on throwaway pages.
2. Try them on the real setup: a phone on a music stand, a laptop beside an instrument.
3. Keep three, refine one, and delete the rest.
4. Run brainstorm sessions and production sessions separately. The multi-session handoff file already suits that split.

Before shipping any screen, check it against a short review rubric:

- Norman and Tognazzini's four questions: can I see what I can do, did it respond, can I undo it, do I know what state I'm in?
- The forgotten states: empty, loading, error, signed out.
- A legibility check at arm's length.

The biggest gap in Apple's habit for a solo developer is outside testing. Kocienda's taste-led decisions worked inside a large team that used its own software daily. Here, the cheapest substitute is to watch three musicians try a first visit, without helping them, once a month.

**Optional product version:** a "Try another take" button in the Workshop rebuilds one alternative version of a tool, and the person keeps whichever they prefer. Charge it as a normal build (one at a time, like GarageBand's Dice) rather than producing three paid builds at once.

### Bet 6: Undo, pick-up-where-you-left-off and a practice pill everywhere

**Principle:** forgiveness over confirmation, and restored state (Undo Send, Recently Deleted, HIG Launching). Persistent status for activities that run a while (Live Activities).

**Problem:** practice is a daily habit, so small losses and re-setups add up.

**Change:**

- **Deletes happen at once with an Undo toast.** Deleted tools, routines, calendar blocks and lessons go to a 30-day Recently deleted area, not behind "Are you sure?".
- **"Undo replan" after the planner changes things,** with the blocks that moved highlighted.
- **Each tool reopens as it was left:** same tempo, key and loop.
- **A compact practice pill** shows the running drill, time left and Next whenever the person leaves the Play screen mid-routine. Tap it to return.
- **AI builds show named, honestly paced stages** ("Writing the tool", "Testing it", "Ready") with Cancel. People can keep browsing and get a "Your tool is ready" pill.

## What not to copy from Apple

| Apple habit                                                                     | Why it went wrong                                                                                                                                                                                | Practice Lab instead                                                                                                                                                                     |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actions reachable only by gesture or shortcut (shake to undo, long-press menus) | Only 35% ever used shake to undo; gestures have no visible cue; AI test agents miss them too                                                                                                     | Every action has a visible control. Gestures and shortcuts only speed up things already on screen                                                                                        |
| Looks before legibility (iOS 7's thin type, Liquid Glass)                       | Readability complaints, then opt-in fixes that only help people who find them                                                                                                                    | Musicians read from a stand at arm's length with their hands busy. Check the new marigold highlight (commit `d048e60`) against contrast standards, and make the legible look the default |
| Several modes for one job (iPad multitasking)                                   | Overlapping systems confused even experts, until a rebuild                                                                                                                                       | One builder. The Library prompt box, Workshop and Lessons-to-tool should feel like one flow entered from different places, not three                                                     |
| Taste instead of watching users                                                 | It works inside a large team that uses its own product daily; a solo developer's taste is untested                                                                                               | Keep the quick commitment, but add the monthly watch-three-musicians session                                                                                                             |
| Pixel-perfect mockups before building                                           | Built for teams where code was expensive                                                                                                                                                         | Here the running component is the mockup. Write the states (empty, loading, error, signed out) instead                                                                                   |
| A paid catalogue tied to famous artists (Learn to Play)                         | Went stale once updates stopped                                                                                                                                                                  | Lean on the musician's own videos, transcripts and AI tools                                                                                                                              |
| Sharing settings on by default (Journal)                                        | Privacy criticism                                                                                                                                                                                | Publishing to Community and sharing lesson transcripts stay explicit, every time                                                                                                         |
| Device magic and haptics                                                        | Not available on the web; the HIG itself warns that haptics interfere with microphone use ([HIG Playing haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics)) | Use visual and audio cues, and never vibrate while a tool is listening                                                                                                                   |

## Conclusion

The research changes the diagnosis. Practice Lab doesn't have too many features to feel intuitive. It has them in the wrong order for a newcomer. Apple's consistent pattern is value, then a short explanation, then commitment: AirPods play before you open Settings, App Clips do the job before asking for an account, rings forgive before they judge. Practice Lab already has each piece Apple would want: playable template pages, guest saving, card-by-card planner suggestions, a settings system tools can declare. The do-first list mostly reorders and relabels what's there, so a novice meets a playable tool, then a plain sentence, and only then an account, a key or a model.

The less obvious lesson is about AI. AI flips the economics of Apple's working habits. Building ten competing demos is now nearly free, so the scarce skills are choosing between them and watching real people use the result. AI-generated tools also threaten the familiarity Raskin says "intuitive" depends on, because every new tool is a new interface. The answer from Logic's Session Players is to let the AI vary what a tool _does_, while the host supplies a shared, familiar way to _drive_ it: the same Start button, the same few knobs, the same safe first setting.
