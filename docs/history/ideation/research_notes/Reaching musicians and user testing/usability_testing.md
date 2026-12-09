# Small moderated usability tests for Practice Lab's first three minutes (solo developer playbook)

Researched 3 December 2026. Many tool prices come from third-party trackers that disagree with each other; these are flagged where they occur. Check the vendor's pricing page before paying.

## How many participants, and when 8 makes sense

### Takeaway

Five users per round finds most problems in a single-audience test. Several rounds of five, with fixes in between, beat one large study. If the app serves clearly different groups (for example, beginners against experienced players, or guitarists against pianists), NN/g suggests 3–4 users per group, which gives 6–8 for two groups. Krug's simpler rule is 3 users a month, every month.

### Cited Findings

- Nielsen's model: problems found = N × (1 − (1 − L)^n), with a typical L of 31%. Returns fall off steeply, and by the fifth user findings mostly repeat. — [NN/g, Why You Only Need to Test with 5 Users](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/)
- Finding nearly all problems takes about 15 users. NN/g recommends three rounds of 5 instead: round 1 finds about 85%, then you fix and retest. — [NN/g](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/)
- For distinctly different user groups: 3–4 users per group for two groups, and 3 per group for three or more, because behaviour overlaps across groups. — [NN/g](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/)
- Krug (Rocket Surgery Made Easy): one morning a month, 3 participants, then a same-day debrief where each observer lists the three most serious problems. He argues almost anyone can find most problems. — [Creative Bloq interview](https://www.creativebloq.com/netmag/steve-krug-diy-usability-testing-6116958); [freeCodeCamp summary](https://www.freecodecamp.org/news/the-well-kept-secret-behind-great-ux-usability-testing-b788178a64c3/); [Coding Horror](https://blog.codinghorror.com/low-fi-usability-testing/)
- Krug's book includes a sample test script and consent form, and his site (sensible.com) offers downloadable scripts and checklists. — [Creative Bloq](https://www.creativebloq.com/netmag/steve-krug-diy-usability-testing-6116958)

### Inferences

- For Practice Lab, a first round of 5 mixed musicians fits the "first three minutes" question, since the Library prompt and the sign-in card look the same to everyone. Use 6–8 only to cover two clear segments, such as beginner/returning players against intermediate/advanced players, or mic-heavy instruments (guitar, voice, wind) against piano/keyboard, where the tuner and mic rhythm tools may behave differently.
- Better plan: round 1 with 5 people, fix the worst problems, then round 2 with 3–5 different people. That follows NN/g's iterative advice better than 8 people in one go.

### Gaps

- No source quantifies how much instrument type changes first-visit usability findings. The segmenting rule above is NN/g's general rule applied to this case.

## Recruiting musicians cheaply, screening, and paid panel costs

### Takeaway

For 5–8 consumer musicians, free channels are the cheapest: the developer's own community, teachers and their students, local music schools, Reddit/Discord, and friends of friends. Paid panels add a fee per session ($30–$49+) on top of the incentive. Prolific is cheapest for unmoderated tasks but is built for surveys and tasks rather than live sessions.

### Cited Findings

- **User Interviews:** pay-as-you-go about $49 per moderated session and $98 per unmoderated session, with incentives billed on top from a prepaid balance (one analysis adds a 3% fee on them). In late 2026 it introduced credits-based subscriptions. — [Capterra pricing](https://www.capterra.com/p/169122/User-Interviews/pricing/); [PricingSaaS](https://pricingsaas.com/companies/userinterviewsinc); [User Interviews pricing page](https://www.userinterviews.com/pricing?utm_id=b2saas). All-in estimates of about $100 per consumer participant come from a third-party blog. — [UXtweak](https://blog.uxtweak.com/user-interviews-pricing/)
- **Respondent:** you pay only for qualified participants who complete. Pricing is partly custom, and the help centre lists a 3% processing fee. Third-party figures conflict: about $30 flat per completed session ([CleverX](https://cleverx.com/blog/respondent-io-pricing-plans-and-costs-explained-2026)) against $39 per B2C credit ([TrustRadius](https://www.trustradius.com/compare-products/respondent-io)). — [Respondent help: pricing](https://help.respondent.io/en/articles/7277356-pricing-details-for-researchers). Participants receive the incentive minus 5%. — [Respondent help](https://help.respondent.io/en/articles/12552545-what-to-expect-from-your-earnings)
- **Prolific:** minimum pay of £6 / $8 an hour, $12/hour recommended, plus a platform fee of 42.857% of rewards for corporate customers (33.3% for academia). — [Prolific researcher help](https://researcher-help.prolific.com/en/articles/445239-what-is-your-pricing); [Deciding on a reward](https://researcher-help.prolific.com/en/articles/445266-deciding-on-a-reward)
- **UserTesting:** its own plans page snippet shows $149/session (10-session minimum), but most third-party sources say it is sales-led, with median annual contracts around $39,870. Too expensive for a solo developer. — [UserTesting plans](https://usertesting.com/plans/platform); [Vendr](https://www.vendr.com/marketplace/usertesting)
- **Maze:** a free plan exists. Sources conflict on whether the $99/month Starter plan still exists: PricingSaaS logged its removal in April and June 2026, while others still list it. The free plan has limits on studies and blocks (reduced from 10 to 7 blocks). — [PricingSaaS diff 2026W27](https://pricingsaas.com/companies/maze/diffs/2026W27); [Maze help](https://help.maze.co/hc/en-us/articles/4408079476499)

### Inferences

- Suggested screener (my own synthesis, not from a single source): (1) Which instrument(s) do you play, and for how long? (2) Self-rated level: beginner / returning / intermediate / advanced. (3) How often did you practise in the last 2 weeks? (4) Do you take lessons or teach? (5) Which practice apps or tools do you use now (metronome, tuner, Yousician, Simply, Soundslice, YouTube...)? (6) Device you'd normally practise with (phone, tablet, laptop). (7) Can you join a video call from a quiet room with your instrument, using a laptop/desktop with Chrome? (8) Have you used practicelabmusic.com before? (screen out yes, or anyone who knows the developer well). Mix in a decoy answer to filter people who just say yes to everything.
- Cheap channels, roughly best first: music teachers (one teacher can supply several students across levels); local music schools and community bands/choirs; subreddits such as r/guitar, r/piano, r/WeAreTheMusicMakers and instrument-specific Discords (check each one's self-promotion rules); friends of friends who aren't close to the developer. Paid panels make sense only if free channels can't fill a segment within about two weeks.
- At about $49 platform fee plus about $50 incentive, 5 sessions via User Interviews would cost about $500. Recruiting yourself costs only the incentives, about $250.

### Gaps

- No panel publishes how many musicians it has or how hard musicians are to recruit. Couldn't confirm current official Respondent per-session fees or whether Maze Starter still exists.

## Incentives for 30–45 minute sessions

### Takeaway

The going rate for a moderated 30–45 minute consumer session is about $30–$75 as a gift card, with about $50 the most common anchor. Unmoderated 15–30 minute tests pay about $20–$50.

### Cited Findings

- dscout baseline: $50 for a 30-minute session. — [dscout help](https://help.dscout.com/usability-tests/what-are-usability-tests-in-dscout/how-much-should-a-usability-test-pay)
- Lyssna: $20–50 for a 15–30 minute unmoderated test; $50–100 for a 30–60 minute moderated one. — [Lyssna, Apr 2026](https://www.lyssna.com/blog/incentives-for-research-participants/)
- Great Question: $30–50 for a 30–45 minute unmoderated consumer test; $75–150 for a 60-minute moderated interview. — [Great Question](https://greatquestion.co/blog/the-complete-guide-to-research-incentives)
- GitLab's internal policy: $30 for a 25–30 minute unmoderated test. — [GitLab handbook](https://handbook.gitlab.com/handbook/product/ux/research-operations/participation-gratuities/)
- User Interviews suggests letting participants choose their gift card, and offers an incentive calculator. — [User Interviews guide](https://userinterviews.com/blog/the-ultimate-guide-to-user-research-incentives); [calculator](https://www.userinterviews.com/blog/the-user-research-incentive-calculator)
- Respondent's baseline for a 1-hour in-home general-population interview is $200 (a high-end reference). — [Respondent blog](https://www.respondent.io/blog/what-is-the-right-incentive-to-recruit-a-great-research-participant)

### Inferences

- For Practice Lab: about $40–50 for 30–40 minutes moderated, or offer a choice of a gift card or 3–6 months of the paid tier. Free Pro months cost little but only appeal to people already interested. They may also bias participants towards liking the app, so a cash-like option is better for neutral recruits. Teachers could get a free classroom or Pro account instead.

### Gaps

- No published data on how product credits compare with gift cards for show-up rates or bias.

## Session structure, script, and tasks for first-impression testing

### Takeaway

Use think-aloud with realistic, goal-based tasks and a mostly silent facilitator. Start with a short first-impression probe on the Library page before any task. Follow Krug's script structure: intro, background questions, tasks, debrief.

### Cited Findings

- Think-aloud needs three things: representative users, representative tasks, and letting users talk. It's cheap and robust unless the facilitator puts words in users' mouths. NN/g calls it possibly "the single most valuable usability engineering method." — [NN/g, Thinking Aloud](https://www.nngroup.com/articles/thinking-aloud-the-1-usability-tool/)
- Prompt briefly and only when needed. Flag or discard sections where a prompt steered behaviour, and give no answers or leading cues. — [NN/g](https://www.nngroup.com/articles/thinking-aloud-the-1-usability-tool/)
- Krug's free downloadable script and consent form (sensible.com) are the standard DIY template. — [Creative Bloq](https://www.creativebloq.com/netmag/steve-krug-diy-usability-testing-6116958)
- Before a remote session starts, confirm that you and the participant see the same screen. — [UserTesting blog](https://www.usertesting.com/blog/remote-moderated-usability-tests)

### Inferences (draft 35-minute script for Practice Lab)

1. **Intro (3 min):** "We're testing the site, not you. There are no wrong answers. Please think aloud. I may not answer questions, so I can see what you'd do alone." Get recording consent on tape.
2. **Background (3 min):** instrument, how they practise now, which tools they use.
3. **First impression (2 min, five-second style):** Show the Library page for about 5–10 seconds, then hide it. Ask: "What is this site for? What could you do here? What would you click first?" Then let them look freely for about 60 seconds before any task. This captures first-click intent.
4. **Tasks (20 min), written as goals and avoiding the UI's own words ("build", "tool", "template", "warm-up", "Calendar"):**
   - T1: "You've noticed you rush when playing [your instrument]. Find something here that could help with that." Watch whether they type into the prompt, hit the sign-in card, notice suggested templates, or find the metronome that drops out.
   - T2: "Your instrument might be out of tune. Use this site to check it." (Microphone permission prompt and tuner.)
   - T3: "You have about 10 minutes before practice. Get started with something useful." (Tests whether they find "Start the 10-minute warm-up".)
   - T4: "Plan what you'll practise this week." (Calendar and routine planning.)
   - T5 (optional): "Try reading a rhythm and playing it on your instrument." (Mic rhythm reading.)
   - After each task, ask the Single Ease Question (see below), then "What did you expect to happen?"
5. **Debrief (5 min):** "What was most confusing? What, if anything, would bring you back? If you described this site to a bandmate, what would you say?" Then SUS or a short closing rating.

- Neutral prompts: "What are you thinking now?", "What do you expect that to do?", "What would you do if I weren't here?" Avoid "Did you see the warm-up button?" or "Was that easy?"

### Gaps

- Couldn't fetch the GOV.UK "running research sessions remotely" page (404, probably renamed). No primary sample script from GOV.UK was retrieved.

## What to measure and how to synthesise

### Takeaway

Measure per task: success (yes / with help / no), time to first value (the time from landing to first sound, such as the metronome playing, tuner reading, or warm-up starting), errors and wrong paths, hesitations, and the Single Ease Question after each task. SUS at the end is optional with 5 users. Synthesise in a rainbow spreadsheet for usability findings, and use affinity mapping for open-ended discovery comments.

### Cited Findings

- SEQ: one 7-point post-task difficulty rating, which shows where an interface causes trouble. — [NN/g, Measuring perceived usability](https://www.nngroup.com/articles/measuring-perceived-usability/); [NN/g video SEQ vs SUS](https://www.nngroup.com/videos/seq-vs-sus/)
- Ask SEQ right after the task. Use neutral wording ("How easy or difficult..."), and ask "why?" for scores of 5 or below. Treat it as subjective and pair it with behavioural data. — [Portland digital playbook](https://www.portland.gov/digital-services/playbook/discover/measure-parts-of-an-experience); [mwrig](https://mwrig.com/post/easy-as-the-single-ease-question)
- Small think-aloud studies don't support detailed statistics. — [NN/g](https://www.nngroup.com/articles/thinking-aloud-the-1-usability-tool/)
- Rainbow spreadsheet (Tomer Sharon, Google): one shared sheet with observations in rows and participants as coloured columns, so patterns show at a glance. It also tracks task success, time, and satisfaction, and has a summary tab of findings and actions. — [Smashing Magazine 2013](https://www.smashingmagazine.com/2013/04/rainbow-spreadsheet-collaborative-ux-research-tool/)
- GOV.UK: rainbow spreadsheets work best for usability testing of live or prototype journeys. For discovery research, use affinity mapping or code responses afterwards. — [GOV.UK user research blog](https://userresearch.blog.gov.uk/2019/09/13/how-a-spreadsheet-can-make-usability-analysis-faster-and-easier/)

### Inferences

- Practice Lab-specific metrics worth logging: seconds to first sound; whether the sign-in card is understood or treated as a wall; whether suggested templates are noticed; mic permission granted on the first try; whether people found the warm-up without help. Also note verbatim quotes for the landing copy.
- Krug's debrief ("top 3 problems") suits a solo developer: write it straight after each session, then fix the worst problems before the next round.

### Gaps

- No benchmark for "time to first value" in music apps was found.

## Remote tools that capture audio, screen, and face; consent and recording

### Takeaway

Zoom is the most practical option: it records screen, face, and audio, and its "Original sound for musicians" mode stops it from suppressing instruments. Google Meet can work if noise cancellation is turned off. Lookback is a dedicated research tool (from $299/year) but is unnecessary at this scale. Get explicit consent covering recording, storage, and withdrawal.

### Cited Findings

- Zoom: Settings > Audio > Microphone modes > "Original sound for musicians", with a high-fidelity music mode option. Use it in a meeting via "Turn on Original Sound". Berklee advises high-fidelity mode only on wired ethernet (it uses more CPU and bandwidth). Turn off echo cancellation only with headphones. — [Zoom blog](https://www.zoom.com/en/blog/high-fidelity-music-mode-professional-audio-on-zoom); [Berklee Online help](https://online.berklee.edu/help/en_US/zoom/1793280-how-to-configure-zoom-audio-settings-for-music-performance); [U-Michigan KB](https://teamdynamix.umich.edu/TDClient/30/Portal/KB/Article/1316/Zoom-Enabling-Original-Sound-Music-and-Professional-Audio-Settings)
- Original Sound still does some processing, and some institutions restrict the setting. — [Patrick Corrigan](https://patrickhcorrigan.substack.com/p/setting-up-zoom-audio-for-musicians)
- Google Meet has no dedicated music mode, but Google advises turning noise cancellation off when playing instruments (Settings > Audio, before or during a call). — [Google Meet help](https://support.google.com/meet/answer/9919960)
- Lookback: plans need annual commitments, from Freelance at about $299/year (1 seat, 10 sessions), up to Team at about $1,782/year. These are third-party figures. — [Toolradar](https://toolradar.com/tools/lookback); [PricingSaaS](https://pricingsaas.com/companies/lookback)
- Consent (GOV.UK): explain who, why, what data, whether the session is recorded or observed, retention, and rights. Keep evidence of consent (verbal consent on tape is acceptable remotely). Participants can withdraw at any time, and their data is then deleted. Children need consent from both the child and a parent or guardian. — [GOV.UK service manual, consent](https://www.gov.uk/service-manual/user-research/getting-users-consent-for-research)

### Inferences

- How to hear both the app and the instrument: the participant shares their browser screen with computer audio included (Zoom's screen-share has a "share sound" option; I didn't confirm this in a source), and their mic picks up the instrument. Ask participants to use speakers rather than headphones for the app's own sounds, so the room mic catches the metronome and the instrument together. That shows whether they're playing in time. The catch is echo, and the app's mic features may hear Zoom's audio. Run a 2-minute sound check at the start.
- A conflict to plan for: Zoom and the browser app both want the microphone. On most systems they can share it, but echo cancellation or noise suppression may affect Practice Lab's tuner or rhythm detection. Test this before the first real session (an untested assumption).
- Loom is fine for asynchronous self-recording by friends, but it is not a moderated tool.
- Minors (students) need parental consent. Simplest to recruit adults only, or teachers sitting in.

### Gaps

- No source confirmed whether Zoom or Meet echo cancellation interferes with in-browser Web Audio pitch detection during screen share. This needs a pilot.
- Lookback's official pricing page was not fetched.

## Testing the microphone and audio parts; testing on phones

### Takeaway

Mic and audio tasks are the hardest to observe remotely. Run at least 1–2 sessions in person, for example at a teacher's studio, or ask remote participants to use a laptop. Remote mobile testing is unreliable because of iOS screen-sharing limits. Use a laptop webcam pointed at the phone, or do mobile sessions in person.

### Cited Findings

- Remote moderated testing is a good substitute when people can't travel. But mobile tools such as Lookback don't support every iOS or Android version and can be unstable. — [NN/g, Remote usability tests](https://www.nngroup.com/articles/remote-usability-tests/)
- Many desktop meeting tools don't support screen sharing on phones. The UXPA primer describes mirroring set-ups. — [UXPA, Hold the Phone](https://oldmagazine.uxpa.org/?p=10200)
- Apple's restrictions make iOS screen-sharing tools hard to find. — [UX Magazine](https://uxmag.com/articles/mobile-testing-toolbox-part-1)
- Dovetail recommends moderated sessions for a first remote mobile test. — [Dovetail](https://dovetail.com/blog/remote-mobile-usability-test)

### Inferences

- Practical options: (a) in person, recorded with QuickTime or OBS screen capture plus a phone filming hands and instrument; (b) remote laptop sessions over Zoom; (c) phone sessions where the participant joins Zoom on the laptop and points the webcam at the phone ("hug your laptop" set-up), or joins Zoom on the phone and uses iOS/Android screen broadcast (support varies, so pilot first).
- Do one pilot with a friend to check the mic permission flow, the audio route, and recording before paying anyone.

### Gaps

- No current (2026) source compared mobile screen-share reliability in Zoom versus Meet.

## Unmoderated alternatives and when they are enough

### Takeaway

Unmoderated tools (Maze's free plan, Prolific, or User Interviews unmoderated sessions at about $98) are fine for quick first-click, five-second, and comprehension checks on the Library page. They don't work well for the audio and mic tasks or for understanding why people hesitate. Use them as a supplement after the moderated rounds.

### Cited Findings

- Maze offers a free plan with block and study limits; the existence of a paid Starter plan is unclear (see above). — [Maze help](https://help.maze.co/hc/en-us/articles/4408079476499); [PricingSaaS](https://pricingsaas.com/companies/maze/diffs/2026W27)
- Prolific charges per completion at $8–12/hour plus a 42.9% fee. — [Prolific](https://researcher-help.prolific.com/en/articles/445239-what-is-your-pricing)
- Unmoderated 15–30 minute incentives run about $20–50. — [Lyssna](https://www.lyssna.com/blog/incentives-for-research-participants/)

### Inferences

- A good combination: 5 moderated sessions first, then a 20–50 person unmoderated five-second or first-click test on the Library page to check the copy changes at scale. On Prolific, 30 people × about $2 for 10 minutes, plus the fee, comes to under about $100 (my estimate). Prolific's general panel isn't musicians, so you'd need its screening filters, which aren't confirmed here.

### Gaps

- Couldn't confirm whether Prolific has a "plays a musical instrument" pre-screener.

## How music and edtech apps have run user research

### Takeaway

I found almost no published user-research write-ups from Yousician, Simply, Flowkey, Soundslice, Musora or Duolingo Music. Duolingo describes its general methods (interviews with a handful of learners, surveys, A/B tests), and one small music-game studio published an onboarding result. The rest is academic or student work.

### Cited Findings

- Duolingo: one-on-one interviews with a "handful" of learners; surveys of hundreds or thousands; small controlled learning experiments; large A/B tests; university efficacy studies. Interviews led to the Practice Hub (reviewing mistakes and weak areas). Nothing music-specific. — [Duolingo blog](https://blog.duolingo.com/how-duolingo-works-with-learners/)
- Duolingo uses dscout for remote research (diary and mission-style studies). — [dscout case study](https://dscout.com/case-studies/duolingo-case-study)
- Adaric Music ("Piano Fire") redesigned its tutorial-end screen and raised first-challenge success by 25%. — [Google AdMob case study](https://admob.google.co.in/home/resources/adaric-music-boosts-app-performance-with-user-experience-enhancements/)
- Academic: a Lancaster PhD on adults learning with mobile apps includes a Simply Piano chapter ([Lancaster eprints](https://eprints.lancs.ac.uk/226859/3/2024gottlerphd.pdf)). A TCD dissertation analyses the interactivity of Simply Piano, Flowkey, and Piano Marvel ([TCD](https://publications.scss.tcd.ie/theses/diss/2020/TCD-SCSS-DISSERTATION-2020-018.pdf)). A UW student project tested a music-sheet app prototype with 5 novice musicians ([UW CSE440](https://courses.cs.washington.edu/courses/cse440/11sp/projects/virtuoso/designprocess/usertesting.pdf)).
- PlayGround Sessions (piano lessons) described how it built its app. — [Built In](https://builtin.com/articles/app-based-piano-lessons)
- No published Yousician usability research was found; only reviews (for example, latency complaints and the desktop app working only through the microphone). — [Top Ten Reviews](https://toptenreviews.com/yousician-for-piano-review)

### Inferences

- Large music-app companies lean on analytics and A/B tests once they have scale (Duolingo states this pattern). At Practice Lab's stage, small moderated studies are the fitting method, matching Duolingo's "deep research before scale" approach.

### Gaps

- No public talks or blog posts from Yousician, Simply (JoyTunes), Flowkey, Soundslice, or Musora on their user research were found. Their design team posts, conference talks, or job postings could be checked later.
