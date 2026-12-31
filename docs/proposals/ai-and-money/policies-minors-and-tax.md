# Policies for minors, tax, email and recordings

Researched 29 December 2026. Nothing built. This answers [F5 and B3 in the task list](../../human-tasks.md) before a
Teacher plan and sales outside the US. It is practical research, not legal advice. **Checked** means the source or
code was read, **Reported** means someone else's account of it, **Estimate** means worked out here.

## Short answer

1. **Children:** keep Practice Lab a general-audience service with accounts for people 13 and up. Students under 13
   use a teacher's link with no account, which already works. Adults run and pay for the Teacher plan. Don't build
   child accounts, parent consent or school accounts.
2. **The iPhone app has the nearest dates.** Apple wants two new age-rating answers by **12 January 2027**. Texas's
   age law is in force now, and California's starts **1 January 2027**. The next app release should read Apple's age
   signal where the law requires it and keep under-13s in guest mode.
3. **Tax:** today a buyer in London or Berlin can pay and we collect no VAT, though VAT is owed from the first sale.
   Pause packs outside the US, then switch checkout to **Stripe Managed Payments**, where Stripe is the legal seller
   and files the tax. It costs 3.5% more. Don't register for VAT yourself.
4. **Recording:** change "X is recording" into "X wants to record: Allow or No". Nothing records until they allow it.
5. **Email:** the welcome email is low risk. Get one non-home postal address and put it in the footer.
6. **Order:** Apple answers and the non-US pause, then Managed Payments and recording consent, then age wording and
   student links, then the teacher pilot.

## Decisions for Bryan

| ID | Question | Recommendation | Cost and effort |
| --- | --- | --- | --- |
| PO1 | Accounts 13+, no-account links for younger students, adults only for teaching and paying? | **Yes** | S to M, free |
| PO2 | Stop selling credit packs outside the US until PO3 is live? | **Yes** | S; loses those few sales for now |
| PO3 | Move checkout to Stripe Managed Payments, for every sale? | **Yes**, if the sandbox test passes | S to M; about 18 cents more per $5 pack |
| PO4 | Outside the US, add tax on top of the pack price instead of including it? | **Yes**: a $5 pack with 20% VAT inside it loses money | Part of PO3 |
| PO5 | Recording starts only after the other person presses Allow? | **Yes** | S, free |
| PO6 | Get a registered private mailbox (street address) now? | **Yes**, for email. A PO box is enough for email, but [Google Play refuses PO boxes](../website-and-phone/android-launch.md); whether it takes a private mailbox is unclear | Price varies by post office |
| PO7 | Pay for an hour with an accountant, and later an hour with a privacy lawyer? | **Accountant before the 20 January return. Lawyer before the paid Teacher plan** | Estimate: $150–400 and $300–600 |

## What exists today

All **Checked** in the code on 29 December.

- **Age:** nothing asks or states a minimum account age. Privacy says only that Practice Lab "isn't aimed at children
  under 13" ([`messages.ts`](../../../apps/web/src/legal/messages.ts)). The Terms rate the Community 13+ but give no age
  for accounts, purchases or lessons. The iPhone app is rated 13+ and has no age-signal code.
- **One mixed message:** the publish check tells the AI that the library is "used by students, including children"
  ([`moderation.ts`](../../../apps/worker/src/community/moderation.ts)). That sits badly beside the privacy policy.
- **Student links:** anyone can open `/shared/:id`, add the routine and practice it without an account; it stays on
  their device. Sending a recap needs an account. A recap stores the student's full account name, or the first part
  of their email if they have no name ([`shared-routines.ts`](../../../apps/web/src/services/practice/routines/shared-routines.ts),
  [`firebase-auth.ts`](../../../apps/web/src/services/sign-in/firebase-auth.ts)). The live privacy policy doesn't list recaps.
- **Sound:** tools process the microphone on the device. Takes stay there too. Song Studio uploads a file only when
  asked. Submitting a take to a teacher isn't built.
