# Google Ads management runbook

Manually inspected **5 December 2026** in the owner's signed-in Google Ads account. This is a dated observation, not a live feed. The Admin **Advertising** section uses the same review. The earlier draft/save-error notes are superseded by this inspection.

## Payment update recheck — December 5

After the owner added another payment method, a fresh navigation to Billing summary no longer showed the account-level billing-information blocker. It now lists a **$10 manual payment on Dec 5**, **$0 balance** and **no upcoming payments**. The current-month card still displayed Payments $0, so that card and the last-payment card were not yet reconciled; do not treat the $10 as ad spend or add it to the $50 campaign budget. No payment was initiated by the agent.

Settings still showed **No backup payment method** during the recheck. The owner subsequently said it was added; the final backup assignment was not reconfirmed. This warning is separate from the billing blocker, which cleared. A fresh Ads page still shows **Pending / Under review**. Once approved, the enabled campaign may serve and accrue costs. The earlier billing findings below are retained as the initial audit history, not the latest status.

## Account and campaign

| Item | Observed |
| --- | --- |
| Customer | `541-016-8637` (alternate Google profile; check this number before making changes) |
| Dashboard account selector | `ocid=667684736` |
| Campaign | **Practice Lab Campaign**, published Dec 5, 2026; Search |
| State | **Enabled**, **Eligible (Learning)** / Bid strategy learning |
| Budget | **$50.00 per campaign**, Dec 5–Dec 30, 2026; not $50 per day |
| Time zone | Account reports GMT (+00:00). This differs from the owner's America/New_York time zone. |
| Ad group | Ad group 1 (`201003830605` in asset-details URL) |
| Ad | Responsive search ad (`833840797648`); **Pending / Under review**; assets page explicitly says it cannot run under review |
| Ad strength | Poor; missing keyword alignment and more sitelinks suggested. This is distinct from ad approval. |
| Other draft | Website traffic-Performance Max-1 remains unfinished. It is separate from the published Search campaign. |

**Enabled does not mean serving.** Both billing readiness and ad review need to clear. Because the campaign is enabled, it may begin spending when those blockers clear. The $50 total applies to this campaign only; it does not cap the Ads account, other campaigns or other Google services. A forecast is not a charge or a guarantee of results.

## Billing check

