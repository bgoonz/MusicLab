# Teaching and lessons

> **11 December 2026.** Takes exist, so a student can attach one; assignments, submissions and grading are not built. Lessons can hold MusicXML scores (`2679d3a`).


Proposals for teachers and students: lesson notes, sharing practice, assignments, checking work, and
live lessons. Shipped so far: Lessons (notes or transcripts turned into a plan), teacher routine links
at `/shared/:id` with recaps sent back, sharing one drill, completion codes signed by the Worker, and
one-to-one live video lessons with transcripts and recording (the other
person sees a notice; it does not ask for consent).

Sources: [platform ideas](../../archive/ideation/ideas.md) (P), [custom tool ideas](../../archive/ideation/custom-tool-ideas.md) (C),
[roadmap](../../archive/records/roadmap.md) (R), [competition and monetization](../../plans/reaching-musicians/competition-and-monetization.md) (M),
[practice tools survey](../../archive/ideation/reports/Music%20practice%20tools%20survey.md) (S),
[pending work](../../archive/records/pending-work-branches.md) (D, decisions). Status: **Open** unless marked.

## Assignments, submissions and grading (19 surveyed tools)

SmartMusic, Flat, Noteflight, Sight Reading Factory, EarMaster Cloud, Auralia, My Music Staff and
others let a teacher assign work with a due date, collect a recording or score, comment and grade. The
private teacher is the proposed first paying customer (M), and these are the Teacher plan's features.

- **Assignments:** a teacher's routine link gains a due date, a goal per drill (score, reps, tempo),
  and a student list. Students see assignments in their calendar.
- **Submissions:** with take recording ([media and recording](../sdk/sdk-media-and-recording.md)), a student
  can attach a take to a recap. This is the first feature that stores another person's audio on our
  servers: decide retention, size limits and consent first.
- **Teacher comments and grades:** comments on a recap or a take (at a time position), and an optional
  grade. Results from `lab.result` already give an auto-score.
- **Rosters:** a teacher's student list with each student's recent practice (only what the student
  chose to share). The Teacher plan proposes unlimited students free up to about 100 (M).
- **Class and school features** (S; Auralia's LMS links, Flat's Canvas and Schoology): single sign-on,
  LMS integration (LTI 1.3), purchase orders and student-data compliance. Later, only if schools ask (M).

## Checking work

- **Completion codes** (C, R14): **built and merged** as Worker-signed codes capped at real elapsed time
  (decision 8). They need the `PRACTICE_CODE_SECRET` Worker secret; whether it's set isn't recorded, so
  they're unverified live ([setup](../../archive/records/pending-work-branches.md#setup-these-need-by-hand)). Still open: describe them as a signed time report everywhere (security hardening, R21).
- **Configured drill links** (C): **shipped** (sharing one drill from the share panel).

## Live lessons

- **One-to-one lesson room** (R backlog): **shipped**. Open: tests on the live site with two accounts,
  the 30-day deletion (Firestore TTL), and the TURN relay keys (see the
  the retired session handoff open tasks).
- **Screen or tool sharing in a lesson** (R backlog): show a practice tool to both people at once.
  Sharing note events (like Google Shared Piano) is much lighter than streaming audio.
- **Group lessons:** not now (decision 17).
- **Low-latency playing together** (S; Jamulus, JamKazam): video calls are too slow for ensemble
  playing. Needs dedicated audio servers; not planned.

## Who pays

- Either side can start and pay for a lesson (decisions 22 and the 1 December pricing decisions); any
  future plan that includes lessons must be open to students too.
- **Student pays instead** (M): a student Pro at a teacher discount, to test later.
