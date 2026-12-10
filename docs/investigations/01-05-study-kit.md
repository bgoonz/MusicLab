# Study kit: first practice and practice-page discovery

For Bryan, to run the observation sessions of [investigation 01](01-first-practice.md#first-study) and the small panel of [investigation 05](05-practice-discovery.md#comparison-cohort-and-equivalent-outcomes). Print or copy this page; nothing here needs the app changed. The [preflight](01-05-preflight-2026-12-10.md) found all three routes indexable and playable signed out.

## Before you start

- **Who:** adult musicians who have never used Practice Lab. 01 asks for eight people for Gap Click (four start on the homepage, four on the drill link), with an iPhone (Safari) and an Android phone (Chrome) in each group and a mix of people who know "gap click" practice and people who don't. For 05, add Video Loop and Interval Ear as a second task for anyone with time left, or a few extra people.
- **Their own phone and normal audio** (speaker or their own headphones). You need a timer (your phone's stopwatch) and this page.
- **Signed out, fresh tab.** Ask them to open a private tab, so their visit is a first visit.
- **What you tell them:** "I'm trying out a practice website, not testing you. I'll take a few notes about what you do on the site, nothing about you, and no recordings." If someone wants recordings or their name used, that is a separate, written ask; this kit doesn't need either.
- **What you never write down:** names, emails, phone numbers, their face or voice, audio, screenshots with notifications, exact ages, their school or band. Give each person a code (P1, P2, …).

## Task script (read it word for word)

Give each person one link, by text message or QR code, depending on their group:

| Group | Link to give |
| --- | --- |
| Homepage | `https://practicelabmusic.com/?utm_source=study&utm_medium=owned&utm_campaign=first_practice` |
| Direct, Gap Click | `https://practicelabmusic.com/practice/metronome-with-silent-bars?utm_source=study&utm_medium=owned&utm_campaign=first_practice` |
| Video Loop (05) | `https://practicelabmusic.com/practice/loop-tiktok-instagram-video?utm_source=study&utm_medium=owned&utm_campaign=practice_discovery` |
| Interval Ear (05) | `https://practicelabmusic.com/practice/interval-ear-training?utm_source=study&utm_medium=owned&utm_campaign=practice_discovery` |

The tags keep study visits apart from real traffic in GA. Leave them on.

1. **Gap Click (both groups):** "You want to find out whether you keep a steady beat when the metronome goes quiet. Use this site to try it and tell me what you learned."
2. **Video Loop:** "There's a short bit of a song or video you want to learn. Use this page to practise it a few times." (They pick the clip. If they have none in mind, say: "Any short music video you like is fine.")
3. **Interval Ear:** "Use this page to practise hearing the distance between two notes for a minute or two."

Then say nothing. Don't name buttons, sign-in, the microphone or what feedback to expect. If they ask, say "do whatever you'd normally do." Start the timer when the page appears.

**Stop the unassisted part after two minutes** (Gap Click and Interval Ear) or **three minutes** (Video Loop, which needs a clip found first). Mark where they were, then help them through one cycle and ask the debrief questions.

## Debrief questions (after the unassisted part)

1. "What did the tool tell you about your timing (or your answers)?" Then: "What happened when the click came back?" (Gap Click)
2. "What would you change on a second try?"
3. "Did you think you needed to sign in, or to let it use the microphone? What made you think so?"
4. Gap Click only, as a follow-up: "Is there a way to play or clap into it instead of tapping?" Note whether they find it and what happens if they allow or deny the microphone. On one designated phone, deny it on purpose and check the tap pad still works.
5. "Would you come back to this? What for?" (05's reason to return; write their words in short, no names.)

**A pass on question 1–2** means they describe what happened in their own attempt and give a sensible next step. How well they actually kept time doesn't matter.

## Worksheet (one row per person per task)

Copy into a spreadsheet. Times are seconds from the page appearing; write `–` for didn't happen and `unobserved` for couldn't tell.

| Column | What to write |
| --- | --- |
| code | P1, P2, … |
| task | gap_click / video_loop / interval_ear |
| entry | homepage / direct |
| device | iphone_safari / android_chrome / desktop_keyboard |
| knows the drill | yes / no (Gap Click only) |
| first action | what they touched first, in a few words (e.g. "scrolled", "Tap tempo", "Play") |
| found the drill sec | homepage group: when they reached the drill page |
| Play pressed sec | |
| first click heard sec | they react to sound, or say so |
| first pad tap sec | Gap Click: the beat pad or Space, not Tap tempo |
| tapped through silence | yes / no / partly |
| return heard | yes / no |
| verdict shown sec | the early/late/steady line, or "Correct/That was" for intervals, or the rep counter for video |
| qualified | Gap Click: one whole silent gap and the click back; Interval Ear: five answers; Video Loop: one clean rep logged on a loaded clip. yes / no |
| explanation pass | yes / no (debrief 1–2) |
| second pass chosen | what they said they'd change |
| mic / sign-in belief | their first expectation in a few words, e.g. "thought it needed mic", or `none said` |
| mic outcome | not tried / allowed / denied, tap recovered / denied, stuck |
| tried Tap tempo as the pad | yes / no |
| silence looked like an error | yes / no |
| first blocker | where they stopped or got stuck, in a few words |
| assisted recovery | what you had to show them |
| video: clip source | youtube / tiktok / facebook / instagram / none found (no link, no title) |
| video: provider failed | yes / no, and the message in a few words |
| return reason | debrief 5, a few words |
| site version | from `practicelabmusic.com/deploy-meta.json` that day (`commit`) |

## Notes template (one block per person)

Nothing here may identify the person. Short phrases, their words in quotes only when under a sentence.

```
P_  · task: ___ · entry: ___ · device: ___ · date: ___ · site commit: ___
First thing they did:
Where they hesitated (and how long):
What they expected about sign-in / microphone (their words, short):
What they said the result meant:
What they'd do next time:
First blocker:
What I had to show them:
Anything else (no names, no personal details):
```

## Reading the results

- Count, don't average, with eight people: e.g. "5 of 8 reached a verdict; 3 of 4 homepage visitors didn't find the drill in two minutes". Report by entry and by device.
- Median time to verdict **only among those who reached one**, with the number who timed out next to it.
- Keep plain-metronome use (someone who deliberately only listens) apart from the measured tap exercise.
- Then use the decision tables in [01](01-first-practice.md#follow-up-measurements-and-decisions) and [05](05-practice-discovery.md#weekly-readout). The proposed copy changes in [01-05 copy proposals](01-05-copy-proposals.md) are only worth building if the matching pattern shows up.
- **Cross-check the events (after this branch is deployed):** in GA4 DebugView or the realtime report, a study visit should show one `practice_begin` and, if they qualified, one `practice_qualified`, with `entry` = `direct` for the direct group and `internal` for the homepage group who clicked through. A visit you saw qualify with no event is a measurement gap worth reporting.
