# Competition and monetization plan

Research and a proposed plan for earning money from Practice Lab, as of 1 December 2026. Prices for other products come from their app store listings, pricing pages, or reviews, which are linked under [Sources](#sources). Check them again before relying on them, since they change often and sometimes differ by store and region. Our own generation costs come from the 30 November benchmark in [`model-guide.ts`](../../../apps/web/src/workshop/models/model-guide.ts) and the free-tier settings in [`apps/worker/wrangler.toml`](../../../apps/worker/wrangler.toml).

This document extends [phase 17 (billing groundwork)](../../archive/records/roadmap.md#phase-17--billing-groundwork) and [phase 19 (generation credits and payments)](../../archive/records/roadmap.md#phase-19--generation-credits-and-payments). The ledger, reservation, and Stripe webhook rules described there still apply.

> **Status, 4 December 2026:** this is the proposal as written. Credit packs (rollout step 2) have been
> live since 2 December, with changes decided since ([credits](../../features/app/credits.md)). The phase 14
> sharing, recaps and completion codes that step 4 waits on are built. Pro and Teacher plans aren't.
> Current status is in the [billing proposals](../../proposals/ai-and-money/billing-and-plans.md).

## Current conversion priorities · 7 December 2026

The existing business sells one-time credit packs, with a $5 entry pack, a free practice catalog, a limited visitor build, and two hosted builds for a signed-in account subject to the shared budget. The estimates and subscription tiers below preserve the original 1 December proposal. Use the [current credit policies and caps](../../features/app/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026) to describe the product. How people find us is in the [adoption plan](adoption-plan.md). Pricing, cost assumptions and subscriptions need a separate decision after measurement.

| Order                                    | What to test                                                                                                                                                                                                                                                    | What justifies moving on                                                                                                                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Keep the funnel observable            | Distinguish a successfully streamed build from a playable result used by the musician. Separate checkout intent, session creation and a verified payment. Compare settled orders and refunds with Stripe and the credit ledger.                                 | Stable counts and a known reason for gaps. Validate retries, duplicate confirmations, missing returns and cancelled payments without a live charge.                                                       |
| 2. Sell one successful next job          | Prototype direct Workshop entry from Pricing and one completed lesson-to-tool example. Check whether the user understands what a credit pack lets them do, estimated builds at their chosen effort, and no auto-renewal. Keep the buy prompt at a genuine need. | Users complete and use a build, reach checkout for the next job, and fund their accounts. Observe refunds, actual model cost and support burden.                                                          |
| 3. Evaluate repeat jobs before packaging | Follow teacher and musician cohorts separately. Check whether teachers repeatedly assign tools or create new ones, and whether purchasers buy another pack. Interview people who abandon the offer.                                                             | Repeat behavior and willingness to pay for a clear recurring job, plus contribution after inference, Stripe fees, refunds and support. Consider a priced plan only with that evidence and owner approval. |

The buyer hypothesis is a private teacher who wants to make or adapt a specific exercise. The student's use of a free assignment and the teacher's demand for hosted builds need different measures. See the [founder and teacher interviews](../../archive/research/exposure-research.md#first-person-accounts) and [cohort economics](../../archive/plans/reaching-musicians/exposure-plan.md#weekly-decisions-and-economics) (both archived).

## Original proposal summary · 1 December 2026

- **No competitor generates new interactive practice tools.** Every product we found ships a fixed catalog of exercises, works on audio the musician supplies, or produces text such as notes and plans. Practice Lab is the only one that turns a lesson or an idea into a working tool, then runs it with microphone and MIDI input inside routines, recaps, and a calendar.
- **The real substitute is a general AI assistant.** Musicians and teachers can already ask a chatbot to "make me an interval trainer", and Google Research published a generative-UI experiment for teacher-built interactives in September 2026. Our defense is everything around the generated code: the SDK, the sandbox, input handling, routines, results, and sharing.
- **The best first paying customer is the private teacher.** Teachers already pay roughly $8 to $20 a month for practice and studio tools, the market is fragmented, and the loop of lesson notes → custom tool → assigned routine → recap is something nobody else offers.
- **Recommended pricing:** keep practicing and bring-your-own-key free. Sell generation through a **Pro** plan (about $6/month or $48/year with a monthly generation allowance), a **Teacher** plan (about $15/month, students free), and **credit packs** for heavy builders. At these prices, each plan keeps roughly 55% to 65% gross margin even when its allowance is fully used.
- **Fix the free-tier budget first.** After 31 December the free tier is capped at $10 a month. That covers only about a dozen new users who use their whole allowance, which is too little to feed any paid funnel.

## Competitive landscape

### Learning apps with a fixed curriculum

These apps listen as you play through their own lessons and songs. They are large, polished, and expensive, but the content is the same for everyone.

| Product   | What it does                                                               | Price                                                                          |
| --------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Yousician | Gamified guitar, bass, piano, and singing lessons; listens through the mic | One instrument $19.99/month or $119.99–$179.99/year; Premium Plus $29.99/month |
| Melodics  | Lessons and courses for pads, keys, and drums with MIDI scoring            | €29.99/month or €159.99/year                                                   |
| EarMaster | 2,500+ ear-training, sight-singing, and rhythm exercises                   | About $5.50/month or $39.60/year; schools $4.50–$19.50 per seat per year       |
| ToneGym   | Daily ear-training "workouts" and games with a performance index           | Free with in-app purchases                                                     |
| Chet      | Ear training and theory games, MIDI input, spaced repetition               | Free with no in-app purchases                                                  |

**Where we differ:** they can't produce an exercise for this week's lesson, a particular tune, or one student's weakness. We can, and our templates cover the same basics for free.

### AI tools for song practice

These start from a recording: separate the stems, slow it down, find the chords, loop a passage.

| Product                    | What it does                                                       | Price                                                                                               |
| -------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Moises                     | Stem separation, chords, tempo and pitch changes, AI accompaniment | US App Store: Premium $5.99/month or $39.99/year, Pro $29.99/month (reviews quote lower web prices) |
| Practice Pro (Chaos Audio) | Stems, generated guitar tabs, lyrics                               | Pro $14.99/month                                                                                    |

**Where we differ:** they're about learning existing songs; we're about drills and exercises. They're complements more than rivals. Phase 13's YouTube passage practice and phase 16's personal recordings move us closer, so a "bring your audio" tool can be a selling point without competing on stem quality.

### Practice planners and journals

| Product                | What it does                                                                        | Price                                                  |
| ---------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Modacity               | Practice lists, recording review, deliberate-practice mode, metronome, drone, stats | Free plan; Premium about $8.99/month or from $119/year |
| PracticeMind           | Reads sheet music and builds practice roadmaps, plans, and journals                 | Free with in-app purchases                             |
| Practice Prescriptions | Teachers assign timed practice tasks and track progress                             | Subscription                                           |

**Where we differ:** our routines and calendar already match their planning features, and each drill in a routine is a live, interactive tool rather than a checklist line. Modacity is the clearest price anchor for a practice-focused subscription.

### AI lesson notes

Tonic Notes, Lami, and Notelyra record a lesson and turn it into a transcript, summary, and homework checklist. Lami also handles paying the teacher. Notelyra is a $3.99 one-time purchase.

**Where we differ:** our Lessons page takes the same notes and goes one step further, into a practice plan, tools, and a routine. We don't record the lesson, so integrating with these apps, or accepting their exports, is cheaper than competing with them.

### Teacher and studio platforms

| Product                             | Model                                                                   | Price                                                                         |
| ----------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Soundslice Teacher                  | Interactive notation lessons shared privately with students             | $20/month for up to 100 students, then $0.20 per extra student; students free |
| Flat for Education                  | Notation, worksheets, assessments, practice tools; LMS integrations     | $99 per teacher per year plus $6 per student per year                         |
| SmartMusic (MakeMusic)              | Assessed practice with a large catalog                                  | Teacher $39.99/year, student $13.99/year                                      |
| Songsterr Teacher                   | Tabs and playlists for a teacher and students                           | From $29.99/month for a teacher plus 5 students                               |
| Tonara, My Music Staff, TeacherZone | Studio management: scheduling, billing, practice tracking, leaderboards | Roughly $99–$199/month per location for multi-teacher plans                   |

**Where we differ:** none of these generate custom exercises. The common pricing pattern is a flat teacher fee with free or cheap student access, which is the model this plan copies.

### General AI builders

ChatGPT, Claude, Gemini, YouWare, and similar tools let anyone describe an app and get one. Teacher-focused guides for "vibe coding" classroom tools are already common, and Google Research's September 2026 work on generative UI aims at exactly this kind of interactive practice. Expect better versions of this every few months.

**How to stay ahead of general builders:**

- **The SDK and sandbox.** Our generated tools get a shared clock, instrument sounds, notation, theory helpers, mic pitch and onsets, MIDI, and per-tool storage. A chatbot's one-off page has none of these and can't safely run someone else's code.
- **The practice loop.** Settings, `lab.result`, review of misses, routines, recaps, the calendar, and the planner turn a one-off toy into daily practice.
- **The catalog.** Published, rated tools that work in routines get more valuable as more musicians and teachers add to them.
- **Templates and generation tuned for music.** The prompt library, benchmarked models, and repair loop produce tools that work 4/4 times on the benchmark prompts.

## Market size

- IBISWorld puts the US private music classes industry at about $725 million in 2026, spread across 2,210 businesses with no company holding more than 5% of the market. Most teaching happens in small studios, which matches a self-serve teacher plan.
- Counts of individual teachers vary widely by source: estimates range from about 16,000 private music teachers to about 124,000 music teachers of all kinds. Many independent teachers don't appear in either. Treat the US teacher market as tens of thousands, not millions.
- Hobbyist and adult-learner musicians are a much larger group. Yousician alone reports more than 10 million users, but that market is crowded and expensive to reach.

## Unit economics

### What a build costs

From the 30 November benchmark (4 practice-tool prompts, medium effort unless noted):

| Model                                 | Cost per tool         | Time                | Clean results |
| ------------------------------------- | --------------------- | ------------------- | ------------- |
| Claude Opus 5.5 (low / medium / high) | $0.10 / $0.17 / $0.26 | 33 s / 67 s / 106 s | 4/4 at medium |
| Kimi K3                               | $0.13                 | 40 s                | 4/4           |
| GPT-6.2 Sol                           | $0.05                 | 26 s                | 4/4           |
| DeepSeek V4.1 Flash                   | $0.01                 | 67 s                | 3/4           |

Each automatic repair adds a smaller follow-up request, and up to two are allowed per build. Before setting allowances, measure the average cost per _finished_ build, including repairs, from the D1 request records.

### Fees

- **OpenRouter:** inference is billed at provider prices. The platform pays 5.5% when it buys credits (8% on the Business tier), so buy in large top-ups.
- **Stripe:** 2.9% + $0.30 per successful US card payment, an extra 1.5% for international cards, and an extra 0.7% on recurring payments through Stripe Billing. The $0.30 makes small charges expensive, so avoid one-off payments under about $5.
- **Sales tax and VAT:** selling digital subscriptions internationally means collecting tax in many places. Stripe Tax, or Stripe's merchant-of-record option (Managed Payments), handles it at a cost. Decide this before launch.
- **App stores:** staying on the web avoids app-store commissions. If a native app ships later, keep purchases on the web where the store rules allow it.

### Margins at the proposed prices

These figures assume a US card, a fully used generation allowance, and the 5.5% OpenRouter fee on that allowance. They leave out hosting and taxes. Most subscribers won't use their whole allowance, so real margins should be higher.

| Plan             | Price                       | Payment fees | Allowance at model cost | Left over | Margin |
| ---------------- | --------------------------- | ------------ | ----------------------- | --------- | ------ |
| Pro, monthly     | $6.00                       | $0.52        | $1.50 → $1.58 with fee  | $3.90     | 65%    |
| Pro, yearly      | $48.00                      | $2.03        | $18.00 → $18.99         | $26.98    | 56%    |
| Teacher, monthly | $15.00                      | $0.84        | $4.00 → $4.22           | $9.94     | 66%    |
| Credit pack      | $10.00 for $5 of generation | $0.59        | $5.00 → $5.28           | $4.13     | 41%    |

A $1.50 monthly allowance covers about 9 Opus builds at medium effort, about 30 GPT-6.2 Sol builds, or about 150 DeepSeek Flash requests, before repairs. Show the allowance to users as **builds** ("about 9 Opus builds or 30 fast builds a month"), not dollars, and charge each request what it actually cost.

### The free tier today

Each new signed-in user gets 2 Opus builds at low effort, then 10 GPT-6.2 Sol builds, plus 10 DeepSeek assists for lesson notes and the planner. A user who uses all of it costs roughly $0.70 to $0.90 including repairs. The shared budget is $50 until 31 December, then **$10 a month**. That pays for about 60 fully used free accounts during launch and only about a dozen a month afterwards.

**Recommendation:** treat the free tier as the cost of acquiring users and budget it on purpose. For example, raise the monthly cap to what you'd pay to acquire roughly 100 to 300 active users ($75–$250 a month), and keep the per-user limits. When the budget runs out, send people to bring-your-own-key and the paid plans instead of showing only an error.

## Pricing plan

### Principles

1. **Practicing stays free.** Templates, the community catalog, routines, the calendar, recaps, local storage, and sync are free. Building with AI is what costs money, so that's what is paid for.
2. **Bring your own key stays free and unlimited.** It costs us nothing, builds trust with technical users, and keeps us honest about margins. Phase 17 already commits to this.
3. **Charge for value, cap the cost.** Every plan includes a generation allowance, so no subscriber can cost more than they pay. Anything past the allowance is paid with credits.
4. **Be clear about cost.** Phase 19 already commits to showing prices, payment costs, and the service margin before checkout. Keep that; it sets us apart from opaque AI pricing.

### Tiers

|                                               | Free                 | Pro                       | Teacher                                                               | Credits                                                             |
| --------------------------------------------- | -------------------- | ------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Price                                         | $0                   | ~$6/month or ~$48/year    | ~$15/month or ~$150/year                                              | Packs from $5 (bigger packs get a bonus)                            |
| Practice, routines, calendar, community, sync | ✓                    | ✓                         | ✓                                                                     | —                                                                   |
| Bring your own key                            | Unlimited            | Unlimited                 | Unlimited                                                             | —                                                                   |
| Hosted builds                                 | Trial allowance      | ~$1.50 a month of builds  | ~$4 a month of builds, plus lesson notes and planner                  | Pay as you go; unused credits never expire, or last at least a year |
| Model choice                                  | Set by the free tier | All models                | All models                                                            | All models                                                          |
| Recordings and takes (phase 16)               | Local only           | Synced, with more storage | Synced, with more storage                                             | —                                                                   |
| Practice statistics and history               | Recent               | Full                      | Full, for each student                                                | —                                                                   |
| Students                                      | —                    | —                         | Unlimited and free; per-student fee only past ~100 (Soundslice model) | —                                                                   |
| Assign drills and routines, see recaps        | —                    | —                         | ✓                                                                     | —                                                                   |
| Shared studio library of tools                | —                    | —                         | ✓                                                                     | —                                                                   |
| Priority on new templates and support         | —                    | ✓                         | ✓                                                                     | —                                                                   |

**Why these prices:** Pro sits between Moises Premium (about $40 a year) and Modacity Premium (about $9 a month or $119 a year), and well below Yousician and Melodics. Teacher matches Soundslice ($20 a month) at a lower price, and is cheaper per month than Songsterr. An annual Teacher plan around $150 is close to Flat's $99 plus per-student fees for a small studio.

**Student pays instead (an option to test later):** EarMaster and SmartMusic also let students buy their own access. A "student Pro at a teacher discount" option could suit studios that pass costs on to families.

**Decided 1 December: either side can pay for lessons.** Live lessons aren't a teacher feature. Any account can start or join a lesson, whether they're the teacher or the student, and whichever person holds a plan or credits pays for what costs money (today, the TURN relay). When subscriptions come, a plan that includes live lessons must be open to anyone, students included, and one paid person in a call is enough. Don't gate starting a lesson on being a teacher or on the Teacher plan.

**Decided 1 December: subscribers get the relay cheaper.** Lessons are free whenever the call connects directly; only the TURN relay costs money. Without a plan, the relay is $1 of credit per hour. Any plan (Pro or Teacher, whoever holds it) includes a few relay hours a month, then charges $0.50 an hour. Both stay well above what the relay costs (about $0.15–0.30 an hour at most, and nothing within Cloudflare's free 1,000 GB a month). When plans are built, have `POST /free/turn` check the payer's plan for included hours and the lower price; the price is already a setting (`TURN_HOUR_USD`).

### Other sources of revenue, later

- **Creator payouts on the catalog.** Pay teachers and creators a share when people buy premium tool packs or follow their routines. This needs real catalog traffic first, so wait until phase 15 (profiles and Discover) ships.
- **Lesson-pack and method-book partnerships.** Publishers and well-known teachers could license official tool packs that match their books or courses.
- **Schools and districts.** Higher prices per contract, but they need FERPA and COPPA compliance, single sign-on and LMS integration (Flat lists Canvas, Schoology, and LTI 1.3), purchase orders, and accessibility documentation. Phase 20's accessibility work helps. Treat this as a later expansion, not a launch target.
- **No ads.** They'd hurt the focused practice experience, and the audience is too small for them to pay well.

## Rollout order

1. **Measure (now).** Track cost per finished build including repairs, sign-up → first build → first routine → return in week 2, and how much free-tier budget is used. Add a "would you pay for this?" prompt to the existing feedback flow.
2. **Credit packs (phase 19).** This is the least new work, since the ledger, reservation, and webhook design already exists. It also tests whether people will pay at all. Launch with a Stripe Checkout page and an upgrade prompt shown when the free allowance runs out.
3. **Pro subscription.** Add Stripe Billing on the same ledger: a monthly grant of credits, renewal handling, a customer portal, and a cancellation flow. Ship it together with something only Pro offers, ideally phase 16's synced recordings and takes.
4. **Teacher plan.** Needs the remaining phase 14 work first: sharing drills with exact settings, packs, students choosing to share recaps, and completion codes. Recruit 10 to 20 teachers into a free pilot, then convert them to paid.
5. **Catalog economy and schools.** After phase 15, and only if teacher and Pro numbers justify it.

## What to watch

**Reference numbers from industry data:**

- The median freemium subscription app converts about 2.2% of downloads to paid, against about 12% for apps with a hard paywall. Education apps do slightly better on freemium: 3.1% median and 8.7% for the top 10%.
- Education apps average about $45 of revenue per subscriber in the first 12 months, and users who start with a free trial bring in about 50% more than those who buy directly. A time-limited Pro trial is worth testing.

**An illustrative, not predicted, scenario:** 2,000 monthly active signed-in users converting at 3% gives about 60 Pro subscribers, or about $330 a month after fees. Add 40 paying teachers for about $570 a month. That's roughly $900 a month before generation and hosting. Enough to cover costs and test demand, not yet a business. The teacher plan matters most, because each teacher brings in students who may later pay for Pro themselves.

**Metrics for each stage:** activation (first tool built and played), share of users with at least one routine, retention in weeks 1 and 4, upgrade-prompt → checkout → paid, allowance use by plan, generation cost as a share of revenue, refunds and failed-build complaints, and teacher → active-student count.

## Risks

- **Model prices and quality change quickly.** Keep allowances in builds, not models, and keep the benchmark current so the default can switch to a cheaper model when it's good enough.
- **General AI builders keep improving.** Put investment into the SDK, the practice loop, and the catalog, which a one-off page can't copy.
- **Abuse of free and paid generation.** Phase 17 already plans App Check and abuse controls before expanding paid capacity. Add per-account rate limits and alerts on unusual spending.
- **Refunds for failed builds.** Decide and publish the rule before launch. One suggestion: automatic repairs are free, and a build that still fails returns its credits.
- **Minors.** Many music students are under 18. Teacher and school plans need a clear policy on student accounts, data, and payments, so that only parents or teachers make purchases.
- **Tax and compliance.** Plan for sales tax and VAT from the first international sale.

## Sources

Competitor prices and claims:

- [Yousician on the US App Store](https://apps.apple.com/us/app/id959883039) and [Adapty's Yousician paywall record](https://adapty.io/paywall-library/yousician/)
- [Melodics on the App Store](https://apps.apple.com/il/app/melodics/id1474895145)
- [Moises in-app purchases (App Pricing Lab)](https://apppricinglab.com/iap/apple/1515796612) and [a 2026 Moises pricing review](https://www.lilachbullock.com/is-moises-free/)
- [Practice Pro on the App Store](https://apps.apple.com/us/app/-/id6754810269)
- [Modacity on the App Store](https://apps.apple.com/us/app/-/id1351617981), [itechguides review](https://www.itechguides.com/products/modacity/), and [Ensemble Schools app roundup](https://www.ensembleschools.com/blog/apps-for-musicians/)
- [PracticeMind](https://apps.apple.com/us/app/practicemind/id6761310281), [Practice Prescriptions](https://apps.apple.com/bf/app/practice-prescriptions/id1669147867), [Tonic Notes](https://apps.apple.com/us/app/tonic-notes/id6759934126), [Lami Music](https://apps.apple.com/us/app/id6757163964), and [Notelyra](https://apps.apple.com/us/app/notelyra/id6763519147) on the App Store
- [EarMaster Cloud pricing](https://www.earmaster.com/cloud) and [EarMaster Cloud edition](https://earmaster.com/products/ear-training-sight-singing/earmaster-cloud-edition.html), [ToneGym](https://apps.apple.com/app/id6748112656), [Chet](https://apppricinglab.com/app/apple/1405525467)
- [Soundslice for teachers](https://www.soundslice.com/teachers/), [Flat for Education pricing update](https://blog.flat.io/the-tools-music-teachers-keep-open-in-other-tabs-are-now-built-into-flat-for-education/), [MakeMusic pricing](https://www.makemusic.com/pricing/), [Songsterr Teacher plan](https://www.songsterr.com/teacher-plan), [TeacherZone on Capterra](https://www.capterra.ca/software/180298/teacher-zone)

General AI builders:

- [Google Research: enabling teachers to create learning interactives with generative UI (September 2026)](https://research.google/blog/the-future-of-practice-enabling-teachers-to-create-learning-interactives-with-generative-ui/)
- [Vibe coding for teachers (Tec de Monterrey Observatory)](https://observatory.tec.mx/?p=18350) and [YouWare for educators](https://i.youware.com/solutions/educator)

Market and benchmarks:

- [IBISWorld: Private Music Classes in the US](https://www.ibisworld.com/united-states/industry/private-music-classes-in-the-us/6539/)
- [Zippia: private music teacher demographics](https://www.zippia.com/private-music-teacher-jobs/demographics) and [CareerExplorer: music teacher job market](https://careerexplorer.com/careers/music-teacher/job-market)
- [Adapty: freemium-to-premium conversion benchmarks](https://adapty.io/blog/freemium-to-premium-conversion-techniques) and [education subscription benchmarks](https://adapty.io/blog/education-app-subscription-benchmarks/)
- [RevenueCat: State of Subscription Apps 2026](https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026)

Costs:

- [OpenRouter FAQ (credit fees)](https://openrouter.ai/docs/faq) and [OpenRouter pricing](https://openrouter.ai/pricing)
- [Stripe pricing](https://stripe.com/pricing)
- Generation costs: [`apps/web/src/workshop/models/model-guide.ts`](../../../apps/web/src/workshop/models/model-guide.ts); free-tier settings: [`apps/worker/wrangler.toml`](../../../apps/worker/wrangler.toml) and [`apps/worker/src/config.ts`](../../../apps/worker/src/config.ts)
