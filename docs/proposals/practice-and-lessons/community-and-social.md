# Community and social

Proposals for publishing and finding tools, musician profiles, posts, and anything shared between
people. Shipped so far: publishing a tool version, the community catalog with search, categories,
instrument and level filters and 10-point ratings, reporting and takedown, and an advisory AI
publish-time check. Built but hidden behind the `profiles` flag: profiles at `/u/:username` with a
30-day username cooldown, posts with comments and ratings, and Discover.

Sources: [custom tool ideas](../../archive/ideation/custom-tool-ideas.md) (C), [roadmap](../../archive/records/roadmap.md) (R),
[practice tools survey](../../archive/ideation/reports/Music%20practice%20tools%20survey.md) (S),
[pending work](../../archive/records/pending-work-branches.md) (D, decisions),
[competition and monetization](../../plans/reaching-musicians/competition-and-monetization.md) (M). Status: **Open** unless marked.

## Finding tools

- **Conversational tool finder** (C, R14): musicians describe what they want to improve and get
  published tools with a short reason for each. Use a separate, cheaper model, configured on its own.
- **Show matching tools before building** (R14): **shipped** in the Library.
- **AI-suggested category confirmed by the publisher** (C, R14): **shipped**.
- **Filters for skill goal and difficulty** (C): instrument and level shipped; skill goal open.

## Changing tools

- **Modify from every open tool** (C, R14): a Modify action wherever a tool opens (built-in, your own,
  published, or opened from a shared link). Start from the open version; on save offer **Replace this
  copy** or **Keep both**. Published tools are copied first, so the publisher's version never changes.

## Seeding the catalog

- **Community starters** (C): original staff, keyboard, fretboard and ear-training exercises, then
  staff construction and a Roman numeral decoder (the decoder shipped as a template). Staff
  construction needs staff note entry ([notation and scores](../sdk/sdk-notation-and-scores.md)). The full list
  is in [templates and tool ideas](../tools/templates-and-tool-ideas.md).

## Profiles, posts and Discover

- **Trending on Discover** (R15): rank by recent unique views, ratings weighted by count, and time
  decay. Waiting for traffic (decision 5).
- **Pre-rendered profile and post pages** with `Person` and `BlogPosting` structured data (R15).
- **Practice-plan blocks in posts** (R15): a block readers can open as a drill or copy into a routine.
- **Security fixes before profiles are shown widely** (R21): take author names from the profile. (The
  repository's rules already require a published parent post for new comments and likes.) Profiles stay
  hidden until this is fixed.
  See [security and privacy](../website-and-phone/security-and-privacy.md).

## Shared practice

- **Live practice room** (R backlog): presence, short chat, what members are practising. Not now
  (decision 10).
- **Leaderboards and challenges** (S; 20 surveyed tools share something between users): a weekly
  seeded challenge per tool, with a capped daily score so nobody wins by overdoing one day (Apple
  report, bet 4). Needs moderation and a server-side check of scores (scores reported by a tool can be
  faked).
- **Sharing a tool's own content by link** (S; Groove Scribe, Note Rush): see
  [tool data and the bridge](../sdk/sdk-tool-data-and-host-bridge.md).
- **Playing together in real time** (S; Jamulus, JamKazam, BandLab): not planned (needs audio servers).
  Note-event rooms like Google Shared Piano are a lighter option if wanted.

## Creators

- **Creator payouts** (M, later): pay creators a share when people buy premium tool packs or follow their
  routines. Needs catalog traffic first. See [billing and plans](../ai-and-money/billing-and-plans.md).
