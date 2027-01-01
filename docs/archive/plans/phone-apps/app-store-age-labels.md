> Finished 16 December 2026. Moved from `docs/plans/`. Option A merged at `2f9ea35c`. 1.0 was approved without an age gate, so options B and C were not required. Not a task list.

# Age labels for Community tools (App Review 4.7.5): proposal

Status: **Bryan chose option A** (9 December 2026: "do the suggestion"), with the line reading **"Rated 13+"**
only (the orchestrator's recommendation, which Bryan accepted: "Do whatever you reccomend for each"). Built on
branch `claude/age-labels`, merged at `2f9ea35c`: the line on each Community tool page (`CommunityToolPage.tsx`, `data-testid="age-label"`), the rule in the
Terms' Community section (`legal/messages.ts`), and the App Review note in the listing. 1.0 was approved without an age gate, so B and C were not required.

**Why not "checked before publishing":** the check is skipped when the publisher has No AI on, and a tool
publishes unchecked when the Worker can't be reached or the free AI budget is spent (`PublishPanel.tsx`,
`services/publish-check.ts`). So the page makes no claim about the check, and No AI publishes need no review
queue. The review notes say "most tools". Part of the App Store work in
[app-store-listing.md](../../../plans/phone-apps/app-store-listing.md#before-submitting-whats-left).

## What Apple asks

Guideline 4.7 covers apps that offer software not built into the app: our Community tools are HTML5 programs
other people publish. 4.7.5 asks such apps to:

1. let people tell which software goes beyond the app's age rating; and
2. limit underage people's access to it, using an age they declared or one that was verified.

The listing asks for a **13+** rating ([listing](../../../plans/phone-apps/app-store-listing.md)).

## What already holds

- **The publish check** (`apps/worker/src/moderation.ts`) is written for "a public library used by students,
  including children". It **blocks** sexual content, graphic violence, hate, harassment and instructions for
  harm, and **flags** mild profanity for a person to look at. So nothing meant to go past 13+ can be published.
- **Reports** reach Bryan by email at once (`/free/report-alert`, this branch), and a reported tool leaves search
  until he reviews it.
- **Block** hides a person's tools, posts, reviews and comments from whoever blocked them (this branch).

## Options

| Option                                                | What people see                                                                                                                                                                       | Work                                                                                                                                                       | Risk at review                                                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **A. One rating for everything (recommended for v1)** | Every Community tool page says "Rated 13+". The Community Guidelines say nothing beyond 13+ may be published. Review notes explain the check, reports and Block.                      | S: a line on the tool page and in the guidelines; review-note text. No data change.                                                                        | A reviewer may still ask for an age gate. Then move to B.                                          |
| B. Creator's label plus a declared age                | Publishing asks "Suitable for: everyone / 13+ / 17+". The first Community visit in the app asks for a birth year (kept on the device and in settings). 17+ tools are hidden below 17. | M: a `ageLabel` field on published tools (Firestore rules and the publish check), a settings field, the Community filter, tests. Existing tools get "13+". | Low. Matches 4.7.5 word for word. Costs a question at the door for everyone.                       |
| C. Apple's Declared Age Range                         | iOS asks the person (or their parent, through Family Sharing) to share an age range once; the app hides 17+ tools below it.                                                           | M–L: a small native Capacitor plugin around the `DeclaredAgeRange` framework, plus B's label. iOS only; the website and Android need B's question anyway.  | Lowest on iOS, and the direction Apple is pushing. Newest API, so test it on Bryan's iPhone first. |

## Recommendation

Ship **A** with the first submission: the publish check already keeps everything within 13+, and A is a day's
work. Keep **B** ready as the answer if App Review asks for an age gate; it builds on A's wording. Leave C for
later, once B exists.

## Bryan's choices

1. A, B or C for the first submission.
2. With B: is the birth year asked of everyone in the app, or only before opening a Community tool?
3. With B: may creators pick 17+ at all, or is 13+ the ceiling (simpler: nothing above 13+ is allowed, the label
   just says so)?