- **Checkout:** [`stripe.ts`](../../../apps/worker/src/credits/stripe.ts) sells in US dollars, asks for a billing address and
  uses Stripe Tax with the tax inside the price. Nothing limits the buyer's country. The only registration recorded
  in the docs is New Jersey, so Stripe collects no tax elsewhere and the sale still goes through.
- **Live lessons:** the notice is saved before recording starts, and nothing records if that fails. The panel says
  the other person "can't stop it: ask them before you start". That is notice, not consent
  ([`RecordingPanel.tsx`](../../../apps/web/src/live/recording/RecordingPanel.tsx),
  [`LiveRoomPage.tsx`](../../../apps/web/src/live/LiveRoomPage.tsx)). Transcripts are off by default; each person turns
  on their own.
- **Promised but not enforced:** the 30-day deletion of live lessons waits on [A6](../../human-tasks.md). Do it before
  inviting any teacher.
- **Built but not on this branch:** full account deletion, including recaps and hosted lessons, with new Terms and
  Privacy wording, is commit `184bee9c` on `claude/security-accounts-mac-419cf4`. Legal edits here should start from
  that text.

## 1. Children

### US: COPPA

COPPA is the US rule about collecting personal information online **from children under 13**. It covers a commercial
service that is directed to children, or that actually knows a user is a child.

- **The new version applies now.** The amended rule took effect 23 June 2025; the main compliance date was
  **22 April 2026** (**Checked**, Federal Register). It adds biometric identifiers, a written security program sized
  to the business, and a written, published deletion schedule. Children's data can't be kept indefinitely. It also
  adds a text-message way to get parent consent.
- **A child's voice or video is personal information**, and so are a name, an email and a persistent identifier such
  as a cookie. A narrow exception covers audio used only to answer the child's request and deleted at once. It would
  not cover a saved take or a lesson transcript.
- **Directed to children** is judged from the whole picture: subject, visuals, music, language, ads and the real
  audience. A metronome for musicians isn't. A page called "Practice games for kids" could be. So don't market to
  children, make child-themed art or label tools for ages under 13.
- **A general-audience site needn't ask ages.** Once it knows a user is under 13, it must get parent consent or
  delete the data. Being told by a teacher or parent counts, and so may a post that a staff member reads.
- **Information an adult gives us about a child isn't covered**, only information collected from the child
  (FTC FAQ A.8). A teacher typing "Tuesday 4 pm, Sam" is different from Sam signing in.
- **Schools:** the FTC left its proposed school exception out of the new rule. Its older guidance still lets a school
  consent for a purely educational use under an agreement, and prefers the school or district to decide rather than
  one teacher. It doesn't mention private music teachers. Assume a private teacher **can't** consent for a parent.

**What a yes to under-13 accounts would cost:** a parent notice, verified parent consent (such as a card charge or ID
check), a parent's right to see and delete everything, and checks on every vendor. That is an L build and ongoing
upkeep for one owner. It isn't worth it before teachers ask and pay.

### UK and EU

- **Consent age:** 13 in the UK. In the EU it is 16 unless a country picks a lower age, never below 13. This applies
  when consent is the legal reason for using the data.
- **UK Children's Code:** it covers services "likely to be accessed" by under-18s, even if not aimed at them
  (**Reported** from ICO text in search results; its pages refused our reader). Since 5 February 2026, UK law also
  asks such services to consider children's needs in their design. Our good defaults help: private by default,
  microphone sound on the device, no ads, no location. Write a one-page risk note before promoting there.
- **Two gaps that aren't about children:** the live site starts Google Analytics with no consent step, and a business
  outside the EU that regularly serves people there may need a paid EU representative under GDPR Article 27.
  Settle both before *targeting* Europe with ads or local prices.

### App store age laws, as of 29 December 2026

These cover apps from an app store, so today only our iPhone app. A free app isn't clearly exempt, and no
small-developer exemption turned up.

