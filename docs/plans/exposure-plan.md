# Practice Lab Music exposure plan

The first campaign should help adult musicians finish one silent-bar drill on the free web tool. Build exposure first through the existing exercise and guide, teacher and creator demos, and a small Google Search pilot. The first paid test is a proposed **$150 USD in media over 14 days**, with another $150 held for a follow-up decision. The learning target is **30 attributed first practices at $5 or less each**. These are proposed test limits, with no assumed search volume, click cost, or revenue. [Research and sources](exposure-research.md)

> **Budget, 5 December 2026:** the owner has about **$50 for the next month**, so the $150 pilot below is not funded for now. Keep it as the plan for when there is budget; each spend still needs the owner's OK.

> **Account review, 5 December 2026:** **Practice Lab Campaign** is now published and enabled in account `541-016-8637`, with a confirmed **$50 campaign total, Dec 5–30**. After the owner updated payment methods, the billing blocker cleared on recheck; the ad remains under review. Billing shows a $10 manual payment, $0 balance and no upcoming payment; backup assignment remains unconfirmed. Search partners, Display and AI Max are on; bidding is Target ROAS 200% for Page views. These differ from the original plan. See the [current review and management runbook](../features/google-ads.md); earlier draft/save-error notes are superseded.

## First week of organic outreach

