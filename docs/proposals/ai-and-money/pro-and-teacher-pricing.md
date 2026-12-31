# Pro and Teacher pricing

Researched 29 December 2026. Nothing built. This answers [F4](../../human-tasks.md): what, if anything, to charge for
beyond credit packs. It replaces the prices, build costs and margins of the 1 December
[monetization plan](../../plans/reaching-musicians/competition-and-monetization.md). Tax and legal questions are covered elsewhere.

**Labels.** _Checked_: read in the code or on the seller's page. _Reported_: someone's claim. _Estimate_: worked out here.

## Short answer

1. **Keep credit packs as the only thing for sale. Don't build Pro.** Nothing is left to put in it. Song Studio, history and
   sync are free, and My files will use the musician's own cloud storage. A $6 Pro with $1.50 of AI would be
   a worse deal than the $5 pack we already sell.
2. **Correct the number of builds the packs promise, soon.** Pricing says a $5 pack is about 16 Opus builds. At
   today's estimated cost it is about 5, or about 9 on Sonnet, which Auto usually picks. This matters more than any new plan.
3. **Teacher is the only plan worth testing, by hand first.** When Bryan reopens outreach, start with three
   teachers, then ten. In week 4, ask them to pay $45 once for three months. If fewer than three of ten pay, drop it.
4. **Sell nothing in the iPhone app.** If a plan ever comes, keep its paid parts on the website.
5. **Write billing code only after** the pilot passes and at least five teachers have paid for a second term.

## Decisions for Bryan