| Place | Status today | What it asks of us |
| --- | --- | --- |
| Texas SB 2420 | **In force.** The block was lifted 28 May–4 June 2026; the Supreme Court left that alone on 6 July. The appeal is undecided. Apple applies it to accounts made since 4 June | Rate the app, use the store's age and consent signal, report significant changes, delete the signal after use |
| California AB 1043, changed by AB 1856 | **Starts 1 January 2027.** Existing apps updated since 1 January 2026 have until 1 July 2027 (**Reported**) | Ask for the age signal at download and launch. It counts as knowing that user's age |
| Alabama HB 161 | Dated 1 January 2027; a court challenge and state rules are pending. Apple paused its rollout and Google expects mid-2027 | Wait for Apple |
| Utah | 6 May 2027 (**Reported**) | Much like Texas |
| Louisiana | 1 July 2027 (**Reported**) | Much like Texas |

California's Legislature **removed websites and browsers** from AB 1856 before passing it (**Checked**, Assembly
analysis). But a developer that got an age signal must apply it across its own versions of the app, website included.
So an under-13 signal should be saved only as a yes/no limit on a signed-in account, not as an age.

**Apple:** the Declared Age Range API gives an age band, and a separate significant-change call asks a parent again.
Apple's framework can say whether a user is somewhere this is required. Use that check: California now bans asking
when the law doesn't require it. **Google:** the Play Age Signals API does the same job, for later if Android goes
ahead.

**Smallest compliant app:** ask only where Apple says it is required. If the band is under 13, stay in guest mode:
templates and on-device practice work; sign-in, Community, comments and feedback don't. If 13 or over, change
nothing. If the call fails or no answer comes, behave as now, and have the lawyer check that choice. Don't log the
band or send it to analytics or AI.

**12 January 2027:** Apple's two new questions are Shared Location, and Dating and Relationships. Our answers are
**No** and **No**. A session saw this banner on [18 December](../../log/releases/2026-12-18-ios-1-0-2-submitted.md) and left it.

## 2. Which student design

| Design | What we'd hold about a child | Good | Bad |
| --- | --- | --- | --- |
| **A. Adult accounts with managed student profiles** | What the adult types, plus anything the child does inside the profile | One place for a family | When the child uses it, we are collecting from the child. Needs parent consent, handover and deletion rules. L |
| **B. Link with no account** | Nothing in our database | Works today, all ages | Progress stays on one device and the teacher sees nothing unless told |
| **C. 13+ accounts** | Name, email, practice, recaps they choose to send | Mostly works today; recaps and sync | Needs an age line and care with teenagers |

**Recommendation: B and C together, plus a teacher-only list.** This is the smallest design that helps a teacher and
keeps us out of child accounts.

- **Teacher:** says they are 18 or older once, when they start teaching. Only adults buy plans or credits.
- **Student list:** the teacher types a nickname or initials. Ask them not to enter surnames, birthdays, health notes
  or a child's email. Only that teacher sees it, and deleting a student deletes the row.
- **13 or older:** the student may sign in and choose to send recaps, with an editable display name.
- **Under 13:** link only. After practice the page shows a short summary the parent can show or text to the teacher.
  It goes through the family's own messages, not our servers. The teacher ticks the assignment done.
- **No Google Analytics on student links.** Once a teacher has told us a link is for a child, an analytics identifier
  is the child's personal information too. Turn it off for `/shared/*` and practice started from it. Don't embed
  outside video in a routine marked under 13.
- **Recordings sent to a teacher: 13+ only**, after storage, deletion and consent are designed.
- **Live lessons:** hosts 18+, guests 13+. For a younger student, the parent joins with their own account and stays;
  transcript off.

Today a 9-year-old can sign in, because nothing says not to. A clear line at sign-in fixes the message, not the
lying. That is normal for a general-audience service, provided we act when we learn the truth.

**Draft wording:**

- Terms, Accounts: "You must be at least 13 to have an account, or older if your country requires it to agree to an
  online service yourself. If you are under 18, ask a parent or guardian to read these terms with you. You must be 18
  to buy credits or a plan, or to run a teaching account."
