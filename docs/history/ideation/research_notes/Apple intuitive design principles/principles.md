# Apple's "intuitive, needs-no-explanation" design principles

Research notes, 2 December 2026. Primary sources first: Apple's current Human Interface Guidelines (HIG, read through Apple's own JSON data for each page, 2 Dec 2026), the 1992 _Macintosh Human Interface Guidelines_ (Apple's HTML edition, dated 1996), WWDC session transcripts on developer.apple.com, Tognazzini's and Raskin's own essays on asktog.com, Norman's own preface on jnd.org, and Nielsen Norman Group articles. Quotes are kept under 15 words; everything else is paraphrase.

Key questions, in order: (1) the original Mac HIG principles (1987/1992) and Tognazzini's list; (2) how the HIG evolved (iOS 7, the 2025 Liquid Glass trio, the current 2026 principles and topic pages); (3) WWDC design talks; (4) Don Norman; (5) what "intuitive" means.

---

## 1. What did the original Apple HIG (1987, and its 1992 revision) and Bruce Tognazzini's principles say, and what did each mean in practice?

### Takeaway

The original Mac HIG set out about ten "Human Interface Design Principles": metaphors, direct manipulation, see-and-point, consistency, WYSIWYG, user control, feedback and dialog, forgiveness, perceived stability and aesthetic integrity. The 1992 edition added modelessness. Each one was grounded in what people already know, in keeping everything visible and reversible, and in leaving the person in charge. Tognazzini's later "First Principles of Interaction Design" (revised 2014) turns these into more operational rules: anticipation, autonomy, defaults, discoverability, explorable interfaces, protecting people's work, latency, learnability, visible navigation and so on.

### Cited Findings

**The list and its framing**

- The 1987 _Apple Human Interface Guidelines: The Apple Desktop Interface_ puts its Chapter 1 principles in this order: Metaphors, Direct Manipulation, See-and-Point, Consistency, WYSIWYG, User Control, Feedback and Dialog, Forgiveness, Perceived Stability, Aesthetic Integrity. The 1987 table of contents shows no separate "Modelessness" entry. (I found this through a search result summarising the 1987 contents and did not open the scan myself.) — [GUIdebook: Apple HIG 1987](https://guidebookgallery.org/books/applehumaninterfaceguidelines); [1987 scan (PDF)](https://andymatuschak.org/files/papers/Apple%20Human%20Interface%20Guidelines%201987.pdf)
- The 1992 _Macintosh Human Interface Guidelines_ keeps the same ten and adds **Modelessness**, followed by "Knowledge of Your Audience" and "Accessibility". — [Macintosh HIG ch. 1 contents](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-15.html?html=true)
- Apple presented the principles as tools for trade-offs, not absolute rules: you won't be able to satisfy all of them all the time, so decide which matters most for the task in hand. — [Macintosh HIG, The Human Interface Design Principles](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-16.html?html=true)

**Each principle (1992 text)**

- **Metaphors.** Use people's knowledge of the world through concrete, familiar metaphors (folders, desktop, trash, menus as in a restaurant). A metaphor suggests how something is used but shouldn't limit it: a computer folder doesn't run out of space like a paper one. The aim is a balance between what the metaphor suggests and what the computer can add. — [Macintosh HIG: Metaphors](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-17.html?html=true)
- **Direct manipulation.** The object stays visible while the person acts on it, and the effect of each operation is visible immediately (drag an icon to move a file; click where the cursor should go). People also want to see which actions are available, to be told about grave consequences before damage is done, and to know why a command can't be carried out. Animation, used sparingly, shows that an action is under way. — [Macintosh HIG: Direct Manipulation](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-18.html?html=true)
- **See-and-point.** Two assumptions: people can see what they're doing, and they can point at what they see. Interaction runs "noun-then-verb": select an object, then choose an action from menus that list everything available, so nobody has to remember commands. Alternatively, drag one object onto another that carries an action (a document onto the Trash), which only works if objects look like what they do. — [Macintosh HIG: See-and-Point](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-19.html?html=true)
- **Consistency.** Consistency lets people "transfer their knowledge and skills" (Apple, 1992) from one app to another. The HIG lists the questions to ask: is the product consistent within itself, with its earlier versions, with platform standards, in its metaphors, and with people's expectations? It calls matching people's expectations the hardest of these. — [Macintosh HIG: Consistency](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-20.html?html=true)
- **WYSIWYG.** "Don't hide features in your application by using abstract commands" (Apple, 1992). People should be able to find every feature. If something has to be hidden at first, show where more choices are. This early "stepped interface" points ahead to the HIG's progressive disclosure guidance. Show the results of a change immediately. — [Macintosh HIG: WYSIWYG](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-21.html?html=true)
- **User control.** "Allow the user, not the computer, to initiate and control actions." The HIG also says "People learn best when they're actively engaged." It warns against software that "takes care" of people by offering only the choices judged good for them. For actions that destroy data, warn and let people go ahead once they confirm. — [Macintosh HIG: User Control](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-22.html?html=true)
- **Feedback and dialog.** Acknowledge every input straight away, visually, audibly or both. Say how long operations will take, explain delays, and say how to get out of the current situation. Write error messages that explain the cause and how to avoid it: Apple's bad example is "The computer unexpectedly crashed. ID = 13." — [Macintosh HIG: Feedback and Dialog](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-23.html?html=true)
- **Forgiveness.** Actions should generally be reversible, so people "can try things without damaging the system". Create safety nets that make learning comfortable. Always warn before irretrievable data loss. Frequent alert boxes, though, are a sign that something is wrong with the design. — [Macintosh HIG: Forgiveness](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-24.html?html=true)
- **Perceived stability.** People need stable reference points: the desktop, the menu bar and window frames. The interface has a clear, finite set of objects and a clear, finite set of actions. Unavailable actions are dimmed rather than removed, so the layout doesn't shift. — [Macintosh HIG: Perceived Stability](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-25.html?html=true)
- **Aesthetic integrity.** Information should be well organised and pleasant to look at for long periods. Limit the number of elements, avoid clutter, and don't change what standard elements mean (for example, checkboxes used sometimes for exclusive choices). Avoid arbitrary symbols. Match each element's look to how it behaves. Give people some control over how things look. — [Macintosh HIG: Aesthetic Integrity](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-26.html?html=true)
- **Modelessness (1992).** Avoid modes that lock people into one operation. Three kinds of mode are acceptable: long-term modes (each application is one), short-term "spring-loaded" modes held by the person (holding Shift), and alert modes. Other modes are fine if they copy a real-life modal situation (picking a drawing tool), change only attributes (bold), or block operation for a real error. Any mode needs a clear indicator near the object it affects, such as a pencil or brush pointer, and must be easy to get into and out of. — [Macintosh HIG: Modelessness](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-27.html?html=true)
- **Knowledge of your audience.** Study the people you're designing for: write day-in-the-life scenarios, analyse their tasks step by step, and test prototypes with representative users. Design for "people and their capabilities, not computers" (Apple, 1992). — [Macintosh HIG: Knowledge of Your Audience](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-29.html?html=true)

**Tognazzini, "First Principles of Interaction Design (Revised & Expanded)", asktog.com, 5 March 2014**

- **Anticipation:** bring everything people need to each step, so they don't have to leave the screen to gather it. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **Autonomy:** people should feel in control, within helpful boundaries. Keep status information visible and accurate; his counter-example is an iOS update bar that promised five minutes and took an hour. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **Consistency:** it matters at different levels. Inconsistency can be induced deliberately: things that act differently should look different, so a trash can that destroys files should look like a shredder. Consistency with what people expect matters most. Keep the shortcuts people have learned. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **Defaults:** use one only when there's a predictable winner. Make fields easy to clear. Don't use the word "default"; say what will actually happen. Make the scope of any reset clear. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **Discoverability:** "If the user cannot find it, it does not exist" (Tognazzini). Hiding complexity actually adds to it. Use "active discovery", mentioning features at spaced intervals until people adopt them. Draw gestures for people. Test discoverability with users. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **Explorable interfaces:** offer "well-marked roads" (a clear default path) but let people go off-road. New users can follow deep ruts such as wizards. Give stable cues for "home". Make actions reversible, always allow undo, and always offer a way out, such as a Cancel that says where to resume later. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **Latency reduction:** acknowledge a click within 50 ms, trap double clicks, and keep people informed during delays. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **Learnability vs usability:** how often something is used decides which comes first. Products used once favour learnability; habitual products favour efficiency. Study long-term learning, not just the first session. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **Metaphors:** choose ones that convey the conceptual model quickly. Go beyond their real-world counterparts, and drop them when they hold the design back. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **Protect users' work:** people should never lose work except through truly unavoidable events. Save continuously. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **Simplicity:** beware the "illusion of simplicity" created by hiding controls. Use progressive revelation, but don't remove capabilities people need. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **State:** the web is stateless, so track first visits, where people were last and what they were doing, and let them resume. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **Visible navigation:** most people can't build mental maps, so keep navigation visible and show where they are. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- **Also on the list:** Fitts's law (big, close targets for frequent actions), readability and colour (don't rely on colour alone), and human-interface objects (a new behaviour needs a new-looking object). — [asktog](https://asktog.com/atc/principles-of-interaction-design/)

### Inferences

- Together the original principles describe an interface you learn by trying. Everything is visible (see-and-point, WYSIWYG), what you do shows its result at once (direct manipulation, feedback), and mistakes are cheap (forgiveness, undo). "No explanation needed" is largely the result of making exploration safe, not of making the interface sparse.
- For a library of small practice tools, the most relevant ideas are:
  - modelessness, or at least a visible mode indicator next to the thing it affects (for example, whether a metronome is armed or running);
  - perceived stability: controls stay in place, and unavailable ones are dimmed rather than removed;
  - noun-then-verb, letting people select a tool or exercise and then see its actions;
  - Tog's "protect users' work", for example never losing a practice log or an AI build in progress.
- The 1992 HIG's caution that frequent alerts signal bad design is useful for reviewing any confirmation dialogs in the app.

### Gaps

- I didn't read the 1987 scan itself (it is over 10 MB and wouldn't fetch). The 1987 principle list comes from a table-of-contents summary, and the detailed text above is from the 1992 edition. The wording is probably similar but not verified.
- I didn't check Tognazzini's earlier list from his time at Apple (for example _Tog on Interface_, 1992). The asktog list is his 2014 revision. I found no source confirming his authorship role in the 1987 HIG, so I make no claim about it.

---

## 2. How did the HIG evolve: iOS 7 (clarity, deference, depth), the 2025 Liquid Glass foundations (hierarchy, harmony, consistency), and the current HIG's principles and topic pages?

### Takeaway

The HIG went from desktop-metaphor principles (1987–1990s), to iOS 7's three themes (2013: deference, clarity, depth), to the Liquid Glass trio of hierarchy, harmony and consistency (WWDC25, June 2025). On **8 June 2026** Apple "reintroduced" a top-level Design principles page with eight groups: Purpose, Agency, Responsibility, Familiarity, Flexibility, Simplicity, Craft and Delight. The current topic pages consistently say:

- get people to content immediately;
- teach by doing and with contextual tips, not up-front tutorials;
- use defaults instead of settings;
- keep modals rare and short;
- ask for permission only in context, with a specific reason;
- delay sign-in;
- show something while content loads;
- treat empty states as a moment to guide people.

### Cited Findings

**iOS 7 (2013)**

- The iOS 7 themes were **Deference** (the UI "never competes with" the content), **Clarity** (legible text, precise icons, subtle adornment, "sharpened focus on functionality") and **Depth** (visual layers and realistic motion that aid understanding). Apple described the change as muting physical realism (skeuomorphism) while making motion more realistic. — [Apple, iOS 7 UI Transition Guide (archive)](https://developer.apple.com/library/archive/documentation/UserExperience/Conceptual/TransitionGuide/index.html)

**WWDC25 / Liquid Glass (June 2025): hierarchy, harmony, consistency**

- Apple's Liquid Glass overview says the goal is interfaces that "establish hierarchy, create harmony, and maintain consistency across devices and platforms". — [Apple, Liquid Glass technology overview](https://developer.apple.com/documentation/technologyoverviews/liquid-glass)
- Its checklist includes:
  - a layout and navigation that put "the most important content in focus";
  - organisation consistent with other apps;
  - standard iconography and "predictable action placement";
  - judicious colour in controls. — [Apple, Liquid Glass overview](https://developer.apple.com/documentation/technologyoverviews/liquid-glass)
- WWDC25 "Get to know the new design system" (session 356):
  - "hierarchy should be expressed through layout and grouping" rather than decoration;
  - mixing persistent and contextual UI blurs hierarchy;
  - the UI should stay "unobtrusive" when it isn't needed;
  - one layout, hierarchy or interaction decision should carry across every device. — [WWDC25 session 356](https://developer.apple.com/videos/play/wwdc2025/356/)
- A third-party mirror quotes the 2025 HIG hierarchy wording as making controls "elevate and distinguish the content beneath them", and its harmony principle as aligning with the concentric design of hardware and software. I couldn't verify this on Apple's live HIG, which has since replaced that framing. — [CreateWithSwift summary](https://www.createwithswift.com/liquid-glass-redefining-design-through-hierarchy-harmony-and-consistency/)

**Current HIG Design principles (page change log: "June 8, 2026, Reintroduced design principles")** — [Apple HIG: Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles)

- **Framing:** the principles are "tools to help you weigh competing priorities", not rules.
- **Purpose:**
  - Create value: ask what the product is for.
  - Keep focused: make the most important features "truly great".
  - Find new ways to solve the problem rather than re-creating existing solutions.
- **Agency:**
  - **Stay out of the way:** get people directly to the task or content; designs should be "unobtrusive and present when people need them".
  - **Give people the freedom to explore:** don't lock them into flows or modes; when a guided flow is needed, make it "easy to skip or escape".
  - **Help people recover from mistakes:** knowing actions are reversible makes people feel free to explore. "Build forgiveness into your design."
- **Responsibility:**
  - Be transparent: give a clear reason when asking for permission.
  - Collect only what's needed and anticipate misuse.
- **Familiarity:**
  - "Use concepts that people know": draw on the real world and other software "to make your interface feel familiar and intuitive".
  - Keep visuals and interactions consistent; consistency helps people learn faster and trust that new interactions will behave as expected.
  - Give clear feedback: show when controls are available and when content changes, and use system patterns for alerts.
- **Flexibility:**
  - Design for everyone, with accessibility from the start.
  - Preserve context by keeping content and controls in "consistent, predictable positions" and using natural animation in transitions.
  - Support varied input: voice, touch and keyboard.
  - Give each platform the same care.
- **Simplicity:**
  - "Simplicity isn't minimalism": keep the important things close and let the rest fall away.
  - Be concise.
  - Establish hierarchy so people know "where they are and what comes next".
- **Craft:**
  - Quality sets the tone.
  - Prototype early and discard what doesn't work.
  - Test in real-world settings.
  - "Shipping isn't the finish line."
- **Delight:**
  - Name the emotion you want to inspire (a fitness app energises, a meditation app calms).
  - Create defining moments, even in an error message.
  - "Don't mistake delight for decoration."
  - Delight is the sum of the whole: freedom to act, safety to explore, familiar metaphors.

**Onboarding (change log: June 2024, June 2023)** — [Apple HIG: Onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding)

- Ideally people understand the app "simply by experiencing it". If onboarding is needed, make it "fast, fun, and optional". Onboarding comes after launch and is not part of it.
- **Teach through interactivity:** let people safely try the action, feature or mechanic rather than watch instructional material.
- **Prefer context-specific tips to a single onboarding flow,** and put instructions near the part of the UI they describe (TipKit).
- **If a prerequisite flow is unavoidable,** keep it brief and enjoyable, without much to memorise. Teaching too much overwhelms people.
- **Tutorials should be optional.** If someone skips one, don't show it again on later launches, but keep it findable in help, account or settings.
- **Teach your app, not the device.**
- **Splash screens:** keep them brief, and don't make people wait for downloads before they can interact.
- **Licences:** keep licensing details out of onboarding and let the App Store show agreements.
- **Setup:** postpone nonessential setup and customisation, and give reasonable defaults so most people can start immediately.
- **Permissions:** ask during onboarding only if the app can't function without the permission; otherwise ask when people first use the feature that needs it.
- **Ratings and purchases:** let people experience the app before prompting for either.

**Launching and loading** — [Apple HIG: Launching](https://developer.apple.com/design/human-interface-guidelines/launching); [Apple HIG: Loading](https://developer.apple.com/design/human-interface-guidelines/loading)

- "Launch instantly." People "don't want to wait more than a couple of seconds".
- Restore previous state, down to the scroll position, so people "continue where they left off".
- The launch screen should look nearly identical to the first screen and isn't for branding: "Don't advertise."
- Loading: "The best content-loading experience finishes before people become aware of it."
  - Show something as soon as possible (placeholders).
  - Let people do other things while content loads.
  - For long waits, show tips or new features.
  - Use determinate progress when the duration is known and indeterminate when it isn't.

**Settings (change log: June 2024)** — [Apple HIG: Settings](https://developer.apple.com/design/human-interface-guidelines/settings)

- People "expect apps and games to just work".
- Aim for defaults that give "the best experience to the largest number of people".
- "Minimize the number of settings you offer." Too many feel less approachable and make any one setting hard to find.
- Don't use settings to collect information you can detect yourself (connected accessories, Dark Mode).
- Don't duplicate system-wide settings such as accessibility.
- Put general, infrequently changed options in a settings area.
- Put **task-specific options in the screen they affect** (show or hide, reorder, filter). Moving them to settings disconnects them from their context.

**Modality (change log: Dec 2023)** — [Apple HIG: Modality](https://developer.apple.com/design/human-interface-guidelines/modality)

- "Present content modally only when there's a clear benefit."
- Keep modal tasks "simple, short, and streamlined". Avoid a modal that "feels like an app within your app". If there are sub-views, give a single path through them.
- Always provide an obvious dismiss control (iOS: a top-toolbar button or swipe down).
- Confirm before closing a modal would lose user-created content.
- Give the modal a title that names its task.
- Don't stack modals, and never show two alerts at once.

**Feedback** — [Apple HIG: Feedback](https://developer.apple.com/design/human-interface-guidelines/feedback)

- Feedback helps people know what's happening, discover what to do next, understand results and avoid mistakes. Clear, consistent feedback can make an app "feel intuitive and encourage deeper exploration".
- Match how intrusive the feedback is to how significant it is: passive status for routine information, interruption only for warnings such as data loss.
- Combine colour, text, sound and haptics so feedback is accessible.
- Put status next to the item it describes (Mail's unread count in the toolbar).
- Use alerts sparingly; they lose impact.
- Warn only about **unexpected**, irreversible data loss. The Finder doesn't warn every time you trash a file.
- Confirm only significant completions; people expect success and need to hear mainly about failure.
- Explain why a command can't be carried out.

**Undo and redo** — [Apple HIG: Undo and redo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo)

- Undo lets people "explore and experiment safely as they learn".
- Help people predict what will be undone, for example "Undo Typing".
- Show the result, scrolling to it if needed.
- Allow many undos, and consider batch revert.

**Privacy and permission requests** — [Apple HIG: Privacy](https://developer.apple.com/design/human-interface-guidelines/privacy)

- Request only what you need. Asking for data "before a person shows interest in the feature" harms trust.
- Ask "only when your app clearly needs access", ideally when someone actually uses the feature. Avoid asking at launch unless the app can't work without it.
- **Purpose strings:**
  - write a short, specific, active sentence;
  - good example: "The app records during the night to detect snoring sounds";
  - bad, vague example: "Microphone access is needed for a better experience";
  - bad, no reason given: "Turn on microphone access".
- **Pre-alert screens:**
  - one button only, and it must open the system alert;
  - no "Allow"-styled button;
  - no way to skip past the system prompt;
  - nothing that manipulates people (App Review rejects such screens).

**Managing accounts** — [Apple HIG: Managing accounts](https://developer.apple.com/design/human-interface-guidelines/managing-accounts)

- "Delay sign-in for as long as possible." People abandon apps that force sign-in before anything useful; let them browse first (shopping example).
- Explain briefly why an account is needed.
- If you let people create an account, also let them delete it from inside the app, and make the deletion easy to find.

**Writing and empty states (change log: Dec 2025, new page Feb 2023)** — [Apple HIG: Writing](https://developer.apple.com/design/human-interface-guidelines/writing)

- Voice and tone:
  - Define a voice with a list of common terms.
  - Vary the tone with context: reaching a goal is different from hitting a payment error.
- Clarity:
  - Be clear; use fewer words; read your writing out loud.
  - Use plain language without jargon.
  - Put the most important information first.
- Labels:
  - Make labels action-oriented with verbs: "Send" beats "Let's do it!"
  - Build consistent language patterns, starting flows with "Get Started".
  - Use possessives sparingly: "Favorites", not "Your Favorites". Avoid "we".
- Empty states: "Provide clear next steps on any blank screens." An empty state is a chance to welcome and educate people.
- Errors:
  - Show them close to the problem, without blame, and say how to fix it.
  - Example: "Choose a password with at least 8 characters" rather than "too short".
- Show hint text in form fields.

**Offering help / tips (change log: Sept 2023)** — [Apple HIG: Offering help](https://developer.apple.com/design/human-interface-guidelines/offering-help)

- "The most effective experiences are approachable and intuitive"; contextual help is for when it's needed.
- Don't bloat help by explaining standard components. Orient people quickly on any unique control, preferring animation or graphics.
- **Tips:**
  - Use them for simple features. A feature needing more than three actions is probably too complicated for a tip.
  - Keep them to one or two sentences, action-oriented, and not promotional.
  - Use eligibility rules so people who already use a feature don't see its tip, and limit how often tips appear.

### Inferences

- **Differences between the current HIG and older versions:**
  - From 2013 to 2025 the HIG framed design mainly as visual themes (iOS 7's deference, clarity, depth; 2025's hierarchy, harmony, consistency).
  - The June 2026 page goes back to broad, human-centred principles. Agency echoes 1987's user control and forgiveness; Familiarity echoes metaphors and consistency; Responsibility adds privacy and transparency, which are absent from 1987.
  - The word "reintroduced" implies the HIG had gone a period without such a page. I believe it was dropped in the 2022 HIG rewrite, but I haven't verified that.
- **Where the old and new guidance agree:**
  - Forgiveness and undo are presented as what makes exploration, and therefore self-teaching, possible (1992 Forgiveness; 2026 Agency; Undo page).
  - Old WYSIWYG and new Settings guidance both favour putting options where they take effect.
  - Modelessness (1992) and Modality (2023) both ask for few, short, clearly marked, easily exited modes.
- **For the music-practice app:**
  - Open straight into a playable tool or today's practice, not a tour.
  - Teach each tool with one contextual tip next to its unusual control.
  - Ask for microphone access when someone first presses a "listen"/record button, with a specific reason sentence.
  - Let people use tools before signing in, and ask for an account when they save, sync or post to the community.
  - Put tempo, key and similar options inside the tool, not in a settings page.
  - Restore the last tool and its state on return.
  - Use empty calendar, library or lesson states to suggest a first action.
  - Keep the AI builder from feeling like "an app within your app": give it a single path and an obvious way out.

### Gaps

- The current HIG has no dedicated "Empty states" page that I found. The guidance sits in the Writing page (and possibly the Content or Collections pages, which I didn't read).
- I couldn't verify the exact 2025 HIG wording for hierarchy, harmony and consistency on Apple's live site (only through a third-party mirror and blogs), because the HIG landing page has since changed.
- I didn't check whether Apple archived a pre-2022 iOS HIG "Design principles" page (aesthetic integrity, consistency, direct manipulation, feedback, metaphors, user control). That page existed in the 2017–2021 iOS HIG from memory, but it isn't sourced here.

---

## 3. What do WWDC design talks say (Essential Design Principles 2017, Designing Fluid Interfaces 2018, Qualities of Great Design 2018, Writing for Interfaces 2022)?

### Takeaway

Apple's WWDC talks define "intuitive" as a design that **matches people's mental models**. They teach a set of perceptual principles drawn from the physical world (wayfinding, feedback, visibility, consistency, mental models, proximity, grouping, mapping, affordance, progressive disclosure, symmetry) and stress that these must be balanced against each other. The fluid-interfaces talk adds rules for motion and gesture: respond instantly, be interruptible and redirectable, keep spatial consistency, hint where a gesture will lead, keep it lightweight and amplified, and track the finger one-to-one. The writing talk frames UI text around purpose, anticipation, context and empathy.

### Cited Findings

**"Essential Design Principles", WWDC17 session 802 (Mike Stern), using an airport, car, hotel and restaurant as running examples** — [WWDC17 802](https://developer.apple.com/videos/play/wwdc2017/802/)

- **Why principles:** they "tell us why we should do those things", not how. Underneath are basic needs: to feel safe, to understand, to be in control, and to enjoy.
- **Wayfinding:** answers "where am I? Where can I go?" An app's interface is "one big old wayfinding system": the navigation title and selected tab show where you are. Knowing you can return somewhere familiar and start over is reassuring.
- **Feedback:** four kinds, as in cars: status, completion, warning and error.
  - Every action should give some confirmation, and feedback must be clear, immediate and understandable.
  - Inline form validation lets people correct course before an error.
  - Infer what someone intended and do something reasonable.
  - Designing static screens makes it easy to forget that interaction is a back-and-forth conversation; feedback answers people's "unspoken questions".
- **Visibility:** usability improves when controls and information are clearly visible (Mail's badges; the Clock app's tab bar). It has to be weighed against clutter, so surface key status at higher levels.
- **Consistency:**
  - Be consistent with the right thing: the symbol _iOS users_ know beats your cross-platform brand glyph.
  - Inconsistency in simple things like icons and labels trips people up.
  - Internal consistency (a limited set of fonts, colours and glyph styles) signals integrity and takes "self-control and restraint".
- **Mental models:**
  - When a system matches our mental model, "we perceive the system to be intuitive"; when it doesn't, we call it unintuitive.
  - The "Morty faucet" story: a designer's clever new model that looks like a normal faucet but behaves differently.
  - Changing people's mental model of a long-lived product is risky.
- **Proximity:** the closer a control is to the object it affects, the more people assume they're connected.
- **Grouping:** clusters of related controls give a design its structure (Keynote, Sketch).
- **Mapping:** controls should resemble what they affect; when mapping is unclear, labels appear ("a telltale sign").
  - Use horizontal sliders for horizontal properties and dials for rotation.
  - "The best mapping is the most direct mapping": direct manipulation.
- **Affordance:** it is the relationship between a person and an object, not a property of the object, so it varies between people. Interfaces must make the possible actions clear, through abstraction (a filled circle on a line) or animation (Weather's slide-up).
- **Progressive disclosure:** ease people from simple to complex, using the 80/20 rule to hide the less-used 80%. This also keeps novices from changing settings they don't understand ("the call from a parent"). The risk is burying functionality.
- **Symmetry:** reflectional symmetry for balance, translational symmetry (repetition) for order.
- **Balance:** "Too much feedback is annoying. Too much visibility is distracting." Too much progressive disclosure makes work slow. Use judgement.

**"Designing Fluid Interfaces", WWDC18 session 803 (Chan Karunamuni, Marcos Alonso, Nathan de Vries)** — [WWDC18 803](https://developer.apple.com/videos/play/wwdc2018/803/)

- **Goal:** a fluid interface feels like "an extension of your mind", "in sync with your thought". People are fluid, so interfaces must respond to that.
- **Response:** people are extremely sensitive to latency. Look for delays and timers everywhere, not just in swipes.
- **Interruptible and redirectable:**
  - Thought and gesture should run in parallel. With redirection you "think it with the gesture", which is faster than planning first.
  - The iPhone X home gesture is one gesture that can turn into home, multitasking or app switching mid-flight.
  - This aids discovery: new gestures are found "along the path of an existing gesture".
- **Spatial consistency:** things should leave and return along symmetric paths (iOS navigation push and pop), and each element should have a consistent place.
- **Hint in the direction of the gesture:** Control Center modules grow towards their final state as you press. Hinting makes gestures "expected, and predictable" and can teach, for example a bounce suggesting a firmer press.
- **Lightweight input, amplified output:** a short flick carries momentum, as in scrolling.
- **Rubber-banding** softly signals boundaries.
- **One-to-one tracking:** content stays attached to the finger.
- **Physics:** borrow believable physical behaviour (cars, thrown objects), which is familiar without being a simulation. Use projection from velocity plus deceleration to predict where a thrown item should land.

**"The Qualities of Great Design", WWDC18 session 801 (interviews with 13 Apple designers)** — [WWDC18 801](https://developer.apple.com/videos/play/wwdc2018/801/)

- Quality "isn't about the UI", it's about the moment and the people. Quality things don't make people "feel uncomfortable, or dumb, or inconvenienced", and they "make it easier to get things done".
- Great designs are "considered", with nothing random. Craftsmanship shows in small details such as uneven gaps.
- Quality is "all about care": put yourself in the other person's shoes and design for the audience, not for yourself.

**"Writing for interfaces", WWDC22 session 10037** — [WWDC22 10037](https://developer.apple.com/videos/play/wwdc2022/10037/)

- Words include their structure, timing and the feeling they leave. When writing works with the design, "you may not even notice them".
- The four concepts are **Purpose, Anticipation, Context and Empathy**.
  - **Purpose:** every screen (and every step of a flow) needs a purpose. People don't read in order, so headers and buttons must be clear. "You can tell people the purpose of a screen; it's not a secret!" For example, a Wind Down intro explains why the feature helps.
  - **Anticipation:** treat UI text as a conversation and anticipate the likely choice. The alarm-edit sheet puts "Change Next Alarm Only" first.
  - **Voice and tone:** develop the voice first, then vary the tone.
- Consider writing early in the design process, not as an afterthought. "Read your writing out loud."

### Inferences

- The 2017 talk gives the clearest Apple account of the mechanism behind "intuitive": match the mental model people bring, and make the possible actions, current state and results visible. This lines up with Raskin (section 5) and Norman (section 4).
- **For the music-practice app:**
  - **Wayfinding:** a persistent indicator of where you are (Library > Tool), plus a stable "home".
  - **Mapping:** use horizontal sliders for tempo and dials for things that are naturally circular, like the circle of fifths. Fretboard and keyboard views should match the instrument's real orientation.
  - **Proximity:** put a tool's controls next to the visual they change.
  - **Progressive disclosure:** show the core 20% of each tool (start, tempo, key) and reveal advanced options on demand.
  - **Fluid interfaces:** for timing-critical tools, latency is the dominant quality factor, since the talk explicitly compares it to playing an instrument. Drag-to-adjust controls should track one-to-one and be interruptible.
  - **Writing:** give every screen of the AI builder flow a stated purpose and verb-labelled buttons.

### Gaps

- I didn't review WWDC talks named "Intentional design", "Design for spatial input" (WWDC23) or the haptics talks, or any WWDC onboarding-specific talk. I couldn't confirm a session titled "Intentional design" exists.
- I only partly extracted the Context and Empathy sections of the WWDC22 writing talk (only their headings and closing are captured); see the HIG Writing page for the equivalent guidance.

---

## 4. Don Norman (former Apple VP of Advanced Technology): affordances, signifiers, mapping, constraints, feedback, conceptual models, the gulfs, and error design

### Takeaway

Norman's _Design of Everyday Things_ (revised 2013) makes **discoverability and understanding** the goals. It supports them with affordances (what actions are possible), **signifiers** (perceivable cues to those actions, which the revised edition calls more important for designers), mappings, constraints, feedback and a sound conceptual model. These close the **gulf of execution** (how do I do it?) and the **gulf of evaluation** (what happened, and what state is it in?). Errors divide into slips, prevented with constraints, good defaults and forgiving input, and mistakes, which come from a wrong mental model and are prevented with clearer conceptual models.

### Cited Findings

- In the 2013 revised edition Norman added **signifiers**: "Affordances define what actions are possible", and signifiers are perceivable signals of what can be done. "Signifiers are of far more importance to designers than are affordances" (Norman, 2013). He says affordances confuse matters for virtual objects. — [Norman, Preface to the revised edition, jnd.org, 22 Apr 2013](https://jnd.org/preface-design-of-everyday-things-revised-edition/)
- Other changes in the revised edition: a section on culture affecting "natural" mappings; a chapter retitled to cover constraints, discoverability and feedback, with forcing functions split into lock-in and lock-out; a new human-centred design chapter (the double diamond, activity-centred design); and a heavily revised errors chapter. That chapter divides slips into action-based slips and memory lapses, and mistakes into rule-based, knowledge-based and memory-lapse mistakes, all linked to the seven stages of action. It also pairs the seven stages with three levels of processing, emotion included. — [Norman preface, jnd.org](https://jnd.org/preface-design-of-everyday-things-revised-edition/)
- The book's core rules, as summarised in a catalogue record: make things visible, exploit natural relationships between function and control, and use constraints intelligently. (I found this through a search result and didn't open the record.) — [Smithsonian Libraries catalogue record](https://www.si.edu/object/siris_sil_1091646)
- Secondary summaries say the revised edition treats discoverability as the top goal, supported by six principles: affordances, signifiers, constraints, mappings, feedback and conceptual models. This is lower confidence (a student review). — [BYU Design Review](https://www.designreview.byu.edu/collections/exploring-the-design-of-everyday-things)
- **The gulfs.** The terms come from Hutchins, Hollan and Norman's 1986 chapter on direct manipulation in _User Centered System Design_, and Norman later explained them in _DOET_.
  - The **gulf of execution** is the difficulty of working out how to act: "Taking action to accomplish a specific goal."
  - The **gulf of evaluation** is the difficulty of reading the system's state: "Understanding the state of the system."
  - To bridge them, use familiar designs that match people's mental models, labels that reflect the control's current state, and state cues that don't depend on colour or label position alone. Correct evaluation makes the next action obvious. — [Whitenton, NN/g, 11 Mar 2018](https://www.nngroup.com/articles/two-ux-gulfs-evaluation-execution/)
- **Slips and mistakes.**
  - A slip is intending one action and doing another, typically "on autopilot", so it affects experienced users.
  - A mistake is pursuing the wrong goal because of an inaccurate mental model.
  - To prevent slips: use constraints (for example, a date picker that can't put the return before the departure), suggestions (recognition over recall), good defaults, and forgiving formatting that accepts input however it's typed. — [Laubheimer, NN/g, 23 Aug 2015](https://www.nngroup.com/articles/slips/)
- Apple's own talks draw on the same vocabulary: mental models, mapping, affordance as a relationship, feedback and visibility. — [WWDC17 802](https://developer.apple.com/videos/play/wwdc2017/802/)

### Inferences

- In Norman's terms, "needs no explanation" means good **signifiers** (no hidden gestures or unlabelled icons), **natural mapping**, **constraints** that make wrong actions impossible, **immediate feedback**, and a **conceptual model** the interface consistently reflects.
- **For the music-practice app:**
  - Every practice tool should answer both gulfs at a glance: an obvious primary action (a big play/start control as signifier) and a visible state (running or stopped, current BPM, which mode).
  - Constraints, such as a tempo range limited to musical values or the calendar refusing impossible slots, prevent slips.
  - Undo prevents slips from turning into lost work.
  - Mistakes, such as misunderstanding what the AI builder will produce, need a clearer conceptual model: show examples or a preview, not more warnings.

### Gaps

- I didn't read the full text of _DOET_ (revised 2013). The definitions of each principle come from Norman's preface, NN/g and secondary summaries. The canonical list ("seven fundamental principles", including the seven stages of action) isn't verified against the book.
- I didn't find or verify Norman's own article "Signifiers, not affordances" (the jnd.org URL returned 404), or a source for his exact Apple title and years. The "former Apple VP of Advanced Technology" description comes from the brief and is not independently sourced here.

---

## 5. What does "intuitive" actually mean in this literature?

### Takeaway

Across Raskin, Apple and Norman, "intuitive" means **familiar**: an interface feels intuitive when it uses skills and mental models people already have, through consistency with conventions and real-world metaphors, and when its signifiers, feedback and forgiveness let people learn the rest safely by trying. It is not an inherent property, and it pulls against novelty.

### Cited Findings

- Raskin (1994): a feature is "intuitive" insofar as it resembles something the user has already learned. In the HCI sense, "intuitive" is an "almost exact synonym of 'familiar'" (Raskin). He proposes "Intuitive = uses readily transferred, existing skills." — [Raskin, "Intuitive Equals Familiar", _Communications of the ACM_ 37:9, Sept 1994](https://asktog.com/papers/raskinintuit.html)
- Raskin's evidence: a computer-literate teacher who had never seen a mouse lifted it, waved it in the air and turned its ball. Once shown that it moves on the desk and that the top is a button, she used it at once, because the direction it moved the cursor matched the joysticks and pencils she knew. Even the mouse was not intuitive; it was learned. — [Raskin 1994](https://asktog.com/papers/raskinintuit.html)
- Raskin's warning: demanding "intuitive" designs preserves the status quo, because a substantially better interface must differ and so can't be familiar. The quality commonly called intuitive "may well turn out to be one of the worst" a new paradigm can have. Usability-lab "intuitiveness" scores (tasks completed and help look-ups early in use) really measure familiarity. — [Raskin 1994](https://asktog.com/papers/raskinintuit.html)
- Apple (2017): when a system matches our mental model, we perceive it as intuitive. Because mental models are built from personal experience, they differ between people, and changing them is risky. — [WWDC17 802](https://developer.apple.com/videos/play/wwdc2017/802/)
- Apple (2026): "Use concepts that people know". Real-world and software knowledge makes an interface "feel familiar and intuitive", and consistency helps people learn more quickly. — [Apple HIG: Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles)
- Apple (1992): consistency lets people transfer knowledge and skills between applications, and metaphors give people "a set of expectations to apply" (Apple, 1992). — [Macintosh HIG: Consistency](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-20.html?html=true); [Macintosh HIG: Metaphors](https://discmaster.textfiles.com/file/31918/Apple%20Developer%20Reference%20Library%20%28December%201999%29%20%28Disk%202%29.iso/pc/technical%20publications/mac/higuidelines/higuidelines-17.html?html=true)
- Apple's Feedback page ties intuitiveness to feedback: clear, consistent feedback "can make your app or game feel intuitive and encourage deeper exploration". — [Apple HIG: Feedback](https://developer.apple.com/design/human-interface-guidelines/feedback)
- Apple's Onboarding and Offering help pages treat explanation as the fallback. Ideally people understand the app "simply by experiencing it", and help is "when necessary". — [Apple HIG: Onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding); [Apple HIG: Offering help](https://developer.apple.com/design/human-interface-guidelines/offering-help)
- Tognazzini on habitual vs one-off use: single-use products should favour learnability and habitual products efficiency, and long-term learning should be studied too. — [asktog](https://asktog.com/atc/principles-of-interaction-design/)
- The 2018 fluid-interfaces talk ties natural feel to familiar physics: motion borrowed from the physical world feels "familiar, or relatable, or even believable". — [WWDC18 803](https://developer.apple.com/videos/play/wwdc2018/803/)

### Inferences

- "Intuitive" can be built from three things:
  1. **Familiarity:** borrow conventions people already know, from the platform (standard icons, labels, gestures) and from the domain. For musicians that means real instrument layouts, standard notation, metronome conventions, and DAW-style transport controls (play/stop, loop).
  2. **Self-revealing design:** signifiers, visible state, mapping and immediate feedback let people work out the rest.
  3. **Safe exploration:** undo, no lost work, escapable flows, so people learn by trying instead of reading.
- Raskin's caution matters for an AI tool builder and novel practice tools. Where a tool is new by nature, the HIG's answer is a short interactive hint at the point of use (a tip or animation), not a tutorial, and reusing familiar parts (play button, slider, piano roll) for everything that doesn't need to be new.
- Practice apps are habitual products, so in Tog's terms efficiency for returning users matters as much as first-run learnability. Examples: restoring state, remembering the last tempo, quick resume from the calendar.

### Gaps

- No primary Apple document defines "intuitive" formally. The definitions above are Raskin's, plus Apple's statements in WWDC17 and the 2026 HIG.
- I found no empirical studies in this source set that measure "intuitiveness" for music or learning apps specifically.