1. **Check the live release together.** On an iPhone and an Android phone, start the tool signed out, hear the click return, stop, and start again. Then open the QA-tagged link and confirm that GA4 shows the `exposure_preflight` session and both practice events. Verify Bing ownership and check the sitemap there. [Live drill](https://practicelabmusic.com/practice/metronome-with-silent-bars) · [Bing sitemap instructions](https://www.bing.com/webmasters/help/Sitemaps-3b5cf6ed)
2. **Invite three teachers and post one demonstration.** Start with a teacher the owner knows if available. The ask is one assignment with an adult learner and a reply about what happened. Treat a repeat assignment as stronger evidence than a compliment. Share the video on one owned channel with the corresponding tagged link where viewers can click it.
3. **Review seven days of traffic.** Exclude `exposure_preflight`. Report landed sessions, sessions with `practice_start`, and sessions with `practice_activated` by session source and device. Record teacher trials and repeat assignments using partner names and aggregate counts. When the 2–7 day return window has elapsed, check how many observed activated visitors completed another drill. If people arrive and fail to start, watch a first visit. If people finish but rarely return, test a harder follow-up or a teacher-assigned repeat. Keep this week at $0.

### Ready to share

**Social caption.** Can you hold 80 BPM when the metronome goes quiet? Tap through two bars of clicks and two silent bars. When the click comes back, were you early, late, or right on time? Try the two-minute drill free in your browser. [Tagged social link](https://practicelabmusic.com/practice/metronome-with-silent-bars?utm_source=instagram&utm_medium=organic_social&utm_campaign=gap_click&utm_content=two_bars_short) · [Tagged YouTube link](https://practicelabmusic.com/practice/metronome-with-silent-bars?utm_source=youtube&utm_medium=organic_social&utm_campaign=gap_click&utm_content=two_bars_short)

**Teacher note.** Subject — A two-minute timing exercise for one of your drum students

> Hi [name], [one sentence about their lesson]. I built a free browser drill that gives students two bars of click at 80 BPM, then two silent bars. Would you try it with one adult student who tends to rush or slow down? Have them tap through the gap, repeat three times, then try the same exercise with a phrase from their lesson. I’d value a quick reply about where they got stuck and whether you’d assign it again. It opens without an account or mic.

| Educator | Opening line and links |
| --- | --- |
| Carl-Johan Hökdal, That Swedish Drummer | “Your timing lesson uses a gap click to make students hold the subdivision through the rests.” [Lesson](https://www.youtube.com/watch?v=dmvD8vKTqLU) · [Public channel](https://www.youtube.com/channel/UC2i5lI7oprso8ObuemM2obg) · [Tagged drill](https://practicelabmusic.com/practice/metronome-with-silent-bars?utm_source=that_swedish_drummer&utm_medium=referral&utm_campaign=gap_click&utm_content=teacher_assignment) |
| Eugenio, Confident Drummer | “Your Click & Timing course makes room for practicing where the beat sits, even without a constant reference.” [Course](https://www.confidentdrummer.com/click-timing/) · [Public coaching contact](https://www.confidentdrummer.com/drum-coaching/) · [Tagged drill](https://practicelabmusic.com/practice/metronome-with-silent-bars?utm_source=confident_drummer&utm_medium=referral&utm_campaign=gap_click&utm_content=teacher_assignment) |
| Simon DasGupta, Drum Ambition | “I like that Drum Ambition gives beginners short exercises they can repeat between lessons.” [Teaching site](https://www.drumambition.com/) · [Tagged drill](https://practicelabmusic.com/practice/metronome-with-silent-bars?utm_source=drum_ambition&utm_medium=referral&utm_campaign=gap_click&utm_content=teacher_assignment) |

## Pilot preflight status

| Milestone | Status |
| --- | --- |
| Measure a first practice | Live on `4dade13`. The first beat after the count-in reports a start. The returning click after a complete audible-and-silent cycle reports activation. The browser test covers stopping early, choosing zero silent bars, and finishing a cycle. |
| Public browser verified 5 December | At 390 × 844 in signed-out Chromium, two starts and cycles produced one `practice_start` and one `practice_activated` with `exercise_slug = metronome-with-silent-bars`. Google Analytics collection returned 204. The drill completed and restarted with collection blocked. On `06538f1`, both events shared the tagged landing page view's GA session and client. The practice events were absent in the Realtime view checked that day. In signed-in GA4, reconcile the [QA-tagged session](https://practicelabmusic.com/practice/metronome-with-silent-bars?utm_source=qa&utm_medium=owned&utm_campaign=exposure_preflight) with acquisition and event reporting. |
| First-visit release verified 5 December | `8c31953` is live. Verified the new homepage link and two starts, full cycles and stops in phone-sized Chromium and WebKit. Chromium sent each practice event once, in the tagged landing session. The drill also worked in WebKit with analytics blocked. |
| Search Console verified 5 December | Google marked the silent-bar drill indexed. The sitemap submission showed Success, with 60 URLs discovered on its 4 December read. The live sitemap had 70 entries when checked. Bing verification remains open. |
| Check real-device audio | Repeat the QA drill on iOS Safari and Android Chrome. Log the model, browser, playback through the first returning click, and stop/restart behavior. |
| Organic baseline | After live QA, start a seven-day baseline and filter out `exposure_preflight` traffic. In GA4, use the exact landing path and session source/medium. Register `exercise_slug` as an event-scoped custom dimension if it is needed in reports. Report landed sessions and sessions that reached each event. |
| Pilot setup | Keyword Planner forecast, confirmed media ceiling, account setup, and a validated GA4-to-Ads conversion remain pending. Keep launch behind these checks and the organic baseline. |

## What to promote

| Audience and problem | First destination | Where to reach them |
| --- | --- | --- |
| Drummers, bassists and guitarists who lose the pulse when the click drops out | [Metronome with Silent Bars](https://practicelabmusic.com/practice/metronome-with-silent-bars). Start at 80 BPM with two bars on and two off. Follow with the [Rushing or Dragging Timing Test](https://practicelabmusic.com/practice/rushing-dragging-timing-test) after checking an actual mic. | Google Search, drum and rhythm creators, drum teachers, approved instrument-community threads |
| Self-taught guitarists and bassists learning four seconds from a video | [YouTube Passage Practice](https://practicelabmusic.com/practice/youtube-passage-practice). Demonstrate a timed loop on an original or cleared clip. Use the [Speed Trainer](https://practicelabmusic.com/practice/slow-down-music-speed-trainer) for people who already have an audio or video file. | Guitar/bass tutorials, a second Search test for YouTube-specific queries, creator resource pages |
| Independent teachers who need an assignable exercise | [Rhythm Reading](https://practicelabmusic.com/practice/rhythm-reading-practice), [Interval Ear Training](https://practicelabmusic.com/practice/interval-ear-training) or [Long Tones Intonation Map](https://practicelabmusic.com/practice/long-tones-intonation-tendencies), matched to the lesson | Direct teacher pilots, studios, music-educator newsletters and professional associations |
| Jazz learners who need to practice a chart at their own tempo | [Jazz Chord Chart Play-Along](https://practicelabmusic.com/practice/jazz-chord-chart-play-along). Demonstrate turning off bass to play the walking line. | Jazz educators and community resources once the teacher pilot shows repeat assignments |
| Teachers and makers who want to create an exercise for a particular student or skill | [Practice Lab Music](https://practicelabmusic.com/). Show one prompt, the resulting playable tool, and a template visitors can try immediately. | Product Hunt, creator walkthroughs, and the follow-up experience after someone has used a tool |

Use **Practice Lab Music** in titles, end cards, profiles and outreach. The silent-bar metronome is free and requires no sign-in or microphone. Keep the mic-based timing test a follow-up so people can hear the first drill before they see a permission prompt. The hosted AI builder is a distinct offer that requires sign-in and is subject to a shared free-AI budget. Keep credit-pack offers and live lessons out of the initial ad copy. [Existing search work](../proposals/growth-and-search.md) · [Current credit and AI limits](../features/credits.md) · [Market and user language](exposure-research.md#market-and-user-language)

## Before any paid traffic

1. To verify the landing experience, open the exact tagged ad URL on iOS Safari, Android Chrome and a desktop browser as a new signed-out visitor. Start the metronome, hear the click drop out and come back, check that stop works, and try a second run. Confirm the action and starting settings are legible without scrolling through a long introduction. For a video follow-up, test actual loop repetitions on the intended browsers and confirm that failure or embed restrictions are explained. Record device, browser and result.
2. Measure actual practice before buying traffic. The Firestore admin counters can show daily tool opens and finished routines, and the production web analytics configuration can show acquisition. The existing app counters cannot join an ad click to a completed standalone drill. Set up and verify the funnel below before enabling a campaign. [Product analytics implementation](../../apps/web/src/services/analytics.ts) · [Measurement references](exposure-research.md#measurement-and-privacy)
3. Build an organic baseline by running the same funnel for at least a week and sharing the tool in a few permitted places. Record source, device, landed sessions and first practices. Use this to find playback or tracking failures and to put paid traffic in context. Preserve the initial settings during the pilot so before and after comparisons remain interpretable.
4. To prepare the ad account, the owner picks the spend ceiling, completes advertiser verification if required, and approves billing and the dates. Export Keyword Planner forecasts for the actual US English campaign. Record estimated clicks, CPC, forecast date and range for the core terms. Use the reserve only after reviewing results. [Search advertising references](exposure-research.md#search-advertising)

## Google Search pilot

### Current whole-site campaign

The [Google Ads runbook](../features/google-ads.md) is the current account record. The $50 total and Dec 5–30 dates are confirmed in the published campaign table. It is enabled; resolving billing and ad review can allow spending. A separate unfinished Performance Max draft remains. The older drill-specific pilot below is a future proposal, not the settings of the whole-site campaign.

### Campaign settings

| Setting | Starting point |
| --- | --- |
| Campaign | `search_us_gap_click_pilot`, Search only, one tight ad group at launch. Disable Search Partners and Display if offered. Leave broad match, AI Max, Dynamic Search Ads and Performance Max for later tests. |
| Geography and devices | United States, English, presence-based targeting. Include desktop and mobile after device checks. Review device and location reports for mismatches. |
| Budget | Use a $150 campaign total budget with a 14-calendar-day date range if the account offers it with the chosen bidding strategy. Check campaign time zone, billed cost and approval status. Keep the account's other campaigns outside this allocation. |
| Daily-budget fallback | If total-budget mode is unavailable and $150 is a hard ceiling, hold a daily budget of at most $4.90 for one campaign within one calendar month. The usual monthly media limit at that rate is $148.96. Expect less traffic in a 14-day window. Keep the same end date logic and avoid extending into a second month. |
| Bidding | Use Maximize Clicks with a CPC bid limit where compatible, or Manual CPC if available. An illustrative limit is $1.25, derived from a $5 learning target times a 25% click-to-practice rate. Replace the assumed rate with pilot data. If roughly 120 clicks are implausible at the chosen budget and bid, treat the test as exploratory or use the fallback below. |
| Conversion | Link Google Ads and GA4, enable auto-tagging and verify attribution. Import the validated first-practice action as secondary for observation during click-based bidding. Review reliable conversion volume and lag before a later test of conversion bidding. At that point use one primary outcome for that campaign. |
| Destination | `https://practicelabmusic.com/practice/metronome-with-silent-bars`. Keep paid-search users on the tool they looked for. Review ad preview, browser load, query parameter handling and canonical URL before enabling. |

Google documents the campaign total budget as the cap for the campaign's media spend, with daily pacing that can vary. Confirm taxes, any separate fees and other active campaigns against the amount the owner intends to authorize. [Campaign total budgets](https://support.google.com/google-ads/answer/10486938) · [Budget FAQ](https://support.google.com/google-ads/answer/15137812) · [Average daily budgets](https://support.google.com/google-ads/answer/6385083)

### Keywords, ads and creative

- **Start with exact and phrase versions** of `metronome with silent bars`, `silent bar metronome`, `gap click metronome`, `metronome with gaps`, and `metronome that goes silent`. Check Keyword Planner for duplicates and low-volume eligibility. Watch for branded app intent in `gap click` and mixed meanings in `silent metronome`.
- **Review query relevance daily at first.** Candidate negatives include `download apk`, `metronome repair`, `mechanical metronome`, `buy metronome`, and an exact negative for a generic `metronome` query if it appears. Keep `free`, `web`, `online` and instrument names eligible. For the later YouTube group, look for downloading, editing, audio ripping or stem-separation intent to exclude. Review each negative against the query examples first.
- Use these **responsive search ad headlines**. “Metronome With Silent Bars”, “Free Online Gap Click”, “Can You Keep the Beat?”, “Practice at Your Own Tempo”, “No Sign-Up Needed”, “Two Bars On, Two Bars Off”, “Test Your Inner Pulse”, “Practice Lab Music”.
- Use these **descriptions**. “Hear two bars of click, then keep playing through two silent bars. Try it free online.” / “Set your tempo and silent bars. Play through the gap and hear where you land.” / “Start at 80 BPM. Check whether you come back in time when the click returns.”
- Put “Can you keep time when the click stops?” in the first two seconds of a **20-second vertical demo**. Capture one audible cycle, keep the beat visible when the sound drops out, and show where the click returns. End with “Try the silent-bar metronome” and the site name. Use a cleared or original performance, captions, and readable controls.
- For a **later search test**, put `loop section of youtube video`, `youtube a b loop for guitar practice`, and `practice a guitar lick youtube loop` in their own ad group or experiment with its own landing page and labels. Example headline “Loop a YouTube Passage” and description “Set the start and end of a lick, slow it down and play it again. Try it in your browser.” Activate only after mobile playback QA and a separate budget decision. [Search ad specifications](https://support.google.com/google-ads/answer/17092074) · [Keyword matching](https://support.google.com/google-ads/answer/7478529) · [Search terms report](https://support.google.com/google-ads/answer/2472708)

### How to run and judge it

| When | Readout and decision |
| --- | --- |
| Days 1–3 | Check delivery, actual spend against pacing, visible search terms, mobile/desktop click-to-session differences, and native Ads/GA4 attribution. Pause for a broken URL, audio failure, tracking duplication, or spent traffic from clearly unrelated searches. Fix those problems before collecting more data. |
| Around $50 spent or day 7 | If at least 25 paid landing sessions produced zero first practices, pause and diagnose landing, traffic and event firing. If few impressions arrived, check eligibility and forecasts, then add tight phrase variants or extend with the same approved cap if dates and pacing permit. Keep changes dated in the campaign log. |
| Day 14 plus reporting lag | Report clicks, landed sessions, starts, first practices, cost per first practice, visible query themes and device breakdown. Consider a second capped tranche if at least 30 first practices were attributed at $5 or less each, the relevant queries and attribution look sound, and a mature return cohort supports the result. |
| If traffic or return data is thin | If there are fewer than 30 first practices or fewer than 20 mature activated users observable for return measurement, label the result directional and wait for the cohorts to mature before deciding to expand. Concentrate on the best-supported query and creative, or return to teacher and creator distribution if search volume is too small. |
| If a learning signal is strong and economics are weak | Do one follow-up test with a stated hypothesis about query, page or creative. Buy more traffic for growth only after repeat practice and contribution per acquired visitor justify it. |

Illustrative outcomes at the full $150 media spend, rounded. First-practice rates below are per ad click, so they include click-to-session loss.

| Assumed CPC | Est. clicks | Assumed click-to-first-practice rate | Est. first practices | Approx. cost per first practice |
| --- | ---: | ---: | ---: | ---: |
| $0.60 | 250 | 35% | 88 | $1.71 |
| $1.00 | 150 | 25% | 38 | $4.00 |
| $1.25 | 120 | 15% | 18 | $8.33 |

## Acquisition and practice measurement

| Step | Definition | Use |
| --- | --- | --- |
| Landed session | GA4 session whose landing page is the relevant public practice page, with source and campaign from auto-tagging or UTM parameters | Report by source and device. Click and session totals will differ because of consent, blockers, loading and measurement definitions. |
| `practice_start` | On a direct landing to the shipped silent-bar tool, the scheduled first practice beat after the count-in is reached. Loading the tool doesn't count. | Diagnose the first-use experience. |
| `practice_activated` | The built-in template reaches the returning click after a complete audible-plus-silent cycle. An early stop, a cycle with zero silent bars, and a cycle interrupted by a change to the audible or silent bar count do not qualify. | Pilot's primary outcome. It measures tool playback through the exercise. Use a separate, validated rule for any later tool. |
| Return practice | An observable activated browser or account completes another drill on days 2–7 after the first activation, with day of activation as day 0. Allow the entire window to elapse for each cohort. | Compare return against the organic baseline, with 20% as a provisional check while the baseline matures. Report numerator, eligible denominator and coverage. |
| Paid purchase | First settled purchase per customer, reconciled to Stripe and adjusted for refunds. Attribute only where the measurement and consent setup supports it. | Measure acquisition economics separately from the exposure test. Track 30- and 90-day contribution when those cohorts mature. |

- For YouTube, creator, newsletter and launch links, apply lowercase UTMs with `utm_source` for a platform or partner slug, `utm_medium` for `organic_social`, `referral`, `email` or a paid medium, `utm_campaign` for the exercise, and `utm_content` for the asset. A YouTube Short link can end in `?utm_source=youtube&utm_medium=organic_social&utm_campaign=gap_click&utm_content=two_bars_short`. Use Google Ads auto-tagging for paid Search and test attribution with a controlled click once the campaign is enabled. Internal navigation links should keep the current session attribution.
- The first implementation emits each milestone once per landing tab, including reloads where session storage is available. This is a browser deduplication guard. Use GA4's session reporting for pilot rates, and configure `practice_activated` to count once per session if marked as a key event. Long-lived tabs and blocked storage or collection can affect coverage. Return cohorts are a later measurement step. The two events reuse the site's existing Analytics setup and send a fixed exercise slug and canonical page URL without query parameters. Validate the site's consent handling before linking Ads. [Firebase Analytics events](https://firebase.google.com/docs/analytics/web/events) · [GA4 DebugView](https://support.google.com/analytics/answer/7201382) · [GA4 key-event counting](https://support.google.com/analytics/answer/13366706)
- Before spend, use a QA-tagged non-ad link and verify source, landing, start, activation, one-event deduplication, restart, failed playback, consent on/off behavior and report visibility. Confirm that event content is limited to safe metadata such as a known exercise slug. Keep names, emails, raw URLs with user input, lesson text, prompts, mic/audio, video IDs and checkout/customer details out of practice analytics. Review the existing privacy notice and tag configuration before linking advertising tools or introducing pixels. [Measurement and privacy sources](exposure-research.md#measurement-and-privacy)
- In the **weekly scorecard**, record the week and channel, asset and destination, spend, impressions, clicks, landed sessions, starts, first practices, activation rate, cost per first practice, mature cohorts and returns, settled new purchasers where attributable, refunds, and the next experiment. Record changes to ads, bids and the page so the next review can explain shifts. Use Ad reports for billed media, GA4 for observed acquisition and actions, Stripe for settled purchases, and the admin counters as a volume check.
- **Calculate the economics before scaling.** Activation rate = first practices ÷ landed sessions. Cost per first practice = media spend ÷ attributed first practices. The sustainable cost per first practice is bounded by observed probability of a first practice becoming a payer × expected net contribution per acquired payer, less incremental free-tier and support cost per activation. For illustration, a 5% paid rate and $8 net contribution per payer imply $0.40 per activation before those extra costs. Measure credit use, refunds and fees instead of using pack face value. Paid attribution measures association. If spend becomes material, use a holdout or structured experiment to estimate incremental adoption. [Advertising field experiments](exposure-research.md#advertising-field-experiments) · [Current billing and AI limits](../features/credits.md)

## Distribution without ads

| Channel | First two weeks | Proof to look for |
| --- | --- | --- |
| Search and guides | With owner approval, resubmit the sitemap in Search Console and Bing Webmaster Tools, inspect the homepage and target exercise pages, and add the canonical link to official profiles where available. Use the existing gap-click guide, add one worked drill to it if needed, and link it to the timing test. Draft the next guide around slowing down a passage or practicing long tones, based on query and teacher feedback. | Non-brand impressions and clicks to playable pages. Compare exact page and query data weekly, and follow the primary funnel in GA4 where available. |
| Shorts and tutorials | Make two 15–25 second clips, one on the silent click and one on a four-second lick. Create a 60–90 second tutorial for each demonstration that earns attention. A related video or channel profile link gives Shorts viewers a clickable route, and the full-length tutorial carries the tagged tool link. | Engaged views and observed first practices by tagged creative. Repeat the strongest hook with a new example. |
| Communities | Read the current rules and look for an existing thread where the drill answers a real question. Give the 80 BPM routine in the post or reply. Identify the relationship to Practice Lab Music and post a link only if permitted. Start with drum and timing communities, then guitar, piano, or theory where the exercise fits. | Questions, corrections, tagged first practices, useful suggestions and signs of habitual use. |
| Teachers and creators | Identify 12 independent drum, guitar and piano/wind teachers or small creators who already teach the exercise. Send individually tailored notes in small batches after owner approval. Offer a copyable two-minute assignment or a personalized screen recording and ask for one lesson's feedback. | Target 3 teacher trials and 2 repeat assignments within the first month. Count each partner once and keep student data out of the outreach tracking. |
| Editorial and studio links | Ask teachers who tried it to include the exact tool in a resource page or lesson recap if it helped. Offer one original drill and a cleared clip to the right newsletter or site. Ask a relevant association for placement details only after lesson adoption. Compare audiences, schedule, link treatment and campaign price before buying. | Relevant referral traffic, people completing exercises and teachers assigning them again. |
| Product Hunt | Schedule after the first-use and builder demos work and the owner is available to answer comments. Prepare a tagline, two tool demos, screenshots, a clear explanation of sign-in and AI limits, and an invitation to try a free drill. | Number of visitors who practice, build or leave actionable feedback. [Launch guidelines](https://help.producthunt.com/en/articles/17734384-5-how-to-promote-your-launch-and-what-to-avoid) |
| Return and referrals | Give first-time practitioners a reason to bookmark the exact exercise or return for a harder variation. In the teacher pilot, hand out a direct tool link and a two-minute script. Assess opt-in email only after people ask for reminders or fresh drills. | Mature cohort return, repeat teacher assignments and referred first practices. |

For community outreach, a draft opening is “At 80 BPM, play through two bars of click and two bars of silence. When the click comes back, listen for whether you land ahead or behind it. I built a free browser drill for this and would like to know which settings you use.” For teachers, reference a specific lesson in the opening. “I saw your practice tip on keeping time without a click. I built a two-minute browser drill that starts with two bars on and two off. Is it useful for one of your lessons? I’d value a quick note on what students get stuck on.” Follow channel rules, use the partner's public business contact route, and disclose paid endorsements. [Creator and teacher research](exposure-research.md#creators-communities-and-teacher-outlets)

**Copyable teacher assignment.** Open the [silent-bar metronome](https://practicelabmusic.com/practice/metronome-with-silent-bars?utm_source=teacher_pilot&utm_medium=referral&utm_campaign=gap_click&utm_content=two_minute_assignment). Set 80 BPM, two bars of clicks, two silent bars, and no speed-up. Tap quarter notes through the silence. When the click returns, notice whether you land early, late or in time. Repeat three times, then try a two-bar phrase from the piece you're practicing. At the next lesson, ask which pass came closest and what helped. The public guide has the same exercise and links to the optional timing test.

## Reddit Ads account

Added 4 December 2026. The owner's Reddit Ads dashboard for this project:

[Reddit Ads campaigns](https://ads.reddit.com/account/k4qec00ld4x1/dashboard?context_business_id=7c8a9d42-e4a4-4dbe-9a4f-db95a4361544)

- Account id: `k4qec00ld4x1`
- Business id: `7c8a9d42-e4a4-4dbe-9a4f-db95a4361544`
- The admin page lists it under Services and tools, and again under Deployment health.
- The link records where the account is. It does not approve spend. The Google Search pilot's $150 cap and the preflight checks still govern paid traffic until the owner says otherwise.

## Second-channel decisions

| Channel | When to try it | Test |
| --- | --- | --- |
| Microsoft Search | After finding a useful Google query and landing combination | Import the winning group, recheck settings and measurement, and compare a separately capped test on cost per practice and usable volume. |
| Reddit Ads | The [account dashboard](https://ads.reddit.com/account/k4qec00ld4x1/dashboard?context_business_id=7c8a9d42-e4a4-4dbe-9a4f-db95a4361544) is linked from the admin page. A narrow paid test still waits until an instrument community affirms the drill and the owner approves spend. | Compare one community or interest audience and one honest practice challenge with tagged clicks and observed first practices. |
| Instagram/Facebook or YouTube Shorts ads | After an organic vertical clip drives practice sessions and the relevant tag/consent setup is ready | Test a single proven clip versus one hook variation on one network at a time. Compare first practice and return, with views and clicks as diagnostics. |
| TikTok Spark Ads | After a suitable post or creator demonstrates organic demand and approves paid use | Confirm platform minimums and rights, then test that post only. A paid budget should buy enough sessions to interpret the outcome. |
| Music educator newsletter or podcast | After several teachers assign the same drill twice | Request a current quote for an issue or episode, use a lesson-specific URL, and compare first practices and follow-up teacher interest. |
| Pinterest, broad display, directories and generic AI ads | Lower priority while the first-use funnel is unproven | Revisit Pinterest with a useful worksheet, directories when they reach the intended audience, and generic brand/build campaigns once there is capacity and a measured reason to buy them. |

[Paid channel and launch research](exposure-research.md#launches-and-other-ad-networks)

## First 90 days

| Window | Deliverables and decisions |
| --- | --- |
| Weeks 1–2 | Assign the owner for budget/account decisions and a product owner for instrumentation and device QA. Finish measurement and mobile checks. Review search account and console settings with the owner, publish the first two demonstrations once approved, and start the organic baseline and teacher pilot. |
| Weeks 3–4 | Run the 14-day Search pilot if preflight passes. Spend at most the approved first tranche. Check it daily initially, capture search language, and build one more guide or tutorial from the clearest user problem. |
| Weeks 5–8 | Review first-practice cost and mature return. Use the reserve for one follow-up test only if the result supports it. If Search volume stalls, use the strongest teacher or creator result to choose the next activity. Prepare a Product Hunt launch around the builder when the demo and support capacity are ready. |
| Weeks 9–13 | Reassess non-brand traffic, active practitioners, repeat teacher assignments, 30-day contribution, and the 90-day cohorts as they mature. Continue the channels that lead to repeated practice. Pick one paid channel to expand only after getting a defensible cost ceiling from the observed contribution. |

On **3 December 2026**, the homepage, Templates, the gap-click guide and eight treatment or follow-up practice pages returned HTTP 200 with canonical URLs on `practicelabmusic.com`. The tested UTM URL returned 200 and retained the untagged canonical. The sitemap served 50 entries and robots.txt named the sitemap. Keyword Planner forecasts, signed-in dashboard attribution, real-device activation and the campaign budget still need preflight. [Live sitemap](https://practicelabmusic.com/sitemap.xml) · [Search runbook](../features/search-and-indexing.md)