- Sign-in: "Accounts are for people 13 and older. Younger? You can practice without one."
- Privacy, Children: "Accounts are for people 13 and older. Children under 13 can use a teacher's or parent's link
  without an account; their practice stays on their device. If you think a younger child has an account, tell us. We
  will delete it."

"Stays on their device" is true only after analytics is off for those links. Page requests still reach our hosts.

**Question for a privacy lawyer:** "We run a general-audience music practice site. Accounts are 13+. A private teacher
may tell us a student is under 13; that student gets a link with no account, no analytics and on-device storage. Are
we collecting personal information under COPPA, does the teacher's nickname list change that, and is this wording
enough? How should the app act on Texas and California age signals, including no answer?"

## 3. Sales tax and VAT

### Who can tax us

- **New Jersey:** already registered. The first quarterly return is due **20 January 2027**, even at $0.
- **Is the New Jersey tax right?** State bulletin TB-72 (2013) says most online software isn't taxed unless it is an
  "information service". We use Stripe's general digital code `txcd_10000000`; Stripe now has one for personal cloud
  AI, `txcd_10105001`. We may be collecting tax that isn't due. Don't change it on a hunch, and don't keep tax already
  collected. Ask the accountant.
- **Other states:** most make an out-of-state seller register at $100,000 of sales a year. About 17 places also list
  200 sales (table dated 1 August 2026). At $5 a pack, 200 sales in one state is $1,000, so the count comes first.
  Stripe's threshold page tracks it.
- **EU:** VAT is owed where the buyer lives, from the **first consumer sale**. The €10,000 allowance is for EU
  businesses. A non-EU seller can register once, in any one country, through the non-Union One Stop Shop (OSS), then
  file every quarter and keep records for 10 years.