[Billing summary](https://ads.google.com/aw/billing/summary?ocid=667684736&billingId=8731950399) · [Billing settings](https://ads.google.com/aw/billing/settings?ocid=667684736&billingId=8731950399)

- Summary balance **$0.00**; **no upcoming automatic payment**; no payments made yet. December current-month net cost and payments were both $0.00.
- A primary card is listed. Do not copy payment details, payer addresses or payment profile information into the repository.
- **Postpay** is selected. No backup payment method is listed.
- The account-wide banner still says **“Your account cannot show ads — To start running your ads, enter your billing information.”** This persisted after the Ads refresh control. A listed card does not prove billing readiness. The precise missing requirement was not established.
- **The backup warning is separate.** Google explains that a backup is used for automatic payment if the primary cannot be charged. The inspection does not establish that a backup is mandatory or that adding one resolves the banner. Inspect the billing Fix it prompt and address the actual requirement first. Adding a backup expands the methods Google can charge; do that deliberately.
- No method was added or changed, no optional payment was made, and no agreement was accepted during this audit.
- The alternate profile's linked Google Cloud billing account was inaccessible earlier. Its current balance and its relationship to this payments profile remain **unverified**. A zero Ads balance is not evidence that every Google service has zero due. Earlier main-profile Cloud arrears must not be assumed to apply to this alternate profile, or assumed isolated from it, without checking the actual profile association.

Google's [payments profile explanation](https://support.google.com/google-ads/answer/7268503) and [backup payment method guidance](https://support.google.com/google-ads/answer/2375299) provide context. The account-specific findings above come from the signed-in UI.

## Published settings that differ from the plan

These are observations, not changes made during the audit.

| Setting | Current UI | Management implication |
| --- | --- | --- |
| Networks | Google Search, **Search partners checked**, **Display checked** | Traffic can extend beyond Google Search results. Review whether that is appropriate for this small pilot. |
| AI Max | **On** | Matching/assets may extend beyond the manually entered copy and keywords; inspect its detailed settings. |
| Bidding | **Target ROAS 200%** | This targets conversion value relative to cost. It does not guarantee a return or cap CPC. |
| Conversion goal | Account-default **Page views** | This is not a completed practice or settled purchase. Values and firing were not validated. |
| Channel priorities | All high in summary | Does not narrow distribution to Google Search. |
| Customer acquisition | Equal new/existing bids | No new-customer-only restriction observed. |
| Retention / promotion mode | Off / Off | No promotion ramp-up observed. |

**Recommended next review:** confirm what success means for the whole website and validate that measurement. Target ROAS relies on conversion values; without useful values for the Page views goal, a 200% target is difficult to interpret as business return. Review bidding with that evidence before changing it. Consider the originally planned narrower networks and AI Max off if the aim is a controlled small Search pilot. This audit did not alter bidding, goals, traffic, budget or enabled status. Google's [conversion value guidance](https://support.google.com/google-ads/answer/13064207), [Target ROAS explanation](https://support.google.com/google-ads/answer/6268637), and [campaign total budget guidance](https://support.google.com/google-ads/answer/10486938) explain these controls.

## Copy and destination

[Ads](https://ads.google.com/aw/ads?ocid=667684736) · [Observed ad assets](https://ads.google.com/aw/unifiedassetreport/rsaassetdetails?ocid=667684736&entityId=833840797648&adGroupIdForEntity=201003830605&isPMax=false&adId=833840797648)

The published ad differs from the earlier seven-headline draft. The table shows **15 headlines** (+12 after the first three) and **four descriptions** (+2 after the first two). The assets table lists 23 assets in total; not every asset was transcribed. Visible headlines include:

- Master Complex Guitar Chords
- Create Custom Timing Tests
- Personalized Lesson Plans
- Customizable AI Metronome
- Feedback Driven Development
- Practice Smarter Today
- Faster Musical Improvement
- Tailored Practice Sessions
- Build Tools Instantly
- Get Custom Rhythm Drills
- Create Unique Music Exercises
- AI Built Exercise Creator
- AI Music Instruction Aid

The first two visible descriptions are “Master guitar chords faster with AI-generated exercises designed for your level.” and “Explore our library of ready-made metronomes, rhythm drills, and trainers now.”

Review performance promises such as faster improvement and instant builds for accuracy, and ensure the AI builder's sign-in and usage limits are explained on the landing experience. Ad combinations may omit context, so each claim needs to stand on its own.

The ad table's clickable URL is **`http://www.practicelabmusic.com/`**; the display path is `/practice`. A display path does not establish the actual final URL. Inspect the final URL in the ad editor and verify redirects to the canonical **`https://practicelabmusic.com/`**, including tracking parameters. No ad click was purchased or final destination redirect chain validated in this audit. Geography, language, location presence mode, final published keyword match types, conversion import, Enhanced Conversions implementation, auto-tagging and account verification status were not conclusively rechecked.

### Growth decision for the current campaign · 7 December 2026

Recheck the enabled campaign's actual delivery and billed spend now. The latest settings documented here are a dated snapshot. Page views are a traffic diagnostic. Keep `begin_checkout` as secondary observation when imported, considering the click fires before checkout is created. A verified purchase can be a primary sales goal when reconciliation and volume support bidding. The existing client return event needs verification against Stripe. For a small intent test, use a separately approved Search-only setup around one drill and interpret completed practice as a learning outcome. [Phased plan](../plans/exposure-plan.md#phased-execution) · [Google Ads conversion action optimization](https://support.google.com/google-ads/answer/10993988)

## Reporting and daily operation

1. Open [Campaigns](https://ads.google.com/aw/campaigns?ocid=667684736), confirm customer number and campaign name.
2. Choose **Today** or a date range including Dec 5. The browser initially used **Dec 2021**. “Last 30 days” here ran Nov 5–Dec 4 and excluded launch day; date selection also changed when navigating. Recheck the range on each report. Zero rows for those earlier periods do not prove zero launch-day delivery. Billing did show current-month cost $0 at review; reporting can lag.
3. Check billing readiness and ad approval independently. Record exact messages. For billing Fix it, review the requirement before entering or submitting payment details. If launch is not wanted yet, pause the enabled campaign before resolving blockers.
4. Review cumulative campaign cost against $50, the total-budget mode and Dec 30 end date. Do not convert to a daily budget, extend dates, increase the total or accept auto recommendations without a deliberate budget decision. Check other campaigns separately.
5. Inspect search terms, network and device breakdown, ad destinations, meaningful practice activity and acquisition attribution. Page views and the optimization score alone are not measures of acquisition quality.
6. To stop new serving: Campaigns → status control beside **Practice Lab Campaign** → **Pause** → verify **Paused**. This Admin page cannot pause campaigns. Pausing does not erase accrued costs or pending billing; check Billing activity afterward.
7. Export or record the report with dates, source time zone and check time. Reconcile accrued Ads cost with Billing activity. Record changes and decisions below. Avoid drawing conclusions from tiny samples or incomplete reporting.
8. Near Dec 30, verify the end date and serving state; after completion reconcile final billed costs. A second pilot needs its own budget decision. No recurring monitoring or reminder was scheduled.

| Checked at (include zone) | Report range | Cost | Impressions / clicks | Meaningful outcomes | Status/issues | Action/decision |
| --- | --- | --- | --- | --- | --- | --- |
| Dec 7, 2026, night; vague-keyword pause (Claude, Bryan's "work on these by yourself") | Nov 10–Dec 7 | $2.33 (unchanged) | No new search terms since the chord pause | None | `"online metronome"` and `"metronome online"` are now Eligible. 25 keywords eligible, 3 low-volume. Search terms still show only the old chord clicks | Paused broad `music lab`, `music laboratory`, `music lab com`, `chord lab`, `chords training`: they can match "Chrome Music Lab", school-lab and song-chord searches. Left the broad ear-training keywords on; they have 1 impression in total, so the landing-page mismatch costs nothing yet. If they start getting clicks, give them their own ad group landing on `/practice/interval-ear-training`. Budget, bids and ad unchanged. |
| Dec 7, 2026, later; second keyword pass (Claude, Bryan's request) | — | — | — | — | After review, `"metronome with silent bars"`, `[metronome with silent bars]`, `"online metronome practice"`, `"rhythm practice tool"` became Eligible; `"silent bar metronome"`, `[silent bar metronome]`, `"metronome that goes silent"` stay Not eligible (low volume) | Paused the other 10 broad chord keywords (`basic chord guitar`, `chords in each key`, `chords music`, `cb chord guitar`, `cb guitar chord`, `a key chord`, `da guitar chord`, `chord easy on me`, `chord gitar easy on me`, `chords of each key`); all 14 chord keywords are now paused. Added phrase `"online metronome"` and `"metronome online"` (pending review). Broad ear-training, music-lab and chord-ear-training keywords remain enabled and land on the silent-bar drill page. |
| Dec 7, 2026, evening; keyword and ad fix (Claude, Bryan's request) | Nov 10–Dec 7 | $2.33 | 462 impressions / 4 clicks ($0.58 avg CPC) | None | All clicks came from broad `chords` matching song-chord lookups ("goo goo dolls chord", "make you feel my love chord"); `guitar chords` had 301 impressions, 0 clicks | Paused broad `chords`, `guitar chords`, `d chord`, `guitar keys`. Added phrase/exact `metronome with silent bars`, `silent bar metronome`, `gap click metronome`, phrase `metronome that goes silent`, `online metronome practice`, `rhythm practice tool`, `ear training exercises`: **7 of 10 are Not eligible (low search volume)**; only the two `gap click metronome` and `"ear training exercises"` can serve. Campaign negatives: `lyrics`, `tabs`, `song` (broad), `"chords for"`, `"ultimate guitar"` (phrase). Ad: final URL → `https://practicelabmusic.com/practice/metronome-with-silent-bars`; headlines Master Complex Guitar Chords / Faster Musical Improvement / Feedback Driven Development / Personalized Lesson Plans → Metronome With Silent Bars / Can You Keep the Beat? / Free Online Gap Click / No Sign-Up Needed; two descriptions → the silent-bar ones from the exposure plan. Google reported no policy issues on save. Still enabled: 10 other broad chord keywords (e.g. `chord easy on me`, `a key chord`, `chords of each key`) and the broad ear-training ones. Budget, dates and bidding unchanged. |
| Dec 7, 2026; conversions set up (Claude, Bryan's request) | — | $0 | — | Awaiting conversions | No conversion tracking existed; bidding stays Maximize clicks ($1.25 max CPC) until conversions accumulate | Linked GA4 `practice-lab-dev-9d0aa3` (566350845) via a request from Analytics, approved in Ads → Data manager (personalized advertising off, auto-tagging on, import GA metrics on). Imported `practice_activated` (Engagement, primary; GA4 counts once per session) and `purchase` (Purchase, primary). "About Us" page-view action set to secondary. The purchase event needs branch `claude/purchase-conversion` deployed. |
| Dec 7, 2026; manual UI change (Claude, Bryan's request) | Nov 10–Dec 7 | $0 | 283 impressions / 0 clicks | None | Was serving with Search partners, Display, AI Max and Target ROAS 200% on Page views (no conversion tracking) | Networks → Google Search only; bidding → Maximize clicks with a $1.25 max CPC limit; AI Max (and its text customization) off. Budget, dates, ads and keywords unchanged. Conversion goal still Page views (unused by Maximize clicks). |
| Dec 5, 2026; manual UI review | Current-month billing; performance tables excluded launch day | Billing net cost $0 | Launch-day totals not verified | Not validated | Billing warning, ad under review; published enabled Search, $50 total Dec 5–30 | Documented; no campaign/payment changes |

## Admin implementation and maintenance

`/admin/growth#advertising` presents this dated snapshot, problems and daily steps, with links to Google Ads. Services includes the same account links. `advertising.ts` owns the snapshot and issue list; `AdvertisingPanel.tsx` renders it behind existing Admin access checks. There is **no Ads API, live balance polling, pause control, automatic budget enforcement or alert**. Updating this local code does not update the deployed website; deploy only when requested, from a clean committed checkout per the session handoff. Runbook links to GitHub require the docs to be pushed before they resolve there.

On the next check, update the date and replace resolved issues. Keep Google as the source of truth. Never label the snapshot as live or show an old balance as current.