| ID | Question | Recommendation | Cost or effort |
| --- | --- | --- | --- |
| PR1 | Drop Pro (~$6/month) from the plan for now? | **Yes.** Look again only at the numbers in [What would have to be true](#what-would-have-to-be-true-first) | None |
| PR2 | Correct the builds-per-pack estimate on Pricing, Plan & billing and the buy button? | **Yes, first** | S, no spend |
| PR3 | Teacher pilot: (a) by hand, asking for $45 for three months, or (b) free with no ask? | **(a).** Only a payment shows they will pay | About 15 to 20 hours; up to about $38 of AI for ten teachers |
| PR4 | When does the pilot start? | After [C8](../../human-tasks.md#c8) and the [circle of five](../../human-tasks.md#f15), when you lift the outreach pause ([E4](../../human-tasks.md)) | None now |

PR3 needs separate OKs when it starts: the invitations, the granted credits, and the payment link or invoice.

## What exists today

All _checked_ in the code on 29 December.

- **For sale:** three one-time packs, $5, $10 and $25 (`CREDIT_PACKS` in
  [settings.ts](../../../apps/worker/src/settings.ts)). [Pricing](../../../apps/web/src/app/credits/PricingPage.tsx) says
  "**No subscriptions.** Nothing renews." A plan would change that promise in five more languages.
- **Free:** every template, routines, calendar, recaps, sync of the account's data, two Opus builds, ten AI requests for
  lessons and planning, and Song Studio with daily limits ([song-studio.md](../../features/tools/song-studio.md)).
- **Teachers already have, free:** a routine or single drill shared by link with exact settings and a note
  ([SharePanel](../../../apps/web/src/practice/SharePanel.tsx)); recaps students choose to send and signed completion codes
  ([SharedRoutinePage](../../../apps/web/src/practice/SharedRoutinePage.tsx)); lesson notes turned into a plan;
  one-to-one live lessons (beta).
- **Teachers don't have:** a student list, one page with every student's recaps, due dates, or comments. Recaps sit
  under each shared link. A custom tool must be published to Community before it can go in a shared routine. [Named
  setups](../../features/tools/setups.md) are private and don't go into links.
- **Billing code:** the ledger, holds, webhook, refunds and grants exist. There is no subscription code and
  no plan field on accounts.
- **iPhone app:** Pricing, billing and the builder are left out ([App.tsx](../../../apps/web/src/app/App.tsx)), and the
  Worker refuses checkout from the apps ([app.ts](../../../apps/worker/src/app.ts)).
- **User numbers:** none are recorded in the repo. Every threshold below needs [D9](../../human-tasks.md#d9) and
  [D12](../../human-tasks.md) first.

## 1. What others charge, 29 December 2026

US dollars. Read on the seller's page or US App Store listing today, unless marked _reported_.

| Product | Price | What the paid tier gates |
| --- | --- | --- |
| **Practice** | | |
| [Modacity](https://apps.apple.com/us/app/modacity-pro-music-practice/id1351617981) | $12.99/month, $129/year | Statistics, full history, synced notes and recordings, folders, all metronome features |
| [Yousician](https://apps.apple.com/us/app/yousician-learn-play-music/id959883039) | One instrument $19.99/month or $119.99/year; Premium+ $29.99/month, $159.99 or $179.99/year | Most lessons and songs |
| [iReal Pro](https://apps.apple.com/us/app/ireal-pro/id298206806) | $22.99 once; style packs $6.99 | The whole app; extra backing styles |
| **Songs, stems, chords** | | |
| [Moises](https://apps.apple.com/us/app/moises-the-musicians-app/id1515796612) | Premium $5.99/month or $39.99/year; Pro $29.99/month | Unlimited separation, more stems, full practice tools; Pro: hi-fi models, long files |
| [Soundslice Plus](https://www.soundslice.com/plans/) | $5/month, $50/year | Own audio and video, printing, secret links, 100 scanned pages a month |
| **Teachers** | | |
| [Soundslice Teacher](https://www.soundslice.com/plans/) | $20/month, $200/year for 100 students; then $0.20 each a month | Private courses, private comments, student performances |
| [Practice Space](https://www.practicespaceapp.com/pricing) | $15.99/month, or $13.33 a month paid yearly; students free | Assignments and practice tracking; more teacher seats $6.95 each |
| [My Music Staff](https://www.mymusicstaff.com/pricing/) | $16.95/month; each extra teacher $4.95 | Scheduling, invoices, attendance, student portal, unlimited students |
| [Songsterr Teacher](https://www.songsterr.com/teacher-plan) | $29.99/month with 5 students; $4.99 per extra seat | Full Plus for each seat, private tabs and playlists |
| [Flat for Education](https://flat.io/edu/teacher-plan) | $99/year for up to 2 teachers, plus an optional $6 per student | Worksheets, graded performances, classroom links |
| [MakeMusic Cloud](https://www.makemusic.com/pricing/) | Teacher $39.99/year, student $13.99/year | Full catalog, assignments, sight-reading studio |
| [Sight Reading Factory](https://sightreadingfactory.freshdesk.com/support/solutions/articles/27000039610-student-accounts-101) | Educator $45/year; students $3 each for 100 or more (_page dated December 2024_) | Exercises, student tracking |
| [EarMaster Cloud](https://earmaster.com/products/ear-training-sight-singing/earmaster-cloud-edition.html.md) | Student pays, teacher account free; about $5.99/month or $49.95/year (_reported, search snippet_) | Workbooks and results, from 5 students |
| **AI app builders** | | |
| [Lovable](https://lovable.dev/pricing) | Free: 5 credits a day; Pro $25/month for 100 credits | More credits, top-ups, custom domains, no badge |
| [v0](https://v0.app/pricing) | Free: 7 messages a day; Plus $30 per user a month with $30 of credits | All models, credits, team buying |

**What this shows**

- $15 for a teacher is a normal price: Practice Space costs $15.99, and it has the student list we lack.
- The common pattern is a flat teacher fee with free students. Student-pays exists too (EarMaster, MakeMusic), but
  it adds buyers who may be children. Leave it out of a first test.
- Practice apps charge for history, statistics and synced recordings, the things we give away. Our free tier beats
  their paid one. That may bring people in, but it isn't something to sell later.
- Builders sell monthly credits. We sell the same thing without the monthly commitment.
- Changed since our 1 December table: Modacity is $12.99 a month, not about $8.99.

## 2. What each kind of user costs us

### Prices used

- **AI builds** (_estimate_ from measured sizes, in the 28 December report on `claude/ai-call-savings-326e94`): $0.66 with
  Opus 5.5 and $0.34 with Sonnet 5.5, nothing cached. A drawn picture adds about $0.05
  ([spend](../../spend.md)), so $0.71 and $0.39. A fix is about $0.13 (_measured_ on Sonnet; a fix on Opus costs more).
- **Separating a song** (_estimate_). The container uses a T4, 4 processor cores and 8 GB of memory
  ([app.py](../../../services/stems/app.py)). At [Modal's prices](https://modal.com/pricing) that is $0.00022 a second:
  T4 $0.000150, cores 4 × $0.0000131, memory 8 × $0.00000222. The longest song took 105 s (_measured_) plus 30 s of
  paid waiting: 3.0 cents. A 4-minute song at about 100 s: 2.2 cents.
- **Writing its notes:** about 1.5 cents (the Worker's own budget figure). So about 3.7 cents a song for both, 5.2 at most.
- **Firebase:** free up to 50,000 reads and 20,000 writes a day. Past that, on the paid plan,
  [$0.03 per 100,000 reads and $0.09 per 100,000 writes](https://cloud.google.com/firestore/pricing) in the listed US
  regions. Reads per visit have never been measured; I assume 50, 150 and 500.
- **Cloudflare:** free to 100,000 requests a day, then [$5 a month](https://developers.cloudflare.com/workers/platform/pricing/)
  for 10 million. This is a step, not a per-person cost.

### Cost per person

| Kind of user | Low | Likely | High | Working for "likely" |
| --- | --- | --- | --- | --- |
| Free practiser, a month | $0.00 | under $0.01 | $0.01 | 20 visits × 150 reads = 3,000 reads |
| New builder using the free AI, **once** | $0.59 | $1.63 | $2.80 | 2 Opus builds and pictures $1.42, one fix $0.12, 3 requests $0.09 |
| Song Studio user, a month | $0.07 | $0.37 | $3.12 | 10 songs × 3.7 cents (low 2 songs, high 60 at 5.2) |
| Teacher with 10 students, a month | $0.01 | $1.76 | $10.42 | 2 Sonnet builds $0.78, 8 lesson notes $0.24, 20 student songs $0.74 |

- High new builder: two builds at $0.85, two pictures, four fixes at $0.15 and ten requests at 4 cents. High teacher: 8 builds
  $3.12, 40 lesson notes $1.60, 100 student songs $5.20, relay $0.50. Builds past the free two are paid with the
  teacher's credits today, so our real cost for a teacher now is mostly songs.
- **The free pool is the tight spot.** At about $1.53 each, pictures aside, $15 a month covers about 10 people
  who use all their free AI. Moving free builds to Sonnet (already waiting for Bryan) roughly doubles that. It is
  worth more than a Pro plan could earn at our size.
- **Song Studio's own caps add up to more than Modal's limit.** 1,500 separations at 2.2 cents is $33, and 2,000
  sets of notes at 1.5 cents is $30: $63, against $30 of free credit plus the $20 limit. Money is safe, because
  Modal stops at the limit. But both features could stop for the month before our friendlier "used up for today" message.

### What is left after fees

Fees: Stripe [2.9% + $0.30](https://stripe.com/pricing), 0.5% for Stripe Tax, then
[0.4% for a one-time invoice](https://support.stripe.com/questions/pricing-for-post-payment-invoices-for-one-time-purchases-via-checkout-and-payment-links)
or 0.7% for a subscription. OpenRouter adds [5.5%](https://openrouter.ai/pricing) when we buy credit. US card. "With tax" takes New
Jersey's 6.625% out of the listed price, since our prices include it.

| Charge | Fees | Fees as a share | AI inside | Left | Left, with tax |
| --- | --- | --- | --- | --- | --- |
| $5 pack | $0.49 | 10% | $3.77 | $0.74 | $0.43 |
| $10 pack | $0.68 | 7% | $7.54 | $1.78 | $1.16 |
| $25 pack | $1.25 | 5% | $18.84 | $4.91 | $3.36 |
| Supporter, $3/month ($20/year) | $0.42 ($1.12) | 14% (6%) | none | $2.58 ($18.88) | $2.39 ($17.64) |
| Pro, $6/month | $0.55 | 9% | $1.58 | $3.87 | $3.50 |
| Teacher, $15/month | $0.91 | 6% | $1.76 likely, $10.42 high | $12.33 likely, $3.67 high | $11.39 likely, $2.73 high |
| Teacher, $45 for three months, once | $2.01 | 4% | $3.77 of granted credit | $39.22 | $36.42 |

An international card adds 1.5% and currency conversion 1% (_reported_). One dispute costs $15 (_reported_), as much as
twenty $5 packs leave us. So never sell a monthly plan under about $5; if a small plan is ever sold, make it yearly.

**The pack estimate is wrong.** [credit-math.ts](../../../apps/web/src/app/credits/credit-math.ts) divides a pack by $0.22 (a $0.17 Opus
build, from the [30 November test](../../../apps/web/src/workshop/models/model-guide.ts), plus the picture). Builds have since grown.
Prices are fine, because each build is charged at its real cost, but the promise isn't:

| Pack | Shown now, on Opus | Estimate, Opus | Estimate, Sonnet |
| --- | --- | --- | --- |
| $5 | about 16 | about 5 | about 9 |
| $10 | about 32 | about 10 | about 18 |
| $25 | about 81 | about 25 | about 45 |

## 3. What could be sold, compared

**Pro has run out of contents.** The [older plan](billing-and-plans.md) gave Pro synced recordings, full history, more
storage and monthly builds. Since then:

- My files will sync through the musician's own Drive or Dropbox, and "Practice Lab stores none of the files"
  ([decided 21 December](../../plans/product/my-files-sync.md)). That removes the main reason to subscribe.
- All of Song Studio is free (21 December). History is free, and taking it back would break trust.
- $1.50 of AI was "about 9 Opus builds a month". It is now about 2 on Opus, or 4 on Sonnet. A $5 pack
  holds more than twice as much and never expires.
- Cloud storage for scores was "not now, revisit with paid plans" (E9). My files sync answers most of it.

**Teacher has possible contents, nearly all unbuilt.** None of these takes away something free: one page with all students and
their recaps (M); private sharing of a custom tool without Community (S to M, with a rules review); due dates and goals
on a routine (S to M); lesson notes and a few builds each month (exists, needs an allowance). Sharing,
recaps and codes stay free.

| Option | For | Against | Verdict |
| --- | --- | --- | --- |
| **Credit packs only** | Built, simple, never loses money on AI, matches "nothing renews" | Small income, tied to building tools | **Keep** |
| Supporter, $20/year | No feature to build; honest | Needs renewals, cancelling and support for a thank-you; few would pay until many love it | Not now. A one-time version needs less |
| Pro, $6/month | Familiar, repeats | Empty; a worse deal than packs; needs in-app purchase if it unlocks anything in the app | **No** |
| Teacher, about $15/month | A known price, a weekly need, the best margin, brings students | Main features missing; no proof yet that teachers assign twice | **Test by hand** |
| One-time purchase | Musicians do buy this way (iReal Pro, $22.99); no renewals | Nothing to unlock; ongoing costs against one payment | Not now. The best shape if a costly extra appears that isn't already free |

**Student pays:** no. It multiplies small charges and brings in payments by minors. Test a flat teacher price first.

## 4. Evidence on subscriptions, free tiers and trials

| Finding | Source and strength |
| --- | --- |
| Free-to-download apps turn about 2.1% of downloads into payers within 35 days; apps that charge first, 10.7% | [RevenueCat 2026](https://www.revenuecat.com/state-of-subscription-apps/), 115,000 apps. Large, but a vendor's own customers, and store apps rather than websites |
| After a year, 8% of monthly and 28% of yearly subscribers remain. For AI apps: 6.1% and 21.1% | Same. Medians for apps that already sell subscriptions |
| A 7-day trial beat a 30-day one: 15.44% against 14.63% subscribed (5.6% better) | [Field experiment, 337,724 people](https://ar5iv.labs.arxiv.org/html/2006.13420). Strong method, but productivity software in 2015 |
| 22% of US adults cancelled something after a price rise; 40% cancelled one they wanted because they couldn't pause it | [Bango, 2,500 adults, September 2026](https://mfn.se/one/a/bango/more-than-one-in-five-americans-cancelled-a-subscription-after-a-price-rise-d8a91dfb). Weak: a company that sells subscription bundles |

I found no good study of paid conversion in music practice apps, or of what private teachers will pay for software.

**What to take from it**

- Few people convert and most monthly payers leave. At 2%, 500 active people give about 10 payers. This is an
  _estimate_, and generous, since the 2.1% isn't a share of active users.
- Musicians and teachers have quiet seasons. Sell a term or a year, not an endless month, and let people pause.
- If a trial is ever built, give credits rather than days for AI. Teachers need at least two lessons to
  judge, so use 14 to 30 days for them, despite the 7-day result.

## 5. If an iPhone user buys on the website

Read in Apple's [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), last updated
16 October 2026.

- **Unlocking a feature in the app needs in-app purchase (3.1.1).**
- **Something bought on the web may work in the app only if the app also sells it (3.1.3(b))**: "provided those items are
  also available as in-app purchases within the app." I found no US exception in that rule.
- **US App Store only:** the app may show buttons, links and prices for buying on the web, with no special permission
  (3.1.1(a)). Elsewhere it may not, except where Apple grants a regional permit.
- **Email and the website** may tell people about buying, in any country (3.1.3).
- **The classroom exception (3.1.3(c))** covers sales to organizations for their staff or students. "Consumer, single
  user, or family sales must use in-app purchase", so a single private teacher doesn't clearly fit. Don't rely on it.
- **Live one-to-one teaching** may be paid for outside in-app purchase (3.1.3(d)). That covers a lesson, not Pro.

| What the app does | US | Elsewhere |
| --- | --- | --- |
| Sells and mentions nothing; paid extras work only on the website (today) | Allowed | Allowed |
| Says "You have Pro" but unlocks nothing | Low risk, no use | Low risk, no use |
| Shows a link to buy on the web, unlocks nothing in the app | Allowed | Not without a permit |
| Unlocks web-bought Pro in the app, with no in-app purchase | Breaks 3.1.3(b) as written | Breaks it |
| Unlocks web-bought Pro and also sells it in the app | Allowed, and may link out too | Allowed, without the link |

**Fees.** Apple takes [15%](https://developer.apple.com/app-store/small-business-program/) of in-app sales under $1 million a
year, if we enrol. It takes nothing from US web links today, but that may change: the Supreme Court hears
_Apple v. Epic_ on [11 January 2027](https://www.supremecourt.gov/docket/docketfiles/html/public/25-1311.html). Don't
design around a free US link.

**Recommendation.** Keep the app as it is. In the Teacher test, the teacher's paid extras stay on the website, and
students open shared links in the app free, whether or not their teacher pays. No student feature should depend on it.

## 6. A teacher pilot by hand

No new feature or billing code, only a small webhook fix. It follows the [assignment study](../../investigations/02-teacher-assignment.md), which comes first with three
teacher and adult-learner pairs. Continue only if two pairs repeat the work and two teachers assign again.

**Who.** Ten teachers with at least five weekly students each, on mixed instruments, starting with people Bryan knows. Adult
learners only until the student policy exists ([F5](../../human-tasks.md)). Go to twenty only if the result is unclear.

**The offer**

> Four weeks free. Each week I set up one exercise for one of your students, at the tempo you want, as a link they
> open on a phone. You see what they choose to send back. In week 4 I'll ask if you want to keep it, for $45 for three
> months. Your students never pay.

**What Bryan does by hand**

1. Sets up the first shared routine with the teacher, in a 20-minute call.
2. Grants 500 credits with [grant-credits.mjs](../../../scripts/grant-credits.mjs). That costs us at most $3.77 a teacher.
3. Keeps a private sheet, outside the repo, with one row per teacher each week: students sent a link, students who
   practised, recaps, assigned again or not, minutes spent, what was missing. This stands in for the student list.
4. Sends a five-minute message each week.
5. In week 4, asks for the money with a one-time Stripe payment link made in the dashboard, refundable for 30 days.

**One trap, checked in the code.** Our Stripe webhook safely ignores a payment it didn't start. But if such a payment is
_refunded_, it answers "try again" (503) each time, because it finds no matching purchase
([app.ts](../../../apps/worker/src/app.ts), the `charge.refunded` branch). Fix that first (step 4 below).

**Questions**

- Before: what did you assign last week, and how? What do you pay for now, and how much? What did you last cancel?
- Each week: did you assign it again? What did the recap change in the lesson? What did you do elsewhere instead?
- Week 4: "It is $45 for three months. Shall I send the link?" If no: what would it have to do?
- Don't ask "would you pay?" Record who paid.

**What the result means**, out of ten, fixed now:

| Result | Meaning |
| --- | --- |
| 5 or more pay, and 6 or more assigned in 3 of 4 weeks | Build the one or two missing things most of them named. Still no billing code |
| 3 or 4 pay | Unclear but alive. Fix the top complaint and run ten more |
| 0 to 2 pay, but 6 or more keep assigning | Useful, not sellable. Keep it free as a way to reach students; drop the plan |
| 0 to 2 pay and few keep assigning | Drop it. Look at why they stopped before building anything for teachers |

Ten is a small group. Three payers of ten fits a true rate anywhere from 7% to 65%; none of ten still allows up to 31%.
And these teachers get personal help, so real sales would be lower. The pilot can rule the idea out. It can't predict income.

### What would have to be true first

Before any subscription code, all of these. The numbers are my judgment, set so a yes would repay the work.

| For Teacher billing | For Pro to be reconsidered |
| --- | --- |
| The pilot passed | At least 1,000 signed-in people active in a month |
| 5 or more teachers paid for a **second** term | At least 20% of new accounts practise again in week 4 |
| 10 or more teachers assign every week without help | At least 20 people bought credits twice within 90 days |
| Handling payments by hand takes over an hour a week | A costly extra exists that isn't already free and that 10 people asked to pay for |

**Why these sizes.** Ten teachers at $15 leave about $123 a month, about $370 a term. That covers our capped monthly
costs, about $60 at worst (AI $19, Modal $20, admin chat $10, Apple $8). The same from Pro needs 16 payers at $3.87, or
about 800 active people at 2%. Below that, a week of billing work and its upkeep costs more than it brings in.

## Build plan

| Step | What | Files | Test | Effort | Needs |
| --- | --- | --- | --- | --- | --- |
| 1 | Correct builds per pack: use current costs, name Sonnet (Auto's usual pick) and say it varies | `credit-math.ts`, `PricingPage.tsx`, `BuyCredits.tsx`, `Credits.tsx`, `i18n/locales` | Unit test on the three packs; `npm run checks`; pricing specs | S | PR2. Better after the $2 check of the shorter prompt, but don't wait long |
| 2 | Compare Song Studio's two caps with Modal's $20 limit; lower one if real use nears it | `wrangler.toml`, `stems.ts`, `notes.ts` | Worker tests; Modal's billing page | S | Bryan reads Modal's usage |
| 3 | Collect baseline numbers: active accounts, week-4 returns, repeat buyers, cost per build | None; [D9](../../human-tasks.md#d9), [D12](../../human-tasks.md) | Counts agree with Stripe | S | Bryan's dashboards |
| 4 | Pilot kit: invitation, call script, sheet, week-4 message. Make the webhook accept a refund of a payment marked as the pilot's | Docs; `app.ts` | A rehearsal; Worker test for the refund | S | PR3 |
| 5 | Three pairs, then ten teachers | None | The table above | 4 to 6 weeks, about 2 hours a week, plus setup calls | PR4, sends and spend OKs |
| 6 | Only on a pass: the feature most asked for, probably one page of students' recaps | `practice/`, `services/practice/routines/shared-routines.ts`, `firestore.rules` | Rules tests, two-account spec | M | Step 5, F5 |
| 7 | Only after second-term payments: Stripe Billing with a plan on the account | `payments.ts`, `ledger.ts`, a migration, `Credits.tsx`, Pricing | Ledger tests; Stripe test mode | M to L | All Teacher conditions |

Only Bryan can invite people, approve spending, make the payment link, and read the dashboards.

## Costs and risks

- **Money:** steps 1 to 4 cost nothing to run. Ten teachers cost at most $38 in credits, plus a few dollars of song time.
- **Trust:** about 16 builds promised and about 5 delivered invites refunds and complaints. Fix this first.
- **Refunds:** plans are "cancel any time, no refund for the current period" ([credits](../../features/app/credits.md)). The pilot's
  30-day refund is kinder on purpose; put it in the offer in writing.
- **Privacy:** the sheet holds teachers' and learners' names. Keep it out of this public repo.
- **Bryan's time:** about 15 to 20 hours for ten teachers is the real cost.
- **Upkeep:** a subscription brings failed cards, pauses, cancellations and emails for as long as it exists.
- **Bias:** friends pay to be kind. Count strangers separately.

## Still not known

| Unknown | Smallest test |
| --- | --- |
| How many people use the site and come back | Read GA4 and the account count once (D9). Free, 15 minutes |
| What a live build really costs, cache included | Average `credit_holds` and `free_runs` over 30 days in Admin. Free. If Opus is under $0.35, the pack error is smaller than stated here |
| Whether anyone has bought a second pack | Reconcile orders (D12). If fewer than five have bought even once, no plan is worth discussing |
| Firestore reads per visit | One day's reads divided by GA4 sessions |
| Whether teachers assign twice | The three-pair study. Under two of three: stop before the pilot |

## Sources

Read 29 December 2026 unless noted. Competitor pages are linked in section 1. Moises's website hides its prices behind a
sign-in, so its App Store prices are used.
Vendor prices, Apple's rules, the court docket and the studies are linked where they are used, each opened today. Two
exceptions: Stripe's international-card and dispute fees came from a search summary of its price page, and so did EarMaster's
prices. Also read: [Firebase pricing](https://firebase.google.com/pricing) for the free quotas.

- Repo: [spend](../../spend.md), [credits](../../features/app/credits.md), [Song Studio](../../features/tools/song-studio.md),
  [credit funnel](../../investigations/06-credit-funnel.md), [teacher assignment](../../investigations/02-teacher-assignment.md),
  [exposure plan](../../archive/plans/reaching-musicians/exposure-plan.md), and `docs/proposals/ai-and-money/ai-call-savings.md` on `claude/ai-call-savings-326e94`.