- **UK:** first sale too. Register within 30 days, or sooner if you expect a sale.
- **Also from sale one:** India and South Korea. **With an allowance:** Australia A$75,000, Norway NOK 50,000 and
  Japan ¥10 million. (All from Stripe's country pages.) Check others as buyers appear.

**Stripe Tax** works out tax where you are registered, collects it and warns about thresholds. On the plan we use it
doesn't register, file or pay. Stripe can file the EU return, but only on Tax Complete, from **$90 a month** on a
one-year contract. That is out of proportion here.

### Options for selling abroad

| Option | Fee on a $5 pack | Who files | Verdict |
| --- | --- | --- | --- |
| US only | about 45¢, plus Stripe Tax | You, New Jersey | **Now**, until Managed Payments works |
| Register for UK and EU VAT | about 55¢ | You, or $90+ a month | No |
| **Stripe Managed Payments** | about 62¢ US, 70¢ foreign card, before VAT's share | Stripe, in 80+ countries | **Yes**, for every sale |
| Paddle or Polar (free tier) | 75¢ standard; Polar adds 1.5% for foreign cards | They do | Dearer, and a second system |

**Managed Payments** (**Checked**, Stripe docs): US sellers and one-time Checkout payments are supported, our current
tax code and the AI code are both eligible, and Stripe's own example sells "1000 tokens". Stripe reviews each
business first. It becomes the seller ("Sold through Link"), covers US sales tax and VAT in the UK, EU, India, Korea,
Canada and more, and handles disputes. You still answer for tax in uncovered countries.

**Estimate, profit per pack.** AI costs $3.57 of a $5 pack. Fees are 2.9% + 30¢ + 3.5%, and 1.5% more for a foreign
card, all charged on the tax-inclusive total.

| Pack | US, no tax | UK, 20% VAT inside the price | UK, VAT on top |
| --- | --- | --- | --- |
| $5 | $0.81 | **−$0.10** | $0.65 |
| $10 | $1.92 | $0.10 | $1.61 |
| $25 | $5.24 | $0.70 | $4.47 |

So prices outside the US must add tax. (A 20% tax makes a $5 pack $6.) The pricing page's "Prices include sales tax" must then change, and UK and EU
buyers should see the full price before paying.

**Code traps found:** remove `automatic_tax` and `invoice_creation`, which it doesn't allow. It needs API version
`2025-03-31.basil` or later, and the Worker sends none. The webhook adds credit only when the total equals the pack
price and the currency is US dollars. Tax on top, or Stripe's automatic local prices, could take the money and add no
credit. Test that first. In some places Stripe keeps the original tax after a refund, which would cost us, because we
promise to refund it. Stripe can also refund within 60 days by itself; that must take the credit back.

**Question for a New Jersey accountant:** "I sell prepaid credits for AI tool-building in a web app, delivered online.
Are they taxable in New Jersey under TB-72 or as an information service? If I've collected tax that wasn't due, how do
I report or return it on this ST-50? Once Stripe Managed Payments is the seller, do I still file, and how do I close
or change my registration? What do I do about any past UK or EU sales?"

## 4. Email

- **What the law asks:** marketing email needs honest headers and subject, a postal address and an opt-out honored
  within 10 business days. The penalty can reach $53,088 an email (FTC guide, January 2024 figure).
- **Our welcome email:** its first lines confirm the account, which is service content. Most of the rest promotes
  features. The FTC reads the service exception narrowly, so it is a mixed message. One email with a plain subject is
  low risk, but it has no postal address.
- **Do:** add the address, and say "Reply unsubscribe and we won't email again". The hidden unsubscribe header already
  exists. Keep a do-not-email list before any second email. Product news needs an opt-in and an unsubscribe link.
- **Address:** a home address, a USPS PO box, or a private mailbox registered under USPS rules all count. Confirm
  Google Play accepts the same one before relying on it for [F6](../../human-tasks.md).
- **Paid or gifted creators** must say so clearly in the post itself. Put that in the invitation and check it.

## 5. Recording a lesson

- US federal law and New Jersey let one person in a call record it. About a dozen states want everyone's consent,
  including **California, Florida, Illinois, Maryland, Massachusetts, Pennsylvania and Washington**. Lists differ on
  mixed states such as Connecticut, Nevada and Oregon. California allows claims of $5,000 a violation (**Reported**).
- A teacher and student are often in different states, and California has applied its rule to calls from outside.
  **Use one rule everywhere: ask everyone.** Don't detect states.
- Our notice is better than silence, but it can appear after recording begins and the other person can only hang up.

**Flow:** press Record → the other person sees "Ana wants to record this lesson: video and sound, saved on Ana's
device" with **Allow** and **Don't allow** → recording starts only on Allow → both see it running → either can stop
it. Ask again each time, and after someone new joins. The request adds "Under 18? Ask a parent or guardian first".
Keep the answer and time with the room.

Transcripts are nearly right already: each person turns on their own and is told about Google's speech service. The
other person should see "Transcript on" too, since speakers can leak their voice into it. We can't stop screen
recording by other apps; say so in the help.

A lawyer isn't needed to ship this. Ask one only before recordings are stored on our servers or lessons are sold to
schools.

## 6. Accessibility law

- **EU:** the European Accessibility Act covers online shops, but a service business with **fewer than 10 people and
  at most €2 million** in turnover or balance sheet is exempt from its service rules. Practice Lab fits. National laws
  can differ, and the exemption doesn't cover making products.
- **US:** no small-business exemption protects a consumer site from an ADA claim, and courts disagree on businesses
  that exist only online. There were 3,117 federal website cases in 2025, up 27% (**Reported**). Risk is low but real;
  the usual cost is a settlement.
- **Do:** finish the [accessibility work](../website-and-phone/ux-and-accessibility.md), test sign-in, checkout and practice by keyboard
  and screen reader, and give people a way to report a problem. Don't buy an overlay widget or claim full compliance.
  Schools will ask for a formal report; write it only then.

## Build plan

**Do now**

| Step | Files | Test | Effort | Only Bryan |
| --- | --- | --- | --- | --- |
| 1. Answer Apple's two questions No, by 12 January | None | Banner gone | 5 min | Yes |
| 2. Look for past non-US sales in Stripe | None | Count and countries | 10 min | Yes |
| 3. Pause non-US packs, by Cloudflare's country code; say why | `apps/worker/src/app.ts`, `BuyCredits.tsx`, `PricingPage.tsx` | US passes; GB, DE and unknown refused before Stripe | S | PO2 |
| 4. Turn on the 30-day deletion (A6); file the ST-50 by 20 January | None | Old test room gone | 1 h | Yes |
| 5. Recording consent | `live/LiveRoomPage.tsx`, `RecordingPanel.tsx`, `services/lessons/live.ts`, `firestore.rules` | Two-account test: no bytes before Allow; No; stop; reconnect | S | PO5 |
| 6. Age signal in the next iPhone release | New Swift plugin, sign-in chooser, Community entry | Apple's sandbox: under 13, 13+, declined, not required | M | Approve and submit |

**Do before the Teacher plan**

| Step | Files | Test | Effort | Depends on |
| --- | --- | --- | --- | --- |
| 7. Managed Payments | `apps/worker/src/credits/stripe.ts`, webhook in `app.ts`, pricing words | Sandbox buys in NJ, TX, UK, DE; credit; part refund; dispute; Stripe-made refund | S–M | PO3, Stripe's approval |
| 8. Age and recap wording; fix the "including children" prompt | `legal/messages.ts`, `SignInChooser.tsx`, web sign-in, `moderation.ts`, five translations | Text tests; both sign-in paths | S | Deletion branch landing, PO1 |
| 9. Student links: no analytics, editable recap name, summary to share | `services/firebase.ts`, `practice/*`, `shared-routines.ts` | Network check on `/shared/*`: no Google Analytics request | S–M | PO1 |
| 10. Teacher list with nicknames, 18+ statement, delete | New teacher pages and rules | Rules tests: only the owner reads it | M | 9, lawyer |
| 11. Email address and do-not-email list | `welcome-email.ts` | Message test | S | PO6 |

A free teacher pilot can start after steps 5, 8 and 9 with students 13 and up, plus link-only younger students.

**Do only if schools ask:** school agreements (a contract, data list and deletion terms), FERPA answers, school
consent for under-13s, single sign-on, an accessibility report and state student-privacy terms. Each needs a lawyer
and a paying school first. Also wait on: child profiles, parent consent, group recordings and UK or EU campaigns.

## Costs and risks

- **Money:** 3.5% of each sale, a mailbox, and perhaps $450–1,000 of advice (Estimate). No subscriptions.
- **Location checks leak.** A traveler or VPN can slip through step 3. It is a short pause, not a permanent control.
- **The laws move.** Texas and Alabama are in court. Check [Apple's page](https://developer.apple.com/support/age-assurance/)
  before each iPhone release until mid-2027.
- **Saying "13+" isn't enough by itself.** We must act on what teachers, parents and app signals tell us.
- **Past foreign sales** may already owe tax. The amounts are probably tiny; ask rather than ignore them.

## Still not known

| Question | Smallest test |
| --- | --- |
| Will Stripe accept Practice Lab for Managed Payments? | Bryan opens its settings page and asks. Refused: stay US only |
| Do dollar totals and credits survive local prices? | One UK sandbox purchase. Stop if the event isn't in US dollars or credit is missing |
| Have we sold outside the US? | Step 2 |
| How many users are in Texas, California, the UK or EU? | One totals-only analytics export |
| Does the final California text match the reports? | Read Chapter 184 of 2026 in a browser; its official page refused our reader |
| Does the UK Online Safety Act reach our Community and lessons? | Ofcom's free checker, 15 minutes, before promoting in the UK |
| Do teachers have many under-13 students? | Ask the first 10 pilot teachers. If most do and links aren't enough, price parent consent |

## Sources

All read 29 December 2026 unless marked as search summaries.

- **COPPA:** [2025 rule](https://www.govinfo.gov/content/pkg/FR-2025-04-22/html/2025-05904.htm), [definitions](https://www.law.cornell.edu/cfr/text/16/312.2), [consent](https://www.law.cornell.edu/cfr/text/16/312.5), [security](https://www.law.cornell.edu/cfr/text/16/312.8), [retention](https://www.law.cornell.edu/cfr/text/16/312.10), [FTC FAQ](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions) (partly older than the new rule).
- **UK and EU privacy:** [UK Article 8](https://www.legislation.gov.uk/eur/2016/679/article/8), [GDPR Article 8](https://gdpr-info.eu/art-8-gdpr/), [Article 27](https://gdpr-info.eu/art-27-gdpr/), [ICO scope](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/likely-to-be-accessed-by-children) (search summary only).
- **App laws:** [Apple age assurance](https://developer.apple.com/support/age-assurance/), [Apple's January questions](https://developer.apple.com/news/?id=yxkh08us), [Google by region](https://developer.android.com/distribute/age-appropriate-experiences/regional-protections), [Texas SB 2420](https://capitol.texas.gov/tlodocs/89R/billtext/html/SB02420F.htm), [state summary, November](https://www.privacyworld.blog/2026/11/app-store-age-verification-laws-your-questions-answered-updated/), [California analysis](https://billtexts.s3.amazonaws.com/ca/ca-analysishttps-leginfo-legislature-ca-gov-faces-billAnalysisClient-xhtml-bill-id-202520260AB1856-ca-analysis-405548.pdf), [California dates](https://reclaimthenet.org/california-ab-1856-operating-system-age-signals).
- **Stripe:** Managed Payments [eligibility](https://docs.stripe.com/payments/managed-payments/eligibility), [fees](https://support.stripe.com/questions/managed-payments-pricing), [tax coverage](https://docs.stripe.com/payments/managed-payments/tax-compliance), [how it works](https://docs.stripe.com/payments/managed-payments/how-it-works) and [Checkout changes](https://docs.stripe.com/payments/managed-payments/update-checkout); [Tax prices](https://stripe.com/tax/pricing), [zero tax](https://docs.stripe.com/tax/zero-tax), [filing abroad](https://docs.stripe.com/tax/file-with-stripe-outside-us).
- **Other sellers:** [Paddle](https://www.paddle.com/pricing), [Polar](https://polar.sh/resources/pricing).
- **Tax:** [NJ TB-72](https://www.nj.gov/treasury/taxation/pdf/pubs/tb/tb72.pdf), [state thresholds](https://www.salestaxinstitute.com/resources/economic-nexus-state-guide), [EU One Stop Shop](https://vat-one-stop-shop.ec.europa.eu/one-stop-shop/register-oss_en), [EU rules by Stripe](https://docs.stripe.com/tax/supported-countries/european-union), [HMRC: no threshold](https://www.gov.uk/hmrc-internal-manuals/vat-registration-manual/vatreg37250), [UK digital services](https://www.gov.uk/guidance/the-vat-rules-if-you-supply-digital-services-to-private-consumers).
- **Email and creators:** [CAN-SPAM guide](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business), [16 CFR 316.3](https://www.law.cornell.edu/cfr/text/16/316.3), [endorsements](https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking).
- **Recording:** [18 USC 2511](https://www.law.cornell.edu/uscode/text/18/2511), [state list](https://recordinglaw.com/united-states-recording-laws/) (a private site).
- **Accessibility:** [EU Act, chapter II](https://www.legislation.gov.uk/eudr/2019/882/chapter/II/adopted/data.html), [Irish regulator on small firms](https://www.ccpc.ie/business/enforcement/accessibility/european-accessibility-act-guidelines-for-microenterprises/), [US position](https://www.americanbar.org/content/aba-cms-dotorg/en/groups/business_law/resources/business-law-today/2025-august/digital-accessibility-under-title-iii-ada) (search summary only).
